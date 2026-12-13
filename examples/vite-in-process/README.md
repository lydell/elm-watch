# elm-watch with Vite in the same process example

This example uses [Vite] for TypeScript, CSS and npm packages, by running Vite’s dev server _inside_ elm-watch’s server, in [elm-watch.mts](./elm-watch.mts). Run everything as one command, with just one port.

- elm-watch compiles Elm to `public/build/main.js`, and serves it.
- Vite serves everything else: [index.html](./index.html), [ts/main.ts](./ts/main.ts) (which uses the [js-confetti] npm package) and [ts/style.css](./ts/style.css). Vite hot reloads CSS and shows TypeScript syntax errors in the browser.
- Vite runs in [middleware mode](https://vite.dev/config/server-options#server-middlewaremode), passed to elm-watch via a [custom server](https://lydell.github.io/elm-watch/v2/javascript-api/#custom-server). Requests for `/build/` go to elm-watch and all other requests go to Vite. elm-watch serves the compiled Elm code exactly as is (Vite would inject code into it), and waits for compilation to finish if needed.
- `index.html` loads the compiled Elm code with a plain script tag (see [Scripts, not modules](https://lydell.github.io/elm-watch/v2/compiled-js/#scripts-not-modules)). Vite leaves it alone, and copies `public/` as-is when building for production.
- Vite is silent in the terminal, since elm-watch clears the screen and moves the cursor around to update its output. Vite shows its errors in the browser instead. Unlike in the [esbuild in process example](../esbuild-in-process/), the errors aren’t passed to elm-watch with an [error reporter](https://lydell.github.io/elm-watch/v2/javascript-api/#showing-errors-from-other-tools). It’s possible to catch Vite’s errors with a custom logger, but Vite only says when an error happens, never when it has been fixed. Also, Vite only transforms files when the browser asks for them. Clearing fixed errors and finding new ones without a browser requires lots of code that relies on Vite internals, so this example doesn’t do it.
- The Elm code is minified with [rolldown] (which Vite uses for bundling) in a [postprocess](https://lydell.github.io/elm-watch/v2/postprocess/) function, in optimize mode.
- TypeScript types for the Elm app’s flags and ports are generated with [elm-ts-types] in the postprocess function, to `ts/elm.d.ts` (gitignored). For example, if you change the type of a port in Elm, `tsc` and your editor tell you where the TypeScript code needs updating. It runs in a `setTimeout`, so that it doesn’t delay the compiled code from reaching the browser. Note: The types are only regenerated when elm-watch actually compiles the app – in hot mode, that’s when the app is open in a browser. On a fresh clone, run `node --run start` (and open the app) or `node --run build` once to create `ts/elm.d.ts`.
- `elm-watch.mts` is TypeScript. Node.js runs it directly, by stripping the types. You can create such a file with `elm-watch init --typescript`.

There’s no type checking during development – Vite only removes the types. In a project with not much TypeScript, your editor showing type errors is often enough. Run `node --run check` (which runs `tsc`) before committing, and on CI.

See [Running an example](../README.md#running-an-example) first.

1. Run `node --run start` (which runs `node --watch elm-watch.mts hot`) to start elm-watch and Vite for development.
2. The previous command prints a link to elm-watch’s server. Open it in a browser.
3. Edit `src/Main.elm` or `ts/style.css` and watch the browser be automatically updated.
4. Edit `ts/main.ts` and watch the page reload. Try making a syntax error, and see it in the browser.
5. Stop elm-watch.
6. Run `node --run build` to build for production. That runs elm-watch in `--optimize` mode, followed by `vite build`.
7. Run `npx vite preview` to try out the production build.

Compare with the [Vite side by side example](../vite-side-by-side/).

[elm-ts-types]: https://github.com/lydell/elm-ts-types
[js-confetti]: https://github.com/loonywizard/js-confetti
[rolldown]: https://rolldown.rs/
[vite]: https://vite.dev/
