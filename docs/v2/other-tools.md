---
title: Using elm-watch with other tools
parent: Guides
nav_order: 2
---

<!-- prettier-ignore-start -->

# Using elm-watch with other tools
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

elm-watch only compiles Elm. If you need TypeScript, CSS compilation or npm packages too, run another tool next to elm-watch – like [Vite] or [esbuild]. I recommend letting elm-watch handle Elm, rather than using an Elm plugin for your other tool. JavaScript build tools come and go, and this way your Elm setup stays the same if you switch.

The idea is simple: elm-watch writes the compiled Elm JS to a file, and your page loads it with a plain `<script>` tag. Your other tool never touches it.

These steps work both for a new project and for switching an existing one (built with webpack, Parcel, Vite or similar, using an Elm plugin) to elm-watch.

## 1. Create the targets

Run `npx elm-watch init` in the folder with your `elm.json`. It creates an [elm-watch.json](../elm-watch.json/) with a target for each Elm file with `main`.

Set each target’s `"output"` to a folder that your other tool serves as-is, such as Vite’s `public/` folder:

<!-- prettier-ignore -->
```json
{
    "targets": {
        "Main": {
            "type": "application",
            "elmJson": "elm.json",
            "inputs": [
                "src/Main.elm"
            ],
            "output": "public/build/main.js"
        }
    }
}
```

## 2. Load the compiled JS with a script tag

Remove the Elm plugin from your other tool’s config, if you had one. Then load the compiled Elm JS with a plain `<script>` tag in your HTML, before your other JS:

```html
<!-- Elm, compiled by elm-watch. -->
<script src="/build/main.js"></script>
<!-- Everything else, built by your other tool. -->
<script type="module" src="/src/main.ts"></script>
```

In your JS, use `window.Elm` instead of importing your Elm code:

```diff
-import { Elm } from "./src/Main.elm";

 const root = document.getElementById("root");
-const app = Elm.Main.init({ node: root });
+const app = window.Elm.Main.init({ node: root });
```

Don’t `import` the compiled JS – see [Scripts, not modules](../compiled-js/#scripts-not-modules) for why.

## 3. Run both tools

Run elm-watch and your other tool side by side, for example with [run-pty], which starts both with one command:

```json
"scripts": {
  "start": "run-pty % elm-watch hot % vite",
  "build": "elm-watch make --optimize && vite build"
}
```

Open the dev server from the other tool, not elm-watch’s. Hot reloading works no matter which server serves the page, since the compiled JS connects to elm-watch via WebSocket. (elm-watch accepts WebSocket connections from pages on any `localhost` port.)

elm-watch prints a link to its own server, which isn’t very useful here. Use the [serverLinks](../javascript-api/#server-links) option to change or hide it.

For production, run `elm-watch make --optimize` first, then your other tool, which copies the compiled Elm JS as-is from `public/`. You can let elm-watch minify it in a [postprocess](../postprocess/) function, or let your other tool do it. See [Building for production](../production/).

## Side by side, or in the same process

Running the tools side by side, as two separate commands, is the simplest. Each tool prints its own output in the terminal, and there’s no code connecting them – just configuration.

You can also run them in the same process. Use elm-watch’s [JavaScript API](../javascript-api/), and run your other tool’s JavaScript API in the same script. Then you get one command and one server. Since elm-watch clears the screen and moves the cursor around to update its output, pass your other tool’s errors to elm-watch, which [shows them](../javascript-api/#showing-errors-from-other-tools) like Elm’s errors – in the terminal and in the browser.

There are examples of both, for both Vite and esbuild:

| Example | What it shows |
| --- | --- |
| [esbuild-side-by-side] | esbuild (and `tsc --watch`) running next to elm-watch, using run-pty. elm-watch serves everything. |
| [esbuild-in-process] | The same, but with esbuild’s JavaScript API running inside `elm-watch.mjs`. |
| [vite-side-by-side] | Vite running next to elm-watch, using run-pty, with the Elm code loaded straight from elm-watch’s server. |
| [vite-in-process] | The same, but with Vite’s dev server running inside elm-watch’s server, in `elm-watch.mts`. |

The vite-side-by-side example loads the Elm JS straight from elm-watch’s server, instead of via Vite. Then elm-watch can make the browser wait until compilation is done (see [Serving Elm outputs](../server/#serving-elm-outputs)).

## Coming from elm-live

elm-watch’s [dev server](../server/) does mostly the same job as elm-live. Add `"serve"` to elm-watch.json, and you get static files, `index.html` for `Browser.application`, and CSS hot reloading. Things like proxying API requests need a few lines of code with a [custom server](../javascript-api/#custom-server).

[esbuild-in-process]: https://github.com/lydell/elm-watch/tree/main/examples/esbuild-in-process#readme
[esbuild-side-by-side]: https://github.com/lydell/elm-watch/tree/main/examples/esbuild-side-by-side#readme
[esbuild]: https://esbuild.github.io/
[run-pty]: https://github.com/lydell/run-pty/
[vite-in-process]: https://github.com/lydell/elm-watch/tree/main/examples/vite-in-process#readme
[vite-side-by-side]: https://github.com/lydell/elm-watch/tree/main/examples/vite-side-by-side#readme
[vite]: https://vitejs.dev/
