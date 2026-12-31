# elm-watch playground

This is a playground for developing elm-watch itself. It has Elm programs of all kinds, and pages that try out special cases. It is not meant as an example to learn from – see the [examples] for that.

## How to run

1. `cd` to the _repository root_ (not this folder). We need to start there because the playground runs elm-watch from source, instead of a pre-built elm-watch from npm.
2. Run `npm ci` to install dependencies for elm-watch.
3. Run `cd playground` to go into this folder.
4. Run `npm ci` to install dependencies for the playground.
5. Run `node --run start`.
6. Open the link that elm-watch prints. The index page links to all the pages.
7. Edit an Elm file in `src/` and watch the browser be automatically updated.

`node --run start` restarts elm-watch whenever you edit its source code (in `../src/` and `../client/`) or the playground’s own JavaScript files.

You can also enable only some targets: `node --run start -- Html Sandbox`.

## Generated targets

Run `node --run start -- --generated=1` to also include generated targets: [generate.js](./generate.js) generates a bunch of Elm projects in `generated/`, each with its own `elm.json` and a small and a large target. That’s useful for seeing how elm-watch behaves with many targets: several “Dependencies” lines, and compilations that aren’t instant. Their `elm-stuff/` folders are deleted on every start, so Elm compiles them from scratch every time.

The number scales the size of the large targets: `--generated=3` makes them three times as large.

[examples]: https://github.com/lydell/elm-watch/tree/main/examples#readme
