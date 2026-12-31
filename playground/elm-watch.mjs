// @ts-check
import * as http from "node:http";
import { parseArgs } from "node:util";
import { elmWatch as elmWatchUntyped } from "../src/index.ts";
import { generate } from "./generate.js";
import { postprocessFor } from "./postprocess.js";

// The source code validates the options at runtime and takes `unknown`. Use
// the public types, like when importing from the npm package.
/** @type {typeof import("../index.d.ts").elmWatch} */
const elmWatch = elmWatchUntyped;

// Usage:
//
//     node --run start
//     node --run start -- Html Sandbox
//     node --run start -- --generated=1
//     node --run start -- --generated=3
//     node elm-watch.mjs make --optimize
//     node elm-watch.mjs make --optimize Html Sandbox
const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    debug: { type: "boolean", default: false },
    optimize: { type: "boolean", default: false },
    // Generate lots of targets, see generate.js. The value scales the size
    // of the large targets (larger is slower to compile).
    generated: { type: "string" },
  },
});

const [runMode = "hot", ...targetNames] = positionals;

const generatedScale =
  values.generated === undefined ? undefined : Number(values.generated);

if (
  generatedScale !== undefined &&
  !(Number.isFinite(generatedScale) && generatedScale > 0)
) {
  console.error(
    `Expected --generated to be a positive number, but got: ${values.generated}`,
  );
  process.exit(1);
}

if (runMode !== "hot" && runMode !== "make") {
  console.error(`Expected "hot" or "make", but got: ${runMode}`);
  process.exit(1);
}

/**
 * @param {string} name
 * @param {Array<string>} inputs
 * @param {string} output
 * @param {string} [elmJson]
 * @returns {import("../index.d.ts").Target}
 */
function target(name, inputs, output, elmJson = "elm.json") {
  return {
    type: "application",
    name,
    elmJson,
    inputs,
    output,
    postprocess: postprocessFor(name),
  };
}

const targets = [
  target("Html", ["src/HtmlMain.elm"], "public/build/HtmlMain.js"),
  target("Sandbox", ["src/SandboxMain.elm"], "public/build/SandboxMain.js"),
  target("Element", ["src/ElementMain.elm"], "public/build/ElementMain.js"),
  target("Document", ["src/DocumentMain.elm"], "public/build/DocumentMain.js"),
  target("Hostile", ["src/HostileMain.elm"], "public/build/HostileMain.js"),
  target(
    "Application",
    ["src/ApplicationMain.elm"],
    "public/build/ApplicationMain.js",
  ),
  target("Worker", ["src/WorkerMain.elm"], "public/build/WorkerMain.js"),
  target("WorkerESM", ["src/WorkerMain.elm"], "public/build/WorkerMainESM.js"),
  target(
    "Frankenstein",
    [
      "src/ApplicationMain.elm",
      "src/DocumentMain.elm",
      "src/ElementMain.elm",
      "src/HtmlMain.elm",
      "src/SandboxMain.elm",
      "src/WorkerMain.elm",
    ],
    "public/build/Frankenstein.js",
  ),
  ...(generatedScale !== undefined
    ? generate(import.meta.dirname, generatedScale).map((t) =>
        target(t.name, t.inputs, t.output, t.elmJson),
      )
    : []),
];

const enabledTargets =
  targetNames.length === 0
    ? targets
    : targets.filter((t) => targetNames.includes(t.name));

if (enabledTargets.length === 0) {
  console.error(
    `No targets match: ${targetNames.join(", ")}\nAvailable targets:\n${targets.map((t) => t.name).join("\n")}`,
  );
  process.exit(1);
}

process.exitCode = await elmWatch({
  root: import.meta.dirname,
  runMode,
  compilationMode: values.optimize
    ? "optimize"
    : values.debug
      ? "debug"
      : "standard",
  serve: "public",
  targets: enabledTargets,
  createServer: ({ onRequest, onUpgrade }) =>
    http
      .createServer((request, response) => {
        // Visit any page via cached.localhost to test that hot reloading
        // works even if the browser has cached the compiled Elm code.
        if (request.headers.host?.startsWith("cached.localhost:") === true) {
          response.setHeader("Cache-Control", "max-age=3600");
        }
        onRequest(request, response);
      })
      .on("upgrade", onUpgrade),
});
