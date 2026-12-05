// Drop-in replacements for `child_process.spawn` and `child_process.spawnSync`
// that can run `elm` on Windows, for tests and scripts. Import it with
// `import { spawn, spawnSync } from "#spawn";` (see "imports" in package.json –
// that works both in tests/fixtures/ and in tests/fixtures-copies/).
import * as childProcess from "child_process";

const IS_WINDOWS = process.platform === "win32";

/**
 * @param {string} file
 * @param {Array<string>} args
 * @param {Omit<import("child_process").SpawnOptions, "shell">} options
 * @returns {import("child_process").ChildProcess}
 */
export function spawn(file, args, options) {
  return IS_WINDOWS
    ? // When installing Elm with npm or elm-tooling, we have
      // `node_modules/.bin/elm.cmd`, and the fake `elm`s in the tests also have
      // an `elm.cmd` next to them. `.cmd` files cannot be executed directly
      // with `child_process.spawn` – they need to be run via cmd.exe. See
      // `windowsShellCommand` in src/Spawn.ts.
      childProcess.spawn(cmdExe(), windowsShellArgs(file, args), {
        ...options,
        windowsVerbatimArguments: true,
      })
    : childProcess.spawn(file, args, options);
}

/**
 * @param {string} file
 * @param {Array<string>} args
 * @param {Omit<import("child_process").SpawnSyncOptions, "shell" | "encoding">} options
 * @returns {import("child_process").SpawnSyncReturns<string>}
 */
export function spawnSync(file, args, options) {
  return IS_WINDOWS
    ? // See `spawn` above for why we go via cmd.exe on Windows.
      childProcess.spawnSync(cmdExe(), windowsShellArgs(file, args), {
        ...options,
        encoding: "utf8",
        windowsVerbatimArguments: true,
      })
    : childProcess.spawnSync(file, args, { ...options, encoding: "utf8" });
}

/**
 * @returns {string}
 */
function cmdExe() {
  return process.env["ComSpec"] ?? "cmd.exe";
}

/**
 * @param {string} file
 * @param {Array<string>} args
 * @returns {Array<string>}
 */
function windowsShellArgs(file, args) {
  return [
    "/d",
    "/v:off",
    "/s",
    "/c",
    `"${[file, ...args].map(windowsEscape).join(" ")}"`,
  ];
}

/**
 * @param {string} arg
 * @returns {string}
 */
function windowsEscape(arg) {
  // See `windowsEscape` in src/Spawn.ts.
  if (arg.includes('"') || arg.includes("\n") || arg.includes("\r")) {
    throw new Error(
      `The following string must not contain double quotes or newlines: ${JSON.stringify(
        arg,
      )}`,
    );
  }
  return `"${arg.replace(/%/g, '"%"')}"`;
}
