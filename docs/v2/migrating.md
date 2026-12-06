---
title: Migrating from elm-watch 1
nav_order: 6
---

<!-- prettier-ignore-start -->

# Migrating from elm-watch 1
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

Most projects upgrade in a couple of minutes, since `elm-watch init` updates your `elm-watch.json` for you. This page goes through everything that might need a change. The [release notes] list everything that is new.

## Steps

1. Make sure you have Node.js 22 or later (elm-watch 1 needed 16 or later).
2. `npm install --save-dev elm-watch@latest`
3. Run `npx elm-watch init`, or `npx elm-watch init --javascript` if your `elm-watch.json` has `"postprocess"`. See [Targets](#targets) and [Postprocess](#postprocess) below for what they do. If you generated your `elm-watch.json`, update the generator, or switch to the JavaScript API instead.
4. Read through the rest of this page for things that might affect you – especially [the server](#the-server), if you test on your phone, use a custom domain or run elm-watch in Docker.

Browser tabs that were open with elm-watch 1 tell you to reload the page.

## Targets

Targets now need `"type"` and `"elmJson"`. Until you’ve added them, elm-watch shows an error telling you to run `elm-watch init`.

<!-- prettier-ignore -->
```diff
 {
     "targets": {
         "Main": {
+            "type": "application",
+            "elmJson": "elm.json",
             "inputs": [
                 "src/Main.elm"
             ],
             "output": "public/build/main.js"
         }
     }
 }
```

elm-watch 1 used the closest `elm.json` to the inputs. Now each target says which `elm.json` it uses, which makes it possible to type check Elm packages too, with the new [package targets](../elm-watch.json/#package-targets).

`elm-watch init` adds the fields, with the closest `elm.json` to the first input of each target, and keeps the rest of the file as is. It tells you if a target needs your attention:

- “(not found)” means it couldn’t find an `elm.json` for the target. Set `"elmJson"` yourself.
- “(package)” means the closest `elm.json` has `"type": "package"`. Application targets need an `elm.json` with `"type": "application"` now. If the target compiles an example for your package, give the example its own `elm.json` – see [Package targets](../elm-watch.json/#package-targets) for how. If you only want to type check the package, change the target to `"type": "package"` and remove `"inputs"` and `"output"`.

## Postprocess

`"postprocess"` in `elm-watch.json` is no longer supported – it is an error. Instead, use the [JavaScript API](../javascript-api/), where each target can have a [postprocess](../postprocess/) function. That’s both simpler and more flexible: No commands reading stdin and writing stdout, no special `elm-watch-node` and no worker threads – just a function from code to code.

Run `elm-watch init --javascript` (or `--typescript`) to switch. It creates an `elm-watch.mjs` (or `elm-watch.mts`) file next to your `elm-watch.json`, with all your targets and options. It also adds `"type"` and `"elmJson"` to the targets, as described in [Targets](#targets). Then it removes `elm-watch.json`.

Your `"postprocess"` becomes a `postprocessFor` function at the bottom of the file, which every target calls with its name:

- If you used `elm-watch-node`, it imports your postprocess file and calls it with the same arguments as elm-watch 1 did.
- If you used another command, it spawns your command and passes the code via stdin and stdout, just like elm-watch 1 did.

That works, but take the opportunity to simplify. Move your postprocess code into the new file (to keep everything together), using the new signature:

```js
// elm-watch 1 (elm-watch-node):
export default function postprocess({
  code,
  targetName,
  compilationMode,
  runMode,
  argv,
}) {}

// elm-watch 2:
function postprocess(code, { compilationMode, runMode }) {}
```

There’s no target name anymore. If all targets are postprocessed the same way, pass the same function to all of them: `postprocess: postprocess`. If they differ, pass options rather than checking target names, like `postprocess: makePostprocess({ minify: true })`. See [Postprocess](../postprocess/) for examples.

Run the new file instead of `elm-watch`, in your `package.json` scripts and CI:

| Before                      | After                                |
| --------------------------- | ------------------------------------ |
| `elm-watch hot`             | `node --watch elm-watch.mjs hot`     |
| `elm-watch make --optimize` | `node elm-watch.mjs make --optimize` |

[node --watch](../javascript-api/#node-watch) restarts elm-watch when the file (or anything it imports, such as your postprocess code) changes. elm-watch 1 restarted its postprocess workers by itself when your `elm-watch-node` file changed.

Postprocess now runs in the same thread as elm-watch, not in worker threads. If your postprocess function is slow and synchronous (like many minifiers), it blocks elm-watch while it runs. See [Performance](../postprocess/#performance).

## The server

These changes are about elm-watch’s server, which every `elm-watch hot` runs for its WebSocket. They might affect you even if you don’t use elm-watch’s new [dev server](../server/).

### Only available on your computer by default

elm-watch 1 listened on all network interfaces, so your phone could connect to it out of the box. elm-watch 2 only listens on `127.0.0.1` by default (the betas of elm-watch 2 listened on all network interfaces too). Set `ELM_WATCH_HOST=0.0.0.0` to get the old behavior – see [Testing on other devices](../network/).

The same goes for running elm-watch in Docker or a virtual machine: `127.0.0.1` inside the container isn’t reachable from outside it, even with the port forwarded. Set `ELM_WATCH_HOST=0.0.0.0` there too.

### Allowed hosts

elm-watch now checks the `Host` and `Origin` headers of requests and WebSocket connections, to protect against DNS rebinding attacks and against other web sites connecting to elm-watch. `localhost`, `*.localhost`, `*.local` and IP addresses that can’t be on the public internet are always allowed, so you probably don’t need to do anything.

If you use a custom domain, for example via `/etc/hosts`, add it to `"allowedHosts"` in `elm-watch.json` or to the `ELM_WATCH_ALLOWED_HOSTS` environment variable. elm-watch tells you which host to add when it rejects a connection. See [Allowed hosts](../server/#allowed-hosts).

Pages opened via `file://` can no longer connect to elm-watch’s WebSocket. Serve your page over `http://` instead – for example with elm-watch’s [dev server](../server/).

### No built-in HTTPS

elm-watch 1.1 and later ran an HTTPS server next to the HTTP server, with a self-signed certificate. That’s gone. On `https://` pages, the WebSocket gets stuck at 🔌 until you set up HTTPS yourself – see [HTTPS](../https/). For example, you can pass an HTTPS server to the JavaScript API, or put a proxy in front of elm-watch and set `"webSocketUrl"`.

Note: If you made your computer trust elm-watch 1’s certificate, remove it – everyone had the same one, so it isn’t secret.

## Environment variables

- `ELM_WATCH_EXIT_ON_STDIN_END` is gone. With the JavaScript API, use the `signal` option instead – see [Stopping elm-watch](../javascript-api/#stopping-elm-watch) for an example that exits when stdin ends.
- `ELM_WATCH_OPEN_EDITOR` works like before. You also get `line0` and `column0` (0-based), and it can be a URL instead of a command. If you haven’t set it, elm-watch now lets you choose your editor from a list. See [Opening errors in your editor](../editor/).
- There are three new ones: `ELM_WATCH_HOST`, `ELM_WATCH_ALLOWED_HOSTS` and `ELM_WATCH_WEBSOCKET_URL`. See [Environment variables](../environment-variables/).

## Hot reloading

- In `--optimize` mode, elm-watch now always reloads the page instead of hot reloading. That mode is for trying out what you’ll ship, not for developing. Hot reloading `--optimize` mode required lots of extra code, and a new edge case that wasn’t solvable made me ditch it completely.

## Errors

elm-watch now shows one error at a time, both in the terminal and in the browser’s error overlay, with keyboard shortcuts for moving between errors and opening them in your editor. Press <kbd>a</kbd> to show all errors at once, like before. Logs (when the output isn’t a terminal, like in CI) still contain all errors. See [One error at a time](../ui/#one-error-at-a-time).

elm-watch 1.2.8 adjusted error locations for Elm 0.19.2, which reports columns off by one. elm-watch 2 doesn’t. Elm 0.19.3 fixes the bug, so upgrade Elm if you’re on 0.19.2. If a newer Elm version has deal-breaking bugs, go back to the trusty old 0.19.1.

## The browser UI

The browser UI is redesigned: A single emoji in a corner, which opens a panel when clicked. Drag the emoji to move it. See [The browser UI](../ui/#the-browser-ui).

If you hide elm-watch’s UI with CSS, the element ID is now `elm-watch2`:

```css
#elm-watch2 {
  display: none !important;
}
```

## Coming from a 2.0.0 beta

If you used the beta versions of elm-watch 2, the rest of this page applies to you too, except [No built-in HTTPS](#no-built-in-https) – that was already the case in the betas. Also:

- The JavaScript API is new. The default export `elmWatch(args, { cwd, env, createServer, … })` is replaced by the named export `elmWatch(options)`, which takes your targets as options instead of reading `elm-watch.json`. Run `elm-watch init --javascript` to get started. See [JavaScript API](../javascript-api/).
- The npm package is now ESM only.

[release notes]: https://github.com/lydell/elm-watch/releases/tag/v2.0.0
