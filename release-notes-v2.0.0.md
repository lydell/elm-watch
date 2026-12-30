> [!IMPORTANT]  
> This release contains security fixes. All elm-watch users are encouraged to update.

> [!NOTE]
> elm-watch is now coded using AI. I finished my carefully chiseled marble sculpture with a jackhammer and a 3D printer. Not as impressive, but if you squint it’s a pretty cool sculpture. elm-watch is a _tool,_ though, not art.
>
> If you really dislike AI, feel free to stay on the previous versions. Beware that they have security flaws (which does add to the authentic ”built by a human” feeling, though).

elm-watch 2 is finally here! It’s been in beta since Elm Camp 2023. Version 2 tweaks the UI, provides a simple dev server, and adds a JavaScript API. Oh, and it removes almost all npm dependencies. The breaking changes are that a few magic things in the config are now explicit (run `elm-watch init` again to migrate), and a few details around HTTPS (only affects those who use that).

TODO: Screenshots here.

👉 Upgrading? Read [Migrating from elm-watch 1](https://lydell.github.io/elm-watch/v2/migrating/).

The documentation has been rewritten too: [lydell.github.io/elm-watch](https://lydell.github.io/elm-watch/). The elm-watch 1 docs are still available [on GitHub](https://github.com/lydell/elm-watch/blob/v1-docs/docs/index.md).

## Security

elm-watch runs a server on your computer. Web sites you visit in your browser can make requests to it. elm-watch [1.2.1](https://github.com/lydell/elm-watch/releases/tag/v1.2.1) tried to stop them from connecting to elm-watch’s WebSocket, by requiring a secret token. [1.2.5](https://github.com/lydell/elm-watch/releases/tag/v1.2.5) fixed that the token check didn’t actually stop the connection. It turns out it still wasn’t enough: The token is in your compiled Elm JS, so that the browser can connect. A malicious web site can load that JS with a `<script>` tag, read the token, and connect anyway. Once connected, it can read your compiled code and compilation errors (with source code excerpts), change the compilation mode, and open files in your editor.

There were two more holes:

- [DNS rebinding](https://en.wikipedia.org/wiki/DNS_rebinding): A malicious web site can make its own domain point to `127.0.0.1`, and then read any file from elm-watch’s server as if they were its own – including the compiled JS with the token, and your source code if you use `"serve": "."`.
- elm-watch’s server listened on `0.0.0.0`, so anyone on the same network – like a public Wi-Fi – could do all of the above without even needing you to visit a web site.

elm-watch 2 fixes this by:

- Checking the `Host` header of every request, which stops DNS rebinding.
- Checking the `Origin` header of WebSocket connections. Only `localhost`, `*.local`, IP addresses that can’t be on the public internet, and hosts you add to `"allowedHosts"` can connect. Since sandboxed iframes send `Origin: null`, that is rejected too, which is why pages opened via `file://` can no longer connect.
- Only listening on `127.0.0.1` by default. Set `ELM_WATCH_HOST=0.0.0.0` when you want to test on your phone.

See [Dev server security](https://lydell.github.io/elm-watch/v2/server/#security) for details.

If you stay on elm-watch 1, set `ELM_WATCH_HOST=127.0.0.1`.

## Highlights

### Dev server

Add `"serve": "public"` to `elm-watch.json` and elm-watch serves that folder. It serves the closest `index.html` for URLs that don’t match a file, so `Browser.application` works out of the box. When CSS files change, they are hot reloaded. See [Dev server](https://lydell.github.io/elm-watch/v2/server/).

### One error at a time

Both in the terminal and in the browser, elm-watch now shows one error at a time, with keyboard shortcuts for going to the next error, next file, showing all errors and opening the error in your editor. Long code excerpts are collapsed (press <kbd>space</kbd> to expand), and the error location is shown on the title line. Logs (in CI, for example) still contain all errors. See [One error at a time](https://lydell.github.io/elm-watch/v2/ui/#one-error-at-a-time).

### Open errors in your editor

The first time you open an error location, elm-watch asks which editor you use: VS Code, Cursor, Zed, IntelliJ IDEA or WebStorm. No environment variable needed. For other editors, `ELM_WATCH_OPEN_EDITOR` now also accepts a URL, and the new `elm-watch editor` command helps you set it up. See [Opening errors in your editor](https://lydell.github.io/elm-watch/v2/editor/).

### Redesigned browser UI

elm-watch’s browser UI is now a single emoji in a corner. Click it to open a panel with the status of each target and the compilation mode switcher. Drag it to move it. The panel and the error overlay use your terminal’s colors when possible. There’s also a button to hide the UI until the next reload or error. See [The browser UI](https://lydell.github.io/elm-watch/v2/ui/#the-browser-ui).

### Package targets

Targets now say which `elm.json` they use, with `"type"` and `"elmJson"`. This makes it possible to type check Elm packages with `"type": "package"`. Develop a package and an example app side by side, and both are recompiled when you change the package. See [Package targets](https://lydell.github.io/elm-watch/v2/elm-watch.json/#package-targets).

elm-watch used to automatically find your `elm.json`, but it was quite complicated and it ultimately had to make guesses in complicated setups. Now it’s explicit instead. Explicit feels more like the Elm spirit anyway.

### Lamdera compiler

Set `"compiler": "lamdera"` on a target to compile it with the [Lamdera](https://lamdera.com/) compiler. elm-watch then uses Lamdera’s built-in hot reloading. See [Lamdera compiler](https://lydell.github.io/elm-watch/v2/elm-watch.json/#lamdera-compiler).

### Fewer dependencies

elm-watch 1.2.9 installed 23 packages (including dependencies of dependencies). elm-watch 2 has just 2 dependencies, with no dependencies of their own:

- [ws](https://github.com/websockets/ws), for the WebSocket server.
- [tiny-decoders](https://github.com/lydell/tiny-decoders), for validating JSON and options (it’s my own package).

[chokidar](https://github.com/paulmillr/chokidar) is replaced by Node.js’ built-in `fs.watch`, and [cross-spawn](https://github.com/moxystudio/node-cross-spawn) by a little bit of code in elm-watch. The install size went from 1.2 MB to 0.7 MB – even though elm-watch itself grew from 0.4 MB to 0.5 MB. The key insight here is that both of those packages have unneeded complexity since they support every file watching and process spawning use case in general, while elm-watch only needs to support those things for Elm projects and the `elm` binary.

Fewer dependencies means fewer packages that could be taken over by an attacker in a supply chain attack, and fewer people you need to trust.

### JavaScript API

`elm-watch.json` is still the easiest way to get started. When you outgrow it, switch to the [JavaScript API](https://lydell.github.io/elm-watch/v2/javascript-api/). Instead of `elm-watch.json` and the `elm-watch` command, you then write a small JavaScript file that imports elm-watch and passes all configuration as options. The file is typically called `elm-watch.mjs` or `elm-watch.mts`, but you can name it whatever you want. You run it like any other Node.js script: `node elm-watch.mjs` (with any Node.js flags you want). `elm-watch init --javascript` (or `--typescript`) converts your `elm-watch.json` to such a script.

```js
import { elmWatch } from "elm-watch";

process.exitCode = await elmWatch({
  root: import.meta.dirname,
  runMode: process.argv[2] === "make" ? "make" : "hot",
  targets: [
    {
      type: "application",
      name: "Main",
      elmJson: "elm.json",
      inputs: ["src/Main.elm"],
      output: "build/main.js",
    },
  ],
});
```

With the JavaScript API you can:

- Compute your targets, for example one per file in a folder.
- [Postprocess](https://lydell.github.io/elm-watch/v2/postprocess/) Elm’s output with a plain function per target. This replaces `"postprocess"` in `elm-watch.json`.
- Customize the server, for example to proxy API requests to your backend, or to use HTTPS.
- Show errors from other tools, like esbuild or code generation, in elm-watch’s terminal and browser UI, with `createErrorReporter`.
- Run elm-watch in the same process as Vite or esbuild.

There are [examples](https://github.com/lydell/elm-watch/tree/main/examples#readme) for many setups, like Vite, esbuild, production builds, multiple apps, HTTPS and code generation.

## Breaking changes

See [Migrating from elm-watch 1](https://lydell.github.io/elm-watch/v2/migrating/) for how to deal with each of these.

- Node.js 22 or later is required.
- Targets need `"type"` and `"elmJson"`. Run `elm-watch init` to add them.
- `"postprocess"` in `elm-watch.json` is no longer supported. Use the JavaScript API instead – run `elm-watch init --javascript` to convert. Postprocess commands and the special `elm-watch-node` are gone.
- elm-watch’s server only listens on `127.0.0.1` by default. Set `ELM_WATCH_HOST=0.0.0.0` to test on your phone, or to run elm-watch in Docker.
- elm-watch’s server checks the `Host` and `Origin` headers. Custom domains need to be added to `"allowedHosts"` (or `ELM_WATCH_ALLOWED_HOSTS`). Pages opened via `file://` can no longer connect.
- The built-in HTTPS server (with a self-signed certificate) is removed. See [HTTPS](https://lydell.github.io/elm-watch/v2/https/) for how to set up HTTPS yourself.
- `ELM_WATCH_EXIT_ON_STDIN_END` is removed. Use the `signal` option of the JavaScript API instead.
- `--optimize` mode always reloads the page instead of hot reloading.
- The workaround for Elm 0.19.2’s off-by-one error columns is removed. Elm 0.19.3 fixes the bug. If it has deal-breaking bugs, go back to the trusty old 0.19.1.
- The browser UI’s element ID is now `elm-watch2`, if you hide it with CSS.
- For users of the 2.0.0 betas: The JavaScript API is new, and the npm package is ESM only. See [Coming from a 2.0.0 beta](https://lydell.github.io/elm-watch/v2/migrating/#coming-from-a-200-beta).

## Other changes

### New

- `elm-watch init` creates a target for every Elm file with `main` in your source directories (or a package target in a package), and upgrades an `elm-watch.json` from elm-watch 1.
- `elm-watch hot --debug` and `elm-watch hot --optimize` set the compilation mode for targets you haven’t switched in the browser.
- `"host"`, `"allowedHosts"` and `"webSocketUrl"` in `elm-watch.json`, and the `ELM_WATCH_HOST`, `ELM_WATCH_ALLOWED_HOSTS` and `ELM_WATCH_WEBSOCKET_URL` environment variables. `webSocketUrl` lets the compiled JS connect through a proxy or tunnel. See [Testing on other devices](https://lydell.github.io/elm-watch/v2/network/).
- In GitHub Actions, `elm-watch make` reports errors as annotations, so they show up on the code in pull requests. See [GitHub Actions](https://lydell.github.io/elm-watch/v2/cli/#github-actions).
- `ELM_WATCH_OPEN_EDITOR` commands get `line0` and `column0` (0-based) too.
- When files in the served folder change, elm-watch dispatches a DOM event you can listen to, for example to reload images.

### Improved

- File watching uses Node.js’ built-in `fs.watch` instead of [chokidar](https://github.com/paulmillr/chokidar), and only watches your _source directories recursively. Some users reported hitting the limit of watched files on Linux due to elm-watch unnecessarily watching a big cache folder they had in the root of their project. That should no longer happen.
- Hot reloads of large apps are faster, since compiled code is sent to the browser as _binary_ WebSocket messages.
- elm-watch kills running `elm` processes when exiting, and lets them finish first on SIGTERM (which `node --watch` sends when restarting), to avoid leaving `elm-stuff/` in a bad state.
- elm-watch looks for `elm` (and `lamdera`) in `node_modules/.bin` – next to `elm-watch.json` (or your `root`) and in all parent folders – before `PATH`, like `npx` does. So a locally installed Elm is used even when running the JavaScript API with `node elm-watch.mjs`, and wins over a globally installed one.
- elm-watch cleans up `elm-stuff/` after interrupted `elm` runs, working around Elm sometimes hanging or reporting success with type errors after being interrupted.
- The browser reconnects more reliably and quicker, including avoiding Firefox’s growing delays between WebSocket reconnects. Errors stay visible while reconnecting.
- The terminal screen is simpler: one line with the server link, and one line explaining what elm-watch last did. Logs (non-TTY output) only print events that explain what elm-watch did.
- The browser UI is more accessible. Error titles are headings, screen readers are told which error is shown and when errors are fixed, and the selected compilation mode is visible in forced colors mode.
- The browser UI stays intact on right-to-left pages, pages with `::backdrop` styles, and when translating the page using for example Google Translate.

### Fixed

- Subscriptions added in a hot reload (like the first `Browser.Events` or `Time.every`) now work for all instances of an app on the page, not just the first one.
- When a hot reload added the first `Browser.Events` or `Time.every` subscription, it no longer crashes or stops ticking after the next hot reload.
- Changing a port from outgoing to incoming (or the other way around), or changing its type, now reloads the page. Previously, that crashed with a misleading message, or silently kept the old port.
- elm-watch no longer gets stuck without compiling anything on platforms where Node.js reports zero CPUs.
- Lots of Windows fixes: file watching, static file paths, case insensitive paths, killing whole process trees, terminal colors and emoji.

## History

At Elm Camp 2023, several people told me they really liked elm-watch, but that it would be convenient if elm-watch had a small static HTTP server built in, so you didn’t have to install one on the side. elm-watch already had an HTTP server, but with one single use: Connecting the web sockets. After the camp, I wrote most of the static file server. It was fun and I learned a lot. But I never quite finished it.

Some time later, I had a long walk and suddenly it all came to me: I figured out how the “one error at a time” feature I had been dreaming about for a long time should work. I wrote it down afterwards, but never got around to implementing it.

Over the years I collected a long list of potential improvements to elm-watch, such as reducing dependencies and adding the JavaScript API. But, I never managed to get started on those either.

In the fall of 2026, I let Claude check if I had actually patched up the security issues I had claimed to have fixed multiple times over the years for good. Of course I hadn’t. I let Claude fix it. Then I let it have a go at my comprehensive, but slow and flaky test suite. Claude took it from 2 minutes to just 20 seconds, and now it only rarely flakes. Having swallowed the pill I let it go to town. I was amazed at how it immediately understood my cryptic notes from that long walk a few years ago and basically one-shotted the implementation. Suddenly I had let it clear the entire backlog.

Am I proud of this release? Definitely not as proud as I had been if I had done everything myself. Still, it took a lot more prompting and thinking than “build a watcher for Elm, make no mistakes.” Substantially more if you count all my hand-written pre-existing tens of thousands lines of code, tests, scripts, examples, documentation and notes the LLM could use as context. When reading through code afterwards, it was often hard to tell if I wrote it a long time ago or if AI did.

As you can tell, I’m conflicted about this and trying to convince myself I did the right thing. Or at least not the worst thing. The above shows _some_ benefits, but it’s ignoring all environmental and societal impacts.
