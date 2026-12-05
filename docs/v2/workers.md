---
title: Workers and Node.js
parent: Guides
nav_order: 7
---

# Workers and Node.js

Elm has [Platform.worker] programs – programs without `view`. They are sometimes used in Web Workers or in Node.js (see [Loading the compiled JS](../compiled-js/#in-nodejs)).

Hot reloading works in both, with two differences compared to a web page:

- There’s no [browser UI](../ui/#the-browser-ui). elm-watch logs to the console instead. To run in optimize mode, start with `elm-watch hot --optimize` (or the `compilationMode` option of the [JavaScript API](../javascript-api/)). (Worker programs have no debug mode.)
- There’s no page to reload. When a change can’t be hot reloaded (such as adding a port), or in optimize mode, elm-watch logs a message, and you need to restart your program yourself.

To restart automatically instead, define `globalThis.ELM_WATCH_FULL_RELOAD`:

```js
globalThis.ELM_WATCH_FULL_RELOAD = () => {
  // Do whatever you need to restart your application here.
};
```

The [Node.js example][examples/nodejs] shows how to do it in Node.js. It’s not particularly easy, but it is possible!

[examples/nodejs]: https://github.com/lydell/elm-watch/tree/main/examples/nodejs#readme
[platform.worker]: https://package.elm-lang.org/packages/elm/core/latest/Platform#worker
