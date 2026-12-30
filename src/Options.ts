import * as path from "path";
import * as Codec from "tiny-decoders";

import type * as Public from "../index.d.ts";
import { AllowedHost } from "./AllowedHosts.ts";
import type { Config, PostprocessFunction } from "./Config.ts";
import {
  ElmJsonPathString,
  Inputs,
  Output,
  TargetName,
} from "./ElmWatchJson.ts";
import { isErrorReporter, setTargetNames } from "./ExternalErrors.ts";
import { Host, type ServerLinks } from "./Host.ts";
import { NonEmptyArray } from "./NonEmptyArray.ts";
import { Port } from "./Port.ts";
import {
  type AbsolutePath,
  CompilationMode,
  Compiler,
  markAsAbsolutePath,
  type RunMode,
} from "./Types.ts";
import { WebSocketUrl } from "./WebSocketUrl.ts";

// The options passed to `elmWatch()` are typed in index.d.ts, but we still
// validate them at runtime for JavaScript users (and for nicer error messages).

function functionCodec<T extends object>(): Codec.Codec<T> {
  return Codec.flatMap(Codec.unknown, {
    decoder: (value) =>
      typeof value === "function"
        ? { tag: "Valid", value: value as T }
        : {
            tag: "DecoderError",
            error: {
              tag: "custom",
              message: "Expected a function",
              got: value,
              path: [],
            },
          },
    // Encoding is never used.
    encoder: (value) => value,
  });
}

// Optional options can also be set to `undefined`, which is convenient when
// reading environment variables, for example: `serve: process.env.STATIC`.
// oxlint-disable-next-line typescript/explicit-function-return-type
function optionalField<Decoded, Encoded>(codec: Codec.Codec<Decoded, Encoded>) {
  return Codec.field(Codec.undefinedOr(codec), { optional: true });
}

const Root = Codec.flatMap(Codec.string, {
  decoder: (string) =>
    path.isAbsolute(string)
      ? { tag: "Valid", value: markAsAbsolutePath(string) }
      : {
          tag: "DecoderError",
          error: {
            tag: "custom",
            message:
              "Expected an absolute path (for example `import.meta.dirname`)",
            got: string,
            path: [],
          },
        },
  // Encoding is never used.
  encoder: (value): string => value,
});

const Target = Codec.taggedUnion(
  "type",
  [
    {
      type: Codec.tag("application"),
      name: TargetName,
      elmJson: ElmJsonPathString,
      compiler: optionalField(Compiler),
      inputs: Inputs,
      output: Output,
      postprocess: optionalField(functionCodec<PostprocessFunction>()),
    },
    {
      type: Codec.tag("package"),
      name: TargetName,
      elmJson: ElmJsonPathString,
      compiler: optionalField(Compiler),
    },
  ],
  { allowExtraFields: false },
);

const Targets = Codec.flatMap(NonEmptyArray(Target), {
  decoder: (targets) => {
    const seen = new Set<string>();
    for (const [index, target] of targets.entries()) {
      if (seen.has(target.name)) {
        return {
          tag: "DecoderError",
          error: {
            tag: "custom",
            message: "Target names must be unique",
            got: target.name,
            path: [index, "name"],
          },
        };
      }
      seen.add(target.name);
    }
    return { tag: "Valid", value: targets };
  },
  // Encoding is never used.
  encoder: (value) => value,
});

const ErrorReporterCodec = Codec.flatMap(Codec.unknown, {
  decoder: (value) =>
    isErrorReporter(value)
      ? { tag: "Valid", value }
      : {
          tag: "DecoderError",
          error: {
            tag: "custom",
            message: "Expected an error reporter from `createErrorReporter()`",
            got: value,
            path: [],
          },
        },
  // Encoding is never used.
  encoder: (value) => value,
});

const Options = Codec.fields(
  {
    runMode: Codec.primitiveUnion(["hot", "make"]),
    compilationMode: optionalField(CompilationMode),
    root: Root,
    targets: Targets,
    port: optionalField(Port),
    host: optionalField(Host),
    serve: optionalField(Codec.string),
    webSocketUrl: optionalField(WebSocketUrl("Options")),
    allowedHosts: optionalField(Codec.array(AllowedHost)),
    errors: optionalField(ErrorReporterCodec),
    // These are validated by TypeScript only.
    createServer: optionalField(functionCodec<object>()),
    serverLinks: optionalField(functionCodec<ServerLinks>()),
    signal: optionalField(Codec.unknown),
    env: optionalField(Codec.unknown),
    stdin: optionalField(Codec.unknown),
    stdout: optionalField(Codec.unknown),
    stderr: optionalField(Codec.unknown),
  },
  { allowExtraFields: false },
);

// The codecs decode to stricter types than index.d.ts (branded strings, etc.),
// so the types can’t be compared directly. But make sure that they have the
// same fields, and the same optional fields.
type OptionalKeys<T> = {
  [K in keyof T]-?: object extends Pick<T, K> ? K : never;
}[keyof T];
// `true` if A and B are assignable to each other, otherwise `false`. For unions
// of keys, that means the exact same keys. The `[A]` and `[B]` wrapping stops
// the conditional type from distributing over unions: without it, `Same<"a" |
// "b", "a">` would be checked one member at a time and become `boolean`.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
// Only accepts `true`, so `Check<false>` (or `Check<boolean>`) is a type error.
type Check<T extends true> = T;
// Never used for anything – it exists only to make `tsc` fail if index.d.ts and
// the codecs above get out of sync.
// oxlint-disable-next-line no-unused-vars
type OptionsInSyncWithIndexDts = [
  Check<Same<keyof Public.Options, keyof Codec.Infer<typeof Options>>>,
  Check<
    Same<
      OptionalKeys<Public.Options>,
      OptionalKeys<Codec.Infer<typeof Options>>
    >
  >,
  Check<Same<keyof Public.Target, keyof Codec.Infer<typeof Target>>>,
  Check<
    Same<OptionalKeys<Public.Target>, OptionalKeys<Codec.Infer<typeof Target>>>
  >,
];

type DecodeOptionsResult =
  | {
      tag: "DecoderError";
      error: Codec.DecoderError;
    }
  | {
      tag: "Valid";
      runMode: RunMode;
      compilationMode: CompilationMode;
      config: Config;
    };

export function decodeOptions(options: unknown): DecodeOptionsResult {
  const result = Options.decoder(options);
  switch (result.tag) {
    case "DecoderError":
      return result;
    case "Valid": {
      const { value } = result;
      const root: AbsolutePath = value.root;
      const [clash] =
        value.errors === undefined
          ? []
          : setTargetNames(
              value.errors,
              value.targets.map((target) => target.name),
            );
      if (clash !== undefined) {
        return {
          tag: "DecoderError",
          error: {
            tag: "custom",
            message:
              "An error source passed to `set()` has the same name as a target",
            got: clash,
            path: ["errors"],
          },
        };
      }
      return {
        tag: "Valid",
        runMode: value.runMode,
        compilationMode: value.compilationMode ?? "standard",
        config: {
          root,
          source: { tag: "Options" },
          targets: value.targets.map((target): Config["targets"][number] => {
            switch (target.type) {
              case "application":
                return {
                  type: target.type,
                  name: target.name,
                  elmJson: target.elmJson,
                  compiler: target.compiler ?? "elm",
                  inputs: target.inputs,
                  output: target.output,
                  postprocess: target.postprocess,
                };
              case "package":
                return {
                  type: target.type,
                  name: target.name,
                  elmJson: target.elmJson,
                  compiler: target.compiler ?? "elm",
                };
            }
          }) as NonEmptyArray<Config["targets"][number]>,
          port: value.port,
          host: value.host,
          webSocketUrl: value.webSocketUrl,
          serve: value.serve,
          allowedHosts: value.allowedHosts ?? [],
          errorReporter: value.errors,
          serverLinks: value.serverLinks,
        },
      };
    }
  }
}
