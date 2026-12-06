---
title: How hot reloading works
parent: Background
nav_order: 2
---

<!-- prettier-ignore-start -->

# How hot reloading works
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

When you save an Elm file, elm-watch compiles it and sends the new code to the browser, which swaps it in while keeping your app’s state.

- A hot reload is just like another regular Elm render. Your model, scroll position and other subtle DOM state are kept.
- All `Program` types are supported, and elm-watch does as well as it can with all kinds of changes: `init` (and flags), `update`, `view`, `subscriptions` and ports.
- When a change can’t be hot reloaded, elm-watch reloads the page for you, and tells you why in the browser console.
- In `--optimize` mode, elm-watch always reloads the page. That mode is for trying out what you’ll ship, not for developing.

## When the page is reloaded

Hot reloading runs new code with the previous state. That only works if the previous state is compatible with the new code – otherwise `update` and `view` might throw errors. elm-watch can’t be 100 % sure without changes to the Elm compiler, so it gets maybe 90 % of the way there. Changes to `view` are always safe, but changes to `Model` and `Msg` can sometimes make your program crash at some point.

To detect changes to `Model`, elm-watch runs the new `init` function, and compares the result with last time. If it’s different, it can mean:

- You tweaked a value, like `velocity = 5` to `velocity = 10`. elm-watch reloads the page so you can try out the new initial state.
- You changed the `Cmd`s returned. elm-watch reloads the page so you can try them out.
- You added, removed or renamed a field in a record. elm-watch reloads the page, since the model and functions aren’t compatible.
- You changed a type, like from `Int` to `String`. elm-watch reloads the page.

What elm-watch can’t detect: Say you change `Maybe Int` to `Maybe String`, but `init` always starts with `Nothing`. elm-watch has no clue about the change! But if `view` throws an error during the hot reload, elm-watch catches it and reloads the page, so you don’t waste time in a broken app.

elm-watch also reloads the page when:

- The flags type changed (the flags your page passes to `init` don’t decode anymore).
- The `Program` type changed, for example from `Browser.element` to `Browser.application`.
- `Msg` changed in debug mode. The debugger’s message history can’t be kept then.

Feel free to report weirdness after hot reloading! Some things won’t be solvable, but some might be.

## Under the hood

elm-watch has its own hot reloading implementation, built for Elm. (It doesn’t use [elm-hot], which is more focused on fitting into the hot reloading systems of webpack and Parcel.)

In `elm-watch hot`, elm-watch injects a little extra program into your compiled JS. It renders the [browser UI](../ui/#the-browser-ui) and connects to elm-watch’s WebSocket. When new code arrives, elm-watch evaluates it as a plain script if possible, and as a module only when it has to (see [Scripts, not modules](../compiled-js/#scripts-not-modules) for why that matters).

To make the compiled JS hot reloadable, elm-watch adjusts it with regex replacements and by replacing a few whole functions. Regex sounds brittle, but it’s safe on Elm’s very predictable, machine-written output. And regex is _fast_ – hot reloading isn’t hot if it’s slow.

## The Lamdera compiler

When you compile with the [Lamdera compiler](../elm-watch.json/#lamdera-compiler), the compiled code has hot reloading built in (`Elm.hot`), in Lamdera’s versions of elm/core, elm/browser and elm/virtual-dom. (Those come from the `hot-reload-stop` branches of [lydell/core], [lydell/browser] and [lydell/virtual-dom], which you can also use with the regular Elm compiler.) elm-watch detects `Elm.hot` and uses it instead of adjusting the compiled JS. elm-watch still decides when a full page reload is needed, in the same way as described above.

The biggest win of using the Lamdera compiler (or my forked packages, manually) is that you get a [safer virtual DOM].

[elm-hot]: https://github.com/klazuka/elm-hot
[lydell/browser]: https://github.com/lydell/browser/tree/hot-reload-stop
[lydell/core]: https://github.com/lydell/core/tree/hot-reload-stop
[lydell/virtual-dom]: https://github.com/lydell/virtual-dom/tree/hot-reload-stop
[safer virtual DOM]: https://github.com/lydell/elm-safe-virtual-dom
