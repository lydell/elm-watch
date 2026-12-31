import * as path from "path";
import { describe, expect, test } from "vitest";

import { GITHUB_ACTIONS, GITHUB_WORKSPACE } from "../src/Env.ts";
import * as Errors from "../src/Errors.ts";
import {
  escapeData,
  escapeProperty,
  gitHubAnnotations,
} from "../src/GitHubAnnotations.ts";
import { markAsAbsolutePath } from "../src/Types.ts";
import { stringSnapshotSerializer } from "./Helpers.ts";

expect.addSnapshotSerializer(stringSnapshotSerializer);

const repo = markAsAbsolutePath(path.resolve("/repo"));
const cwd = markAsAbsolutePath(path.join(repo, "frontend"));

const env = {
  [GITHUB_ACTIONS]: "true",
  [GITHUB_WORKSPACE]: repo,
};

function externalError(
  message: string,
  location?: { file: string; line?: number; column?: number },
): Errors.ErrorTemplate {
  return Errors.externalError(
    cwd,
    "esbuild",
    location === undefined ? { message } : { message, location },
  );
}

const elmError = Errors.elmMakeProblem(
  markAsAbsolutePath(path.join(cwd, "src", "Main.elm")),
  {
    title: "TYPE MISMATCH",
    region: { start: { line: 3, column: 5 }, end: { line: 4, column: 10 } },
    message: ["Something is off:\n\n3|     a\n4|     b"],
  },
  undefined,
);

describe("gitHubAnnotations", () => {
  test("nothing outside GitHub Actions", () => {
    expect(gitHubAnnotations({}, cwd, [elmError])).toEqual([]);
    expect(
      gitHubAnnotations({ [GITHUB_ACTIONS]: "1" }, cwd, [elmError]),
    ).toEqual([]);
  });

  test("locations, relative to the repository root", () => {
    expect(
      gitHubAnnotations(env, cwd, [
        elmError,
        externalError("Line only", { file: "src/a.ts", line: 7 }),
        externalError("File only", { file: "src/b.ts" }),
        externalError("No file"),
      ]).join("\n"),
    ).toMatchInlineSnapshot(`
      ::error file=frontend/src/Main.elm,line=3,col=5,endLine=4,endColumn=10,title=TYPE MISMATCH::Something is off:%0A%0A3|     a%0A4|     b
      ::error file=frontend/src/a.ts,line=7,col=1,title=ESBUILD::Line only
      ::error file=frontend/src/b.ts,title=ESBUILD::File only
      ::error title=ESBUILD::No file
    `);
  });

  test("CRLF in code excerpts becomes LF", () => {
    // Elm copies source lines as is, so CRLF files give CRLF excerpts.
    const [annotation] = gitHubAnnotations(env, cwd, [
      Errors.elmMakeProblem(
        markAsAbsolutePath(path.join(cwd, "src", "Main.elm")),
        {
          title: "TYPE MISMATCH",
          region: {
            start: { line: 1, column: 1 },
            end: { line: 1, column: 2 },
          },
          message: ["Excerpt:\n\n1| a\r\n   ^"],
        },
        undefined,
      ),
    ]);
    expect(annotation).toBe(
      "::error file=frontend/src/Main.elm,line=1,col=1,endLine=1,endColumn=2,title=TYPE MISMATCH::Excerpt:%0A%0A1| a%0A   ^",
    );
  });

  test("files outside the repository are mentioned in the message", () => {
    const [annotation] = gitHubAnnotations(env, cwd, [
      externalError("Outside repo", { file: "../../c.ts", line: 1 }),
    ]);
    expect(annotation).toBe(
      `::error title=ESBUILD::${path.resolve("/c.ts")}:1:1%0A%0AOutside repo`,
    );
  });

  test("falls back to cwd without GITHUB_WORKSPACE", () => {
    expect(
      gitHubAnnotations({ [GITHUB_ACTIONS]: "true" }, cwd, [elmError]).join(
        "\n",
      ),
    ).toMatchInlineSnapshot(
      `::error file=src/Main.elm,line=3,col=5,endLine=4,endColumn=10,title=TYPE MISMATCH::Something is off:%0A%0A3|     a%0A4|     b`,
    );
  });

  test("escaping", () => {
    expect(
      gitHubAnnotations(env, cwd, [
        externalError("100% sure:\r\nline 2, still::here", {
          file: "src/we:ird,name.ts",
          line: 1,
        }),
      ]).join("\n"),
    ).toMatchInlineSnapshot(
      `::error file=frontend/src/we%3Aird%2Cname.ts,line=1,col=1,title=ESBUILD::100%25 sure:%0Aline 2, still::here`,
    );
  });

  test("escape functions", () => {
    expect(escapeData("100%\r\n:,")).toBe("100%25%0D%0A:,");
    expect(escapeProperty("100%\r\n:,")).toBe("100%25%0D%0A%3A%2C");
  });

  test("duplicates (the same module in several targets) are removed", () => {
    expect(gitHubAnnotations(env, cwd, [elmError, elmError])).toHaveLength(1);
  });
});
