---
title: Home
nav_order: 1
---

# elm-watch

> `elm make` in watch mode. Fast and reliable.

elm-watch recompiles whenever your Elm files change, and hot reloads the compiled JS in the browser. It does as little as possible besides running `elm make` for you – that’s what makes it fast. Use it on its own, or alongside Vite, esbuild or whatever you use for the rest of your frontend.

```
npm install --save-dev elm-watch
npx elm-watch init
npx elm-watch hot
```

👉 [Getting started](./getting-started/) walks you through it step by step.

## What you get

- [Hot reloading](./hot-reloading/) that keeps your model and scroll position. When a change can’t be hot reloaded, elm-watch reloads the page for you and tells you why.
- Elm’s errors in full color, [one at a time](./browser-ui/#one-error-at-a-time) – in the terminal and in the browser. Click an error location to [open it in your editor](./browser-ui/#clickable-error-locations).
- A tiny [browser UI](./browser-ui/) that always shows the latest status, and lets you switch to `--debug` or `--optimize` with a click.
- Many apps without slowdown: Only the apps you have open in the browser are compiled – most recently used first. The rest are only type checked.
- An optional [dev server](./server/) that works for `Browser.application` out of the box.
- A [JavaScript API](./javascript-api/) for when you outgrow `elm-watch.json`: compute your targets, [postprocess](./postprocess/) Elm’s output, or customize the server.

## I want to…

- [Load the compiled JS in my HTML](./getting-started/#create-an-html-file)
- [Use `window.Elm`, or `import` my Elm code](./window.Elm/)
- [Make a `Browser.application` work](./server/#indexhtml)
- [Use elm-watch together with Vite or esbuild](https://github.com/lydell/elm-watch/tree/main/examples#readme)
- [Build for production](https://github.com/lydell/elm-watch/tree/main/examples/production#readme)
- [Open errors in my editor](./browser-ui/#clickable-error-locations)
- [Test on my phone](./server/#network-exposure)
- [Proxy API requests to my backend](./server/#custom-server)
- [Use HTTPS](./https/)
- [Minify or patch Elm’s output](./postprocess/)
- [Develop an Elm package](./elm-watch.json/#package-targets)
- [Use the Lamdera compiler](./elm-watch.json/#lamdera-compiler)
- [Run Elm in Node.js or a Web Worker](./workers/)
- [Understand why elm-watch works the way it does](./what-elm-watch-is/)
