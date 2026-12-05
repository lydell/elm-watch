---
title: Postprocess
parent: Reference
nav_order: 5
---

<!-- prettier-ignore-start -->

# Postprocess
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

Postprocessing lets you change Elm’s JS output. It’s for two things:

- Patching the JS, both during development and in production.
- Minifying the JS for [production](../production/).

Postprocessing requires the [JavaScript API](../javascript-api/). Each target can have a `postprocess` function, which gets Elm’s JS and returns new JS – essentially a `String -> String` function:

```js
// elm-watch.mjs
import { elmWatch } from "elm-watch";

process.exitCode = await elmWatch({
  root: import.meta.dirname,
  runMode: "hot",
  targets: [
    {
      type: "application",
      name: "Main",
      elmJson: "elm.json",
      inputs: ["src/Main.elm"],
      output: "build/main.js",
      postprocess: (code) => code.replace(/'apple'/g, "'banana'"),
    },
  ],
});
```

Here’s a bigger example, which patches the code in all modes, minifies it in optimize mode, and uses the same function for two targets:

```js
// elm-watch.mjs
import * as swc from "@swc/core";
import { elmWatch } from "elm-watch";

function patch(code) {
  // Silly example: Change all occurrences of the string 'apple' to 'banana'.
  return code.replace(/'apple'/g, "'banana'");
}

async function postprocess(code, { compilationMode }) {
  switch (compilationMode) {
    case "standard":
    case "debug":
      return patch(code);

    case "optimize":
      return (await swc.minify(patch(code), { compress: true, mangle: true }))
        .code;
  }
}

process.exitCode = await elmWatch({
  root: import.meta.dirname,
  runMode: process.argv[2] === "make" ? "make" : "hot",
  compilationMode: process.argv.includes("--optimize")
    ? "optimize"
    : "standard",
  targets: [
    {
      type: "application",
      name: "App",
      elmJson: "elm.json",
      inputs: ["src/App.elm"],
      output: "build/app.js",
      postprocess,
    },
    {
      type: "application",
      name: "Admin",
      elmJson: "elm.json",
      inputs: ["src/Admin.elm"],
      output: "build/admin.js",
      postprocess,
    },
  ],
});
```

## The function

Type definition (`import type { Postprocess } from "elm-watch"`):

```ts
type Postprocess = (
  code: string,
  info: {
    compilationMode: "debug" | "standard" | "optimize";
    runMode: "hot" | "make";
  },
) => string | Promise<string>;
```

- `code` is Elm’s JS output. In `"hot"` mode, elm-watch has already added its hot reloading code to it.
- `info.compilationMode` lets you for example only minify in optimize mode.
- `info.runMode` is `"hot"` or `"make"`. I recommend doing the same work in both, but the possibility is there.
- Return the new JS (a string), or a promise of it. Returning anything else is an error.
- Throw an error (or return a rejected promise) on failure. elm-watch shows the error just like a compilation error.
- In `"make"` mode, postprocessing is skipped as soon as any target has an error, since the build is going to fail anyway.

There’s no target name parameter, since each target has its own function. To use the same function for several targets, define it once and refer to it from each target. If it needs to behave a little differently per target, create it with a helper function that takes the target name.

Debugging tip: `console.log` in your postprocess function competes with elm-watch’s terminal output. Instead, throw an error with the information you’re after: `throw new Error(JSON.stringify(myDebugStuff))`. Then elm-watch shows it.

## Performance

Your postprocess function runs in the same thread as elm-watch. Simple things like a few `.replace()` calls are very fast. But heavy, synchronous work blocks elm-watch from doing anything else in the meantime – such as updating the terminal or talking to the browser.

Minifiers like [SWC] and [esbuild] do their work on other threads, so they don’t have this problem. Also, you probably only minify in optimize mode, which you rarely use while developing.

Postprocessing for several targets runs concurrently, as long as your function is async.

## Side effects

Your postprocess function is supposed to be a pure `String -> String` function: elm-watch decides when to call it, and assumes that calling it is harmless. But some side effects can be OK, if done with care. For example, generating TypeScript types for your Elm app’s flags and ports with [elm-ts-types], and writing them to a `.d.ts` file.

Postprocess functions run in the same thread as elm-watch, so two synchronous side effects never run at the same time. But there are still things to keep in mind:

- Your function might be called for code that ends up being thrown away. If an Elm file changes during postprocessing, elm-watch ignores the result and starts over. elm-watch can’t stop your function, though, so its side effects still happen. Side effects that only depend on `code` and are done synchronously are fine: The latest call always finishes last. After an `await`, on the other hand, an older call might finish after a newer one.
- Async functions for several targets interleave (see [Performance](#performance)). Don’t let several targets write to the same file.
- Slow side effects delay the code from reaching the browser. Use `setTimeout` to run them later: elm-watch writes the output file and sends the code to the browser right after your function returns, before any `setTimeout` callback gets a chance to run.
- Errors thrown in a `setTimeout` callback crash elm-watch. Catch them, and since elm-watch owns the terminal, report them some other way, such as in the generated file itself.
- In hot mode, elm-watch only compiles targets that are open in a browser (and only type checks the rest). So your function only runs for those.

```js
import * as fs from "node:fs";
import { generateTypeScript } from "elm-ts-types";

function postprocess(code) {
  setTimeout(() => {
    let types;
    try {
      types = generateTypeScript(code);
    } catch (error) {
      types = `// elm-ts-types failed: ${error}`;
    }
    fs.writeFileSync("src/elm.d.ts", types);
  }, 0);
  return code;
}
```

See the [vite-in-process example] for a full example.

## Warning: “Bricked” setup

Doing string replacements on source code is very easy to mess up! You will probably end up with syntax errors on your first attempts.

{: .warning }  
⚠️ Syntax errors might “brick” your setup!

At first, elm-watch’s browser UI shows “⛔️ Eval error” and in the browser console you’ll see the syntax error. But if you refresh the page, you’ll load a JavaScript file with syntax errors in it, which means none of it will run! That includes the code that elm-watch injects for its browser UI and for connecting via WebSocket, which in turn means that elm-watch thinks it can skip compiling your target (since no page has connected via WebSocket) and only type check it. Basically, it’ll feel like elm-watch has stopped working no matter what you do.

To “unbrick” it:

1. Remove the output JavaScript file.
2. Cause a recompile, by re-saving an Elm file, or by restarting elm-watch (saving your entrypoint file makes `node --watch` restart it).

elm-watch has no good way of detecting this situation, so removing the output JavaScript file is an important trick to remember. And resist the urge to refresh the page while working on your postprocess function – you’ll get more help from elm-watch if you don’t.

[elm-ts-types]: https://github.com/lydell/elm-ts-types
[esbuild]: https://esbuild.github.io/
[swc]: https://swc.rs/
[vite-in-process example]: https://github.com/lydell/elm-watch/tree/main/examples/vite-in-process#readme
