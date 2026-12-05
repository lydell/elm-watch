---
title: Workers and Node.js
parent: Guides
nav_order: 8
---

# Workers and Node.js

Elm has [Platform.worker] programs – programs without `view`. They are sometimes used in Web Workers or in Node.js (see [Loading the compiled JS](../compiled-js/#in-nodejs)).

elm-watch works in both Web Workers and Node.js. The biggest difference compared to running in a web page, is that you don’t get the [browser UI](../ui/#the-browser-ui). Instead, elm-watch only logs to the console. There is no UI to switch compilation mode, so the mode is set when starting elm-watch. (Worker programs don’t have a debug mode, though.) With the [JavaScript API](../javascript-api/), you can use the `compilationMode` option to start in optimize mode.

Another important difference is that outside a web page there is no concept of “reloading the page”. Sometimes it is not possible to hot reload an Elm app, such as when adding a new port. Then the whole application needs to be reloaded. In a web page, elm-watch automatically reloads the page. In a Web Worker or Node.js, elm-watch can’t do that. Instead, elm-watch logs a message about this, and you need to restart your program yourself. In optimize mode, elm-watch never hot reloads – every change needs a full reload. Luckily, there is a way you can improve this experience.

You can define `globalThis.ELM_WATCH_FULL_RELOAD` to be a function that does a “full reload”:

```js
globalThis.ELM_WATCH_FULL_RELOAD = () => {
  // Do whatever you need to restart your application here.
};
```

For an example of how to do this in Node.js, see the [Node.js example][examples/nodejs]. It’s not particularly easy, but it is possible!

Note that you need a recent enough Node.js version that supports the `WebSocket` global (in short, basically Node.js 22 or later).

[examples/nodejs]: https://github.com/lydell/elm-watch/tree/main/examples/nodejs#readme
[platform.worker]: https://package.elm-lang.org/packages/elm/core/latest/Platform#worker
