import { isNonEmptyArray, type NonEmptyArray } from "./NonEmptyArray.ts";
import type { CliArg, CompilationMode } from "./Types.ts";

type ParseArgsResult =
  | {
      tag: "Success";
      compilationMode: CompilationMode;
      targetsSubstrings: Array<string>;
    }
  | {
      tag: "UnknownFlags";
      unknownFlags: NonEmptyArray<CliArg>;
    }
  | { tag: "DebugOptimizeClash" };

export function parseArgs(args: Array<CliArg>): ParseArgsResult {
  let debug = false;
  let optimize = false;
  const unknownFlags: Array<CliArg> = [];
  const targetsSubstrings: Array<string> = [];

  for (const arg of args) {
    switch (arg) {
      case "--debug":
        debug = true;
        break;

      case "--optimize":
        optimize = true;
        break;

      default:
        if (arg.startsWith("-")) {
          unknownFlags.push(arg);
        } else {
          targetsSubstrings.push(arg);
        }
    }
  }

  if (debug && optimize) {
    return { tag: "DebugOptimizeClash" };
  }

  if (isNonEmptyArray(unknownFlags)) {
    return {
      tag: "UnknownFlags",
      unknownFlags,
    };
  }

  return {
    tag: "Success",
    compilationMode: debug ? "debug" : optimize ? "optimize" : "standard",
    targetsSubstrings,
  };
}
