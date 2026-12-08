---
title: Getting started
nav_order: 2
---

<!-- prettier-ignore-start -->

# Getting started
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

Already have an app built with webpack, Vite or similar? See [Using elm-watch with other tools](../other-tools/).

## 1. Install

```
npm install --save-dev elm-watch
```

You need to install [Elm itself][elm-guide-install] separately (in whatever way you prefer), and Node.js 22 or newer. If you install Elm with npm (`npm install --save-dev elm`), elm-watch uses that one, even if you have another Elm installed globally: It looks in `node_modules/.bin` (next to `elm-watch.json` and in all parent folders) before `PATH`.

Don’t have an Elm project yet? Create one with `elm init`.

## 2. Create elm-watch.json

```
npx elm-watch init
```

That creates an [elm-watch.json](../elm-watch.json/) file. It looks for Elm files with `main` in the `"source-directories"` of your `elm.json`, and creates a _target_ for each of them:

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

A target is like one `elm make src/Main.elm --output public/build/main.js` command. Adjust the outputs to where you want them.

Then add `"serve": "public"` next to `"targets"`. That lets elm-watch’s [dev server](../server/) serve the files in the `public/` folder (or whichever folder you want). That includes the HTML file in the next step at `/index.html`, and the compiled JS at `/build/main.js`. (If you already serve your files some other way, you can skip this.)

## 3. Create an HTML file

elm-watch turns your Elm files into JS files, just like `elm make src/Main.elm --output public/build/main.js` – nothing more. You are in charge of the HTML file that loads the JS and starts your app.

Create `public/index.html`:

```html
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <script src="/build/main.js"></script>
  </head>
  <body>
    <div id="root"></div>
    <script>
      var app = Elm.Main.init({ node: document.getElementById("root") });
    </script>
  </body>
</html>
```

That’s for `Browser.sandbox` and `Browser.element`. For `Browser.document` and `Browser.application`, remove the `<div>` and call `Elm.Main.init()` without arguments – they take over the whole page.

Load the compiled JS with a plain `<script>` tag – not `type="module"`, and not `import`. It creates a global `Elm` object with your apps in it. See [Loading the compiled JS](../compiled-js/) for more.

Start the URL with a `/` (`/build/main.js`, not `build/main.js` – an _absolute_ path), so that it works on any page of a `Browser.application`.

## 4. Start watching

```
npx elm-watch hot
```

Open the link that elm-watch prints. You should see your app, and a ✅ in the bottom-left corner: That’s elm-watch’s [browser UI](../ui/). Edit an Elm file, and see the change [hot reload](../hot-reloading/).

Until you open the page, elm-watch only type checks your code. It compiles the JS once a page needs it – that’s what makes elm-watch fast with many apps.

## 5. Build for production

```
npx elm-watch make --optimize
```

That compiles all targets once, with `--optimize`, and without any hot reloading code. Then deploy your HTML file and the compiled JS with any static file server. (elm-watch’s dev server is only for development.)

## Next steps

- Need TypeScript, CSS compilation or a bundler too? Run elm-watch alongside another tool – see the [examples with esbuild and Vite](https://github.com/lydell/elm-watch/tree/main/examples#readme).
- Want to minify the compiled JS, compute your targets, or proxy API requests? Switch to the [JavaScript API](../javascript-api/) with `npx elm-watch init --javascript` (or `--typescript`).
- Making an Elm package? `elm-watch init` creates a [package target](../elm-watch.json/#package-targets) instead, which type checks your package.
- Click error locations to [open them in your editor](../editor/).

[elm-guide-install]: https://guide.elm-lang.org/install/elm.html
