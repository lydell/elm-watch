---
title: JavaScript API
parent: Reference
nav_order: 3
---

<!-- prettier-ignore-start -->

# JavaScript API
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

Instead of `elm-watch.json` and the `elm-watch` command, you can write a small JavaScript file that imports elm-watch and passes all configuration as options. The file is typically called `elm-watch.mjs` or `elm-watch.mts`, but you can name it whatever you want. You run it like any other Node.js script: `node elm-watch.mjs` (with any Node.js flags you want).

Since it’s just code, you can compute your targets however you want, [postprocess](../postprocess/) Elm’s output, and customize elm-watch’s server. And there are TypeScript types to help you get it right.

For simple projects, [elm-watch.json](../elm-watch.json/) is all you need.

## Example

```js
// elm-watch.mjs
import { elmWatch } from "elm-watch";

process.exitCode = await elmWatch({
  root: import.meta.dirname,
  runMode: "hot",
  targets: [
    {
      type: "application",
      name: "Main",
      elmJson: "elm.json",
      inputs: ["src/Main.elm"],
      output: "public/build/main.js",
    },
  ],
});
```

Run it with:

```
node --watch elm-watch.mjs
```

That’s the same as running `elm-watch hot` with this `elm-watch.json`:

```json
{
  "targets": {
    "Main": {
      "type": "application",
      "elmJson": "elm.json",
      "inputs": ["src/Main.elm"],
      "output": "public/build/main.js"
    }
  }
}
```

When using the JavaScript API, elm-watch does not read `elm-watch.json` at all.

## Getting started

Run `elm-watch init --javascript` to create an `elm-watch.mjs` file (or convert your `elm-watch.json` to one). It works just like the `elm-watch` command – `hot` and `make`, `--debug` and `--optimize`, and target name filtering:

```
node --watch elm-watch.mjs hot
node elm-watch.mjs make --optimize
node elm-watch.mjs make --optimize Admin
```

Then change it however you like! Your script decides which command line arguments it takes. Remember to update your `package.json` scripts and CI to run it.

Run `elm-watch init --typescript` to create `elm-watch.mts` instead. Node.js runs TypeScript files directly by stripping the types, but doesn’t type check them – use your editor or `tsc` for that. `elm-watch.mjs` is type checked too, if your editor type checks JavaScript files, thanks to the `// @ts-check` comment at the top.

The `.mjs` and `.mts` file extensions make Node.js treat the files as ES modules. If your `package.json` has `"type": "module"`, you can rename them to `.js` or `.ts`.

## node --watch

`elm-watch hot` restarts itself when `elm-watch.json` changes. With the JavaScript API, let Node.js do that instead: [node --watch] restarts your script when it or any file it imports changes.

When restarting, elm-watch lets running `elm` compilations finish first (to avoid corrupting `elm-stuff/`), and the browser reconnects automatically.

## Options

Type definition: `import type { Options } from "elm-watch"`.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| root | `string` | _Required_ | Absolute path. Relative paths in the other options are resolved from here, and elm-watch keeps its state in `elm-stuff/elm-watch/` inside it. Usually `import.meta.dirname`. |
| runMode | <code>"hot" &#124; "make"</code> | _Required_ | Like `elm-watch hot` and `elm-watch make`. |
| compilationMode | <code>"standard" &#124; "debug" &#124; "optimize"</code> | `"standard"` | In `"make"` mode: The compilation mode for all targets. In `"hot"` mode: The compilation mode for targets you haven’t switched to another mode in the [browser UI](../ui/#the-browser-ui). |
| targets | `Array<Target>` | _Required_ | What to compile. At least one target is required. See [Targets](#targets). |
| serve | `string` | unset | A directory of static files for the [dev server](../server/) to serve, relative to `root`. |
| port | `number` | Same as last time, or an arbitrary available port. | Like `"port"` in [elm-watch.json](../elm-watch.json/#fields). Handy for setting the port only for some runs, like `port: process.env.TUNNEL === "1" ? 443 : undefined` – later runs without `port` don’t reuse it. |
| host | `string` | `"127.0.0.1"` | The host for the server to listen on. Use `"0.0.0.0"` to expose it on the local network. See [Network exposure](../server/#network-exposure). |
| allowedHosts | `Array<string>` | `[]` | Extra host names that elm-watch’s server accepts requests for. See [Allowed hosts](../server/#allowed-hosts). |
| webSocketUrl | `string` | unset | Like `"webSocketUrl"` in [elm-watch.json](../elm-watch.json/#fields). |
| createServer | `function` | `http.createServer` | See [Custom server](#custom-server). |
| serverLinks | `function` | `({ local, network }) => [local, ...network]` | The links printed on the 🌐 line in the terminal. See [Server links](#server-links). |
| errors | `ErrorReporter` | unset | Errors from other tools, shown like Elm’s errors. See [Showing errors from other tools](#showing-errors-from-other-tools). |
| signal | `AbortSignal` | unset | Abort to make elm-watch exit (in `"hot"` mode). See [Stopping elm-watch](#stopping-elm-watch). |
| env | <code>Record&lt;string, string &#124; undefined></code> | `process.env` | [Environment variables](../environment-variables/). They take precedence over `host` and `webSocketUrl`, and add to `allowedHosts`. |
| stdin, stdout, stderr | streams | `process.stdin` etc. | Where elm-watch reads keyboard input and writes output. |

`elmWatch()` returns a promise of an exit code: 0 for success and 1 for errors. Use it with `process.exitCode = await elmWatch(...)`.

The options are validated, so you get an error message if something is wrong – also in plain JavaScript.

## Targets

Type definitions: `Target`, `ApplicationTarget` and `PackageTarget`. See also [targets in elm-watch.json](../elm-watch.json/#targets).

| Field | Type | Description |
| --- | --- | --- |
| type | <code>"application" &#124; "package"</code> | Application targets compile Elm files with `main` to JS. [Package targets](../elm-watch.json/#package-targets) type check a package. |
| name | `string` | Displayed in the terminal. Must be unique. |
| elmJson | `string` | The `elm.json` to use, relative to `root`. Its `"type"` must match the target’s `type`. |
| compiler | <code>"elm" &#124; "lamdera"</code> | Optional. Default: `"elm"`. See [Lamdera compiler](../elm-watch.json/#lamdera-compiler). |
| inputs | `Array<string>` | Applications only. `.elm` files, relative to `root`. Must not be empty. |
| output | `string` | Applications only. A `.js` file, relative to `root`. |
| postprocess | `function` | Applications only. Optional. See [Postprocess](../postprocess/). |

## Generating targets

Since `targets` is just an array, you can compute it. For example, one target per `src/Pages/*.elm` file, using [fs.globSync]:

```js
import * as fs from "node:fs";
import * as path from "node:path";
import { elmWatch } from "elm-watch";

const targets = fs
  .globSync("src/Pages/*.elm", { cwd: import.meta.dirname })
  .map((file) => {
    const name = path.basename(file, ".elm");
    return {
      type: "application",
      name,
      elmJson: "elm.json",
      inputs: [file],
      output: `build/${name}.js`,
    };
  });

process.exitCode = await elmWatch({
  root: import.meta.dirname,
  runMode: process.argv[2] === "make" ? "make" : "hot",
  targets,
});
```

Or one target with many inputs: `inputs: fs.globSync("src/Widgets/*.elm", { cwd: import.meta.dirname })`.

The glob runs once, when your script starts. If you add or remove matching files, restart your script. The [asset paths example](https://github.com/lydell/elm-watch/tree/main/examples/asset-paths#readme) uses `node --watch-path` to restart automatically when files in a directory change.

## Define things above elmWatch()

`await elmWatch(...)` doesn’t finish until elm-watch exits, so the rest of your file hasn’t run yet. That matters for functions you pass to elm-watch, such as postprocess functions: If they use a `const` or `let` variable that is defined _below_ the `elmWatch` call, you get `ReferenceError: Cannot access 'x' before initialization`. So define everything above the `elmWatch` call.

Code _after_ `await elmWatch(...)` is useful for things to do once elm-watch is done, such as finishing a [production build](../production/) after `make`.

(The above is just a tip about how “top-level await” works in general.)

## Showing errors from other tools

elm-watch owns the terminal: It clears the screen and moves the cursor around to update its output. So if you run other tools in the same script – like esbuild, or some code generation – they can’t print their errors to the terminal without messing things up. Instead, pass the errors to elm-watch, which shows them just like Elm’s errors, in the terminal and in the browser:

```js
import { createErrorReporter, elmWatch } from "elm-watch";

const errors = createErrorReporter();

// Whenever your tool has run:
errors.set("codegen", [
  {
    message: "Missing key: goodbye",
    // Optional. Lets you open the error in your editor.
    location: { file: "translations.json", line: 3, column: 5 },
  },
]);

// When the errors are fixed:
errors.set("codegen", []);

process.exitCode = await elmWatch({
  // ...
  errors,
});
```

- `errors.set(source, errors)` replaces all errors of `source`. An empty array clears them. You can call it both before and while elm-watch runs.
- `source` is used as the title of the errors (such as `── CODEGEN ───`), and is listed together with the targets. It must be a non-empty, single line string, and can’t be the same as a target name. `errors.set` throws a `TypeError` for invalid arguments.
- `message` is shown as-is. It can contain colors (ANSI escape codes), which are shown in the browser too. Other escape codes, like moving the cursor, are removed.
- `location` is optional. `file` is relative to `root` (or absolute), and `line` and `column` (both optional) start at 1. With a location, you can [open the error in your editor](../editor/). Extra fields are allowed, so you can pass messages from other tools (such as esbuild’s) as-is.
- In `"make"` mode, any errors when elm-watch is done make the exit code 1.

See the [esbuild in-process example](https://github.com/lydell/elm-watch/tree/main/examples/esbuild-in-process#readme) and the [code generation example](https://github.com/lydell/elm-watch/tree/main/examples/code-generation#readme).

## Custom server

The `createServer` option lets you wrap elm-watch’s HTTP server. Here’s what the default looks like:

```js
import * as http from "node:http";

process.exitCode = await elmWatch({
  // ...
  createServer: ({ onRequest, onUpgrade }) =>
    http.createServer(onRequest).on("upgrade", onUpgrade),
});
```

- `onRequest` handles regular HTTP requests: It serves the [dev server](../server/)’s files (or a page telling you how to enable it). Wrap it to handle some requests yourself.
- `onUpgrade` handles WebSocket connections. elm-watch’s WebSockets never connect if you forget `.on("upgrade", onUpgrade)`. elm-watch’s WebSocket URLs always start with `/elm-watch` (what comes after can change). If your project has its own WebSockets, pass the URLs starting with `/elm-watch` to `onUpgrade`, and handle the rest yourself – see the [Vite in-process example](https://github.com/lydell/elm-watch/tree/main/examples/vite-in-process#readme).
- `isAllowedHost(request)` (shown in the example below) tells if a request is for one of the [allowed hosts](../server/#allowed-hosts). `onRequest` and `onUpgrade` check that for you, but if you handle some requests yourself, use it to protect them against [DNS rebinding] too.
- You don’t need to add `.on("error", ...)` – elm-watch does that for you.

For example, to proxy URLs starting with `/api/` to your backend:

```js
import * as http from "node:http";

process.exitCode = await elmWatch({
  // ...
  createServer: ({ onRequest, onUpgrade, isAllowedHost }) =>
    http
      .createServer((request, response) => {
        if (request.url.startsWith("/api/") && isAllowedHost(request)) {
          proxy(request, response, 9000);
        } else {
          // Let elm-watch’s server do its thing for all other URLs.
          onRequest(request, response);
        }
      })
      .on("upgrade", onUpgrade),
});
```

The [application-proxy example](https://github.com/lydell/elm-watch/tree/main/examples/application-proxy#readme) has the `proxy` function – about 25 lines, without any dependencies. Packages like [http-proxy] help if you have a lot to proxy, including remote servers and WebSockets. You can also set up [HTTPS](../https/) this way.

You can’t really log anything in your custom server code, since you’d compete with elm-watch’s terminal output. If your server is complicated enough to need logging, make a separate proxy server in front of elm-watch instead.

## Server links

In `"hot"` mode, elm-watch prints a link to its server on the 🌐 line in the terminal (and links for the local network, with `host: "0.0.0.0"`). When the page isn’t served by elm-watch, those links can be confusing. Use the `serverLinks` option to print other links (or none at all):

```js
process.exitCode = await elmWatch({
  // ...

  // Example 1: Vite (or a backend) serves the page, elm-watch is only used for its WebSocket.
  // Hide the line.
  serverLinks: () => [],

  // Example 2: Point to the server people should actually open.
  serverLinks: ({ local, network }) =>
    [local, ...network].map((url) => {
      url.port = "5173";
      return url;
    }),

  // Example 3: Several apps on different subdomains.
  serverLinks: ({ local }) => {
    const admin = new URL(local);
    admin.hostname = "admin.localhost";
    return [local, admin];
  },
});
```

- `local` is a [URL] for elm-watch’s server, like `http://localhost:63454`.
- `network` contains one URL per IPv4 network address of your computer, like `http://192.168.1.12:63454`, when `host` is `"0.0.0.0"`. Otherwise it is empty.
- Return an array of URLs (either strings or `URL`s). They must start with `http:` or `https:`. An empty array hides the 🌐 line.
- You get new URL instances on every call, so it is safe to mutate them. If you need the same URL more than once, copy it with `new URL(url)`.
- The function is called whenever the 🌐 line is printed (which can be often), so keep it fast. If it throws or returns something invalid, the 🌐 line shows the error instead.
- This only changes what is printed – not which hosts elm-watch’s server accepts requests for.

## Stopping elm-watch

In `"hot"` mode, elm-watch runs until you press <kbd>ctrl+c</kbd>, or until it receives SIGTERM (which `node --watch` sends when restarting). To stop it from code, pass an [AbortSignal] as the `signal` option. Just like for SIGTERM, elm-watch lets running `elm` processes finish before exiting, and the promise returned by `elmWatch()` then resolves to 0.

For example, this makes elm-watch exit when stdin ends – useful when running elm-watch in [Phoenix]:

```js
const controller = new AbortController();
process.stdin.on("end", () => {
  controller.abort();
});
process.stdin.resume();

process.exitCode = await elmWatch({
  // ...
  signal: controller.signal,
});
```

[abortsignal]: https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal
[dns rebinding]: https://en.wikipedia.org/wiki/DNS_rebinding
[fs.globsync]: https://nodejs.org/api/fs.html#fsglobsyncpattern-options
[http-proxy]: https://github.com/http-party/node-http-proxy
[node --watch]: https://nodejs.org/api/cli.html#--watch
[phoenix]: https://www.phoenixframework.org/
[url]: https://developer.mozilla.org/en-US/docs/Web/API/URL
