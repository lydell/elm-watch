---
title: Building for production
parent: Guides
nav_order: 3
---

# Building for production

```
elm-watch make --optimize
```

That compiles all targets once, with `elm make --optimize`. The output is plain Elm JS, without any hot reloading code. Then deploy your HTML file and the compiled JS with any static file server. (elm-watch’s [dev server](../server/) is only for development.)

If you use a `Browser.application`, set up your server to serve your HTML file for all URLs of the app, so that reloading the page works.

## Minifying

Elm’s output gets a lot smaller when minified. Use the [JavaScript API](../javascript-api/) and minify in a [postprocess](../postprocess/) function, only in optimize mode:

```js
// elm-watch.mjs
import * as swc from "@swc/core";
import { elmWatch } from "elm-watch";

async function minify(code) {
  return (await swc.minify(code, { compress: true, mangle: true })).code;
}

process.exitCode = await elmWatch({
  // ...
  targets: [
    {
      type: "application",
      name: "Main",
      elmJson: "elm.json",
      inputs: ["src/Main.elm"],
      output: "public/build/main.js",
      postprocess: (code, { compilationMode }) =>
        compilationMode === "optimize" ? minify(code) : code,
    },
  ],
});
```

Why in elm-watch, rather than as a separate step after `elm-watch make`?

- elm-watch minifies all targets in parallel. Minifiers can be slow, so that matters – but it’s annoying to code yourself.
- You can try out the minified code during development: Switch to optimize mode in the [browser UI](../ui/#the-browser-ui).

[SWC] runs on other threads, so it doesn’t block elm-watch. The [production example] shows extra SWC settings that work well for Elm.

## Content hashes

To let browsers cache your JS forever, you might want to put a hash of the content in the file name: `main.js` → `main.f7225565.js`. Don’t do that in the postprocess function, though. You need to know about all the files at once to update the HTML file pointing to them, and postprocessing for several targets runs concurrently. Do it as a separate step after elm-watch is done instead – for example in your `elm-watch.mjs`, after `await elmWatch(...)`:

```js
process.exitCode = await elmWatch({
  // ...
});

if (runMode === "make" && process.exitCode === 0) {
  // Copy files to dist/, add content hashes, update index.html.
}
```

The [production example] does exactly that.

## With another build tool

If you use Vite, esbuild or similar for the rest of your frontend, run `elm-watch make --optimize` first, then your other tool. See [Using elm-watch with other tools](../other-tools/).

[production example]: https://github.com/lydell/elm-watch/tree/main/examples/production#readme
[swc]: https://swc.rs/
