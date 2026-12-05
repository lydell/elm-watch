---
title: Using elm-watch with other tools
parent: Guides
nav_order: 2
---

# Using elm-watch with other tools

elm-watch only compiles Elm. If you need TypeScript, CSS compilation or npm packages too, run another tool next to elm-watch – like [Vite] or [esbuild]. I recommend letting elm-watch handle Elm, rather than using an Elm plugin for your other tool: JavaScript build tools come and go, and this way your Elm setup stays the same if you switch.

The idea is simple: elm-watch writes the compiled Elm JS to a file, and your page loads it with a plain `<script>` tag. Your other tool never touches it.

```html
<!-- Elm, compiled by elm-watch. -->
<script src="/build/main.js"></script>
<!-- Everything else, built by your other tool. -->
<script type="module" src="/ts/main.ts"></script>
```

Then, in your JS, use `window.Elm` (don’t `import` the compiled Elm JS – see [Loading the compiled JS](../compiled-js/)):

```js
const app = window.Elm.Main.init({ node: document.getElementById("root") });
```

## Side by side, or in the same process

The simplest is to run elm-watch and your other tool side by side, as two separate commands. [run-pty] makes it easy to start both with one command. Each tool prints its own output in the terminal, and there’s no code connecting them – just configuration.

You can also run them in the same process: Use elm-watch’s [JavaScript API](../javascript-api/), and run your other tool’s JavaScript API in the same script. Then you get one command and one server. Since elm-watch owns the terminal, pass your other tool’s errors to elm-watch, which [shows them](../javascript-api/#showing-errors-from-other-tools) like Elm’s errors – in the terminal and in the browser.

There are examples of both, for both Vite and esbuild:

| Example | What it shows |
| --- | --- |
| [esbuild-side-by-side] | esbuild (and `tsc --watch`) running next to elm-watch, using run-pty. elm-watch serves everything. |
| [esbuild-in-process] | The same, but with esbuild’s JavaScript API running inside `elm-watch.mjs`. |
| [vite-side-by-side] | Vite running next to elm-watch, using run-pty, with the Elm code loaded straight from elm-watch’s server. |
| [vite-in-process] | The same, but with Vite’s dev server running inside elm-watch’s server, in `elm-watch.mts`. |

## Things to know

- Put the outputs where the server you use can serve them. If your other tool serves the page, you can also load the Elm JS straight from elm-watch’s server, like the vite-side-by-side example does. Then elm-watch can make the browser wait until compilation is done (see [Serving Elm outputs](../server/#serving-elm-outputs)).
- Hot reloading works no matter which server serves the page, since the compiled JS connects to elm-watch via WebSocket. elm-watch accepts WebSocket connections from pages on any `localhost` port.
- If your other tool serves the page, elm-watch’s printed link isn’t very useful. Use the [serverLinks](../javascript-api/#server-links) option to change or hide it.
- For production, run `elm-watch make --optimize` first, then your other tool. Make sure it copies the compiled Elm JS as-is. You can let elm-watch minify it in a [postprocess](../postprocess/) function, or let your other tool do it. See [Building for production](../production/).

[esbuild-in-process]: https://github.com/lydell/elm-watch/tree/main/examples/esbuild-in-process#readme
[esbuild-side-by-side]: https://github.com/lydell/elm-watch/tree/main/examples/esbuild-side-by-side#readme
[esbuild]: https://esbuild.github.io/
[run-pty]: https://github.com/lydell/run-pty/
[vite-in-process]: https://github.com/lydell/elm-watch/tree/main/examples/vite-in-process#readme
[vite-side-by-side]: https://github.com/lydell/elm-watch/tree/main/examples/vite-side-by-side#readme
[vite]: https://vitejs.dev/
