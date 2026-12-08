---
title: CLI
parent: Reference
nav_order: 1
---

<!-- prettier-ignore-start -->

# CLI
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

The `elm-watch` command uses the closest [elm-watch.json](../elm-watch.json/) up the directory tree. Run `elm-watch --help` for a summary.

## elm-watch hot

```
elm-watch hot [--debug|--optimize] [target names...]
```

Compiles your targets, and recompiles whenever your Elm files change. The compiled JS gets extra code for [hot reloading](../hot-reloading/) and the [browser UI](../ui/), and connects to elm-watch via WebSocket.

Only targets that are open in a browser are compiled. The rest are only type checked, which is faster. The most recently used target is compiled first.

You can switch compilation mode per target in the [browser UI](../ui/#the-browser-ui). elm-watch remembers your choice. `--debug` and `--optimize` set the mode for targets you haven’t switched in the browser.

It restarts itself when `elm-watch.json` changes. Stop it with <kbd>ctrl+c</kbd>.

## elm-watch make

```
elm-watch make [--debug|--optimize] [target names...]
```

Compiles all targets once, and exits. The output is exactly what `elm make` produces (unless you [postprocess](../postprocess/) it) – no hot reloading code. Use `elm-watch make --optimize` for production.

The exit code is 1 if there are any errors.

### GitHub Actions

When run in GitHub Actions, `elm-watch make` also reports errors as annotations. They show up on the code in the “Files changed” tab of pull requests, and in the summary of the run. You don’t need to set anything up. GitHub keeps at most 10 error annotations per step. The log always has all errors.

## Target names

By default, all targets are compiled. Pass target names to only compile some. Names are matched by substring: `elm-watch hot app 🇸🇪` compiles only targets whose names contain “app” or “🇸🇪”.

## elm-watch init

```
elm-watch init [--javascript|--typescript]
```

Creates an `elm-watch.json` in the current directory, with a target for each Elm file with `main` in the `"source-directories"` of your `elm.json`. In an Elm package, it creates a [package target](../elm-watch.json/#package-targets) instead.

With `--javascript` or `--typescript`, it creates `elm-watch.mjs` or `elm-watch.mts` instead, for using the [JavaScript API](../javascript-api/). If you already have an `elm-watch.json`, it is converted to the new file (and `elm-watch.json` is removed).

## elm-watch editor

```
elm-watch editor
```

Helps you set up the `ELM_WATCH_OPEN_EDITOR` environment variable. See [Opening errors in your editor](../editor/#elm_watch_open_editor).
