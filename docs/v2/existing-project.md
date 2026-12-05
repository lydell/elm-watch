---
title: Adding elm-watch to an existing project
parent: Guides
nav_order: 3
---

# Adding elm-watch to an existing project

Already have an app built with webpack, Parcel, Vite or similar, using an Elm plugin? Here’s how to switch to elm-watch for the Elm part, and keep your other tool for everything else.

## 1. Create the targets

Run `npx elm-watch init` in the folder with your `elm.json`. It creates an [elm-watch.json](../elm-watch.json/) with a target for each Elm file with `main`.

If you have many Elm apps, or want to minify Elm’s output with elm-watch, use `npx elm-watch init --javascript` instead, for the [JavaScript API](../javascript-api/). Then you can compute your targets with code.

Set each target’s `"output"` to a place where your other tool’s dev server serves files from as-is, such as Vite’s `public/` folder. Or let elm-watch serve the outputs, and load them straight from elm-watch’s server (like the [vite-side-by-side example] does).

## 2. Load the compiled JS with a script tag

Remove the Elm plugin from your other tool’s config. Then load the compiled Elm JS with a plain `<script>` tag in your HTML, before your other JS:

```html
<script src="/build/main.js"></script>
<script type="module" src="/src/main.ts"></script>
```

And use `window.Elm` instead of importing your Elm code:

```diff
-import { Elm } from "./src/Main.elm";

 const root = document.getElementById("root");
-const app = Elm.Main.init({ node: root });
+const app = window.Elm.Main.init({ node: root });
```

Don’t `import` the compiled JS – see [Scripts, not modules](../compiled-js/#scripts-not-modules) for why.

## 3. Run both tools

Run elm-watch and your other tool side by side, for example with [run-pty]:

```json
"scripts": {
  "start": "run-pty % elm-watch hot % vite",
  "build": "elm-watch make --optimize && vite build"
}
```

Open the link that your other tool prints. Hot reloading works no matter which server serves the page.

See [Using elm-watch with other tools](../other-tools/) for more details, other ways of setting it up, and examples with Vite and esbuild.

## Coming from elm-live or elm-go

elm-watch’s [dev server](../server/) does the same job. Add `"serve"` to elm-watch.json, and you get static files, `index.html` for `Browser.application`, and CSS hot reloading. Things like proxying API requests need a few lines of code with a [custom server](../javascript-api/#custom-server).

[run-pty]: https://github.com/lydell/run-pty/
[vite-side-by-side example]: https://github.com/lydell/elm-watch/tree/main/examples/vite-side-by-side#readme
