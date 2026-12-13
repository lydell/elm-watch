# Lamdera compiler example

This is a vanilla Elm app (no Lamdera backend or Lamdera packages), compiled with the [Lamdera compiler] instead of `elm`, by setting `"compiler": "lamdera"` in [elm-watch.json](./elm-watch.json).

The Lamdera compiler can compile any Elm app, and comes with improvements to elm/core, elm/browser and elm/virtual-dom. One of them is built-in hot reloading (`Elm.hot`), which elm-watch uses instead of patching the compiled code. The [lamdera] npm package installs the compiler, so `elm` isn’t needed at all.

See [Running an example](../README.md#running-an-example) first.

1. Run `node --run start` (which runs `elm-watch hot`) to start elm-watch for development.
2. The previous command prints a link to elm-watch’s server. Open it in a browser.
3. Edit `src/Main.elm` and watch the browser be automatically updated.
4. Stop elm-watch.
5. Run `node --run build` (which runs `elm-watch make --optimize`) to build for production. In `--optimize` mode there is no `Elm.hot`, and no minification in this example.

[Lamdera compiler]: https://github.com/lamdera/compiler/
[lamdera]: https://www.npmjs.com/package/lamdera
