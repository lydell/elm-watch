import * as path from "path";

import {
  type Env,
  getEnvValue,
  GITHUB_ACTIONS,
  GITHUB_WORKSPACE,
} from "./Env.ts";
import * as Errors from "./Errors.ts";
import { absolutePathFromString } from "./PathHelpers.ts";
import type { AbsolutePath } from "./Types.ts";

// When running in GitHub Actions, errors are also printed as “workflow
// commands”, which GitHub turns into annotations: Shown in the check summary,
// and inline in the “Files changed” tab of pull requests. The lines themselves
// are hidden from the log, so the regular error output is still needed.
// https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands#setting-an-error-message
// Note: GitHub keeps at most 10 error annotations per step (and 50 per job).
// The rest are silently dropped, but they are still in the log.
export function gitHubAnnotations(
  env: Env,
  // Fallback for `GITHUB_WORKSPACE`.
  cwd: AbsolutePath,
  errors: Array<Errors.ErrorTemplate>,
): Array<string> {
  if (getEnvValue(env, GITHUB_ACTIONS) !== "true") {
    return [];
  }
  const workspace = absolutePathFromString(
    cwd,
    getEnvValue(env, GITHUB_WORKSPACE) ?? ".",
  );
  // The same error can come from several targets (a shared module).
  return Array.from(
    new Set(errors.map((error) => errorCommand(workspace, error))),
  );
}

type Properties = {
  file?: string;
  line?: number;
  endLine?: number;
  col?: number;
  endColumn?: number;
  title: string;
};

function errorCommand(
  workspace: AbsolutePath,
  errorTemplate: Errors.ErrorTemplate,
): string {
  const { title, location, content } = Errors.toPlainParts(errorTemplate);
  const { properties, messagePrefix } = locationToProperties(
    workspace,
    location,
  );
  const formatted = Object.entries({ ...properties, title }).map(
    ([key, value]) => `${key}=${escapeProperty(String(value))}`,
  );
  // Elm copies source lines as is into code excerpts, so CRLF files (common on
  // Windows) would leave a stray %0D in the message.
  const message = content.replace(/\r\n/g, "\n");
  return `::error ${formatted.join(",")}::${escapeData(
    messagePrefix === undefined ? message : `${messagePrefix}\n\n${message}`,
  )}`;
}

function locationToProperties(
  workspace: AbsolutePath,
  location: Errors.ErrorLocation | undefined,
): { properties: Omit<Properties, "title">; messagePrefix?: string } {
  if (location === undefined) {
    return { properties: {} };
  }
  switch (location.tag) {
    case "Target":
      return {
        properties: {},
        messagePrefix: `Target: ${location.targetName}`,
      };
    case "FileOnly":
    case "FileWithLineAndColumn": {
      const relative = path.relative(workspace, location.file);
      if (relative.startsWith("..") || path.isAbsolute(relative)) {
        // GitHub can’t show files outside the repository. Mention the file in
        // the message instead.
        return {
          properties: {},
          messagePrefix:
            location.tag === "FileOnly"
              ? location.file
              : `${location.file}:${location.line}:${location.column}`,
        };
      }
      const file = relative.split(path.sep).join("/");
      return location.tag === "FileOnly"
        ? { properties: { file } }
        : {
            properties: {
              file,
              line: location.line,
              col: location.column,
              ...(location.end === undefined
                ? {}
                : {
                    endLine: location.end.line,
                    endColumn: location.end.column,
                  }),
            },
          };
    }
  }
}

// A workflow command is one line, split on `,` and `:`. The runner decodes
// these %-codes, so newlines and separators survive. Same as `escapeData` and
// `escapeProperty` in @actions/core.
const dataEscapes: Record<string, string> = {
  "%": "%25",
  "\r": "%0D",
  "\n": "%0A",
};

const propertyEscapes: Record<string, string> = {
  ...dataEscapes,
  ":": "%3A",
  ",": "%2C",
};

const escapeWith =
  (escapes: Record<string, string>) =>
  (value: string): string =>
    value.replace(/[%\r\n:,]/g, (char) => escapes[char] ?? char);

export const escapeData = escapeWith(dataEscapes);
export const escapeProperty = escapeWith(propertyEscapes);
