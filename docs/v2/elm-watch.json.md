---
title: elm-watch.json
parent: Reference
nav_order: 2
---

<!-- prettier-ignore-start -->

# elm-watch.json
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

The `elm-watch` command uses the closest `elm-watch.json` up the directory tree. You can have a single `elm-watch.json` for several apps with different `elm.json` files – each target says which `elm.json` it uses. Create one with `elm-watch init`.

Need to compute your targets, [postprocess](../postprocess/) Elm’s output or customize the server? Use the [JavaScript API](../javascript-api/) instead.

Example:

<!-- prettier-ignore -->
```json
{
    "serve": "public",
    "targets": {
        "Main": {
            "type": "application",
            "elmJson": "elm.json",
            "inputs": [
                "src/Main.elm"
            ],
            "output": "public/build/main.js"
        },
        "😎 Admin": {
            "type": "application",
            "elmJson": "admin/elm.json",
            "inputs": [
                "admin/src/Admin.elm"
            ],
            "output": "public/build/admin.js"
        }
    }
}
```

## Fields

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| [targets](#targets) | `object` | _Required_ | What to compile. At least one target is required. |
| serve | `string` | unset | A directory of static files for elm-watch’s [dev server](../server/) to serve. |
| port | `number` | Same as last time, or an arbitrary available port. | The port for elm-watch’s HTTP and WebSocket server. Only set it if you need the exact same port every time. If you remove `"port"` later, elm-watch goes back to the port it used before. Note that [some ports can’t be used][port-blocking]. |
| host | `string` | `"127.0.0.1"` | The host for elm-watch’s server to listen on. Use `"0.0.0.0"` to expose it on the local network. See [Network exposure](../server/#network-exposure). |
| allowedHosts | `Array<string>` | `[]` | Extra host names that elm-watch’s server accepts requests for. See [Allowed hosts](../server/#allowed-hosts). |
| webSocketUrl | `string` | `` `ws://${currentHostname}:${port}/elm-watch` `` (sort of) | How the compiled JS connects to elm-watch’s WebSocket, for when it has to go through a proxy (see [HTTPS](../https/)). Must start with `ws:` or `wss:`. |

`host`, `allowedHosts` and `webSocketUrl` can also be set with [environment variables](../environment-variables/), which take precedence.

## targets

The keys are the names of the targets. They can be anything – they are displayed in the terminal, and you can use them to [only compile some targets](../cli/#target-names).

| Field | Type | Description |
| --- | --- | --- |
| type | `"application"` or `"package"` | Application targets compile Elm files with `main` to JS. [Package targets](#package-targets) type check an Elm package. |
| elmJson | `string` | The `elm.json` to use, relative to `elm-watch.json`. Usually `"elm.json"`. elm-watch runs `elm` in its directory. Its `"type"` must match the target’s `"type"`. |
| compiler | `"elm"` or `"lamdera"` | Optional. Default: `"elm"`. See [Lamdera compiler](#lamdera-compiler). |
| inputs | `Array<string>` | Applications only. `.elm` files with `main`, relative to `elm-watch.json`. Usually just one, but just like `elm make` you can pass several. Must not be empty. |
| output | `string` | Applications only. A `.js` file, relative to `elm-watch.json`. (`.html` is not supported – you’re in charge of your own HTML file.) |

Globs (like `"src/Pages/*.elm"`) are not supported. Use the [JavaScript API](../javascript-api/#generating-targets) to compute your targets instead.

## Package targets

A target with `"type": "package"` type checks an Elm package, like running `elm make` without arguments: The modules in `"exposed-modules"`, and everything they import, are type checked. Package targets have no inputs and no output, so they don’t show up in the browser – only in the terminal. An `elm.json` used by a package target can’t be used by any other target.

To try out your package in the browser while developing it, make an example application with its own `elm.json`, with `"source-directories": ["src", "../src"]`. Then both the package and the example are recompiled when you change the package:

<!-- prettier-ignore -->
```json
{
    "targets": {
        "My package": {
            "type": "package",
            "elmJson": "elm.json"
        },
        "Example": {
            "type": "application",
            "elmJson": "example/elm.json",
            "inputs": [
                "example/src/Main.elm"
            ],
            "output": "example/build/main.js"
        }
    }
}
```

## Lamdera compiler

The [Lamdera] compiler can compile regular Elm apps too – you don’t need to use Lamdera’s backend or packages. It comes with improvements to elm/core, elm/browser and elm/virtual-dom, such as built-in [hot reloading](../hot-reloading/#the-lamdera-compiler). Install it with `npm install --save-dev lamdera`, and set `"compiler": "lamdera"`:

<!-- prettier-ignore -->
```json
{
    "targets": {
        "Main": {
            "type": "application",
            "elmJson": "elm.json",
            "compiler": "lamdera",
            "inputs": [
                "src/Main.elm"
            ],
            "output": "build/main.js"
        }
    }
}
```

elm-watch then runs `lamdera make` instead of `elm make`. Your `elm.json` stays the same. Targets using the same `elm.json` can use different compilers, so you can try out the Lamdera compiler one target at a time. See the [lamdera-compiler example].

(Real Lamdera apps, with `Lamdera.frontend` and `Lamdera.backend`, need `lamdera live` and don’t work with elm-watch.)

[lamdera]: https://lamdera.com/
[lamdera-compiler example]: https://github.com/lydell/elm-watch/tree/main/examples/lamdera-compiler#readme
[port-blocking]: https://fetch.spec.whatwg.org/#port-blocking
