---
title: Dev server
parent: Reference
nav_order: 7
---

<!-- prettier-ignore-start -->

# Dev server
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

elm-watch needs to run an HTTP server for its WebSockets (they start as HTTP requests, which are then “upgraded” to WebSockets). elm-watch also lets you use that HTTP server to serve your files during development. Enable it with `"serve"` in [elm-watch.json](../elm-watch.json/) (or the `serve` option of the [JavaScript API](../javascript-api/)):

```json
"serve": "public"
```

The dev server is optional. If you serve your files some other way, hot reloading works just as well – the compiled JS connects to elm-watch via WebSocket no matter where the page comes from.

It’s not for production use. Deploy your files with any static file server.

## What it does

- Serves the files in the directory.
- Serves the closest [index.html](#indexhtml) if the URL doesn’t point to a file – for `Browser.application`.
- Waits for Elm outputs to be compiled – see [Serving Elm outputs](#serving-elm-outputs).
- Hot reloads `.css` files in the browser when they change.
- Lets you [react to other changed files](#reacting-to-changed-files).
- Serves the correct MIME type for common file types (such as images), and supports range requests for `<video>`.
- Follows symlinks, even if they point outside the directory.

It does _not:_

- List directory contents. Directories are served via the closest `index.html`, or a 404 page if there is none.
- Serve anything outside the directory (403 Forbidden). (Unless you symlink outside it.)
- Accept other methods than GET and HEAD (405 Method Not Allowed).

Anything more, such as proxying API requests or enabling HTTPS, you can do with a [custom server](../javascript-api/#custom-server).

## Serving Elm outputs

If a request is for the output JS file of a target, elm-watch makes sure to respond with the latest compiled code:

- If the output is up to date, it is served right away.
- Otherwise, elm-watch compiles the target and responds once done. This means that the first page load after starting elm-watch can take a while, but you won’t see a flash of old content or an extra page reload.
- If there are compilation errors, elm-watch responds with a small placeholder script that shows the errors in the browser.

This only applies to outputs inside the served directory, requested via elm-watch’s server.

## index.html

When no file can be found for a URL, elm-watch serves the closest `index.html` file. That makes reloading the page work in a `Browser.application`, and lets you have several apps in different directories.

Imagine this directory structure, with `"serve": "public"`:

```
public/
├── index.html
├── main.js
└── admin/
   ├── admin.js
   └── index.html
```

This is how elm-watch responds to a few different URLs:

| URL | File | Comment |
| --- | --- | --- |
| `/` | `public/index.html` | Directory, use `index.html` |
| `/blog/2023/elm-tips` | `public/index.html` | No such file, use closest `index.html` |
| `/admin` | `public/admin/index.html` | Directory, use `index.html` |
| `/admin/blog/2023/elm-tips` | `public/admin/index.html` | No such file, use closest `index.html` |
| `/main.js` | `public/main.js` | File exists, serve it |
| `/admin/admin.js` | `public/admin/admin.js` | File exists, serve it |
| `/mani.js` (typo) | `public/index.html` | (!) No such file, serve closest `index.html` |

Only files called exactly `index.html` count as the “closest `index.html`”.

As you can see with the typo, this means that you never get 404s. Instead, you get HTML. To help you notice, elm-watch adds these response headers (and an HTML comment at the top of the served HTML with the same information):

- `elm-watch-404: /Users/you/project/public/mani.js` – the file that couldn’t be found.
- `elm-watch-index-html: /Users/you/project/public/index.html` – the file that was served instead.
- `elm-watch-learn-more: https://lydell.github.io/elm-watch/v2/link#index-html` – a link to this section.

Compare the path in `elm-watch-404` with the path of the file you meant, to spot the difference.

Beware of relative URLs: `<script src="main.js">` works on `/`, but if your `Browser.application` changes the URL to `/blog/posts` and you reload the page, it resolves to `/blog/main.js`. Start your URLs with a `/` – like `<script src="/main.js">` – to make them work on any page.

## Reacting to changed files

When `.css` files in the served directory change, elm-watch hot reloads them. When other files change, elm-watch dispatches a DOM event that you can listen to:

```js
window.addEventListener("elm-watch:changed-file-url-paths", (event) => {
  // A `Set` of URL paths, like "/your/file.js". They always start with a slash.
  console.log("Just changed file URL paths:", event.detail);
});
```

For example, to reload the page when a JS file, HTML file or image changes:

```js
window.addEventListener("elm-watch:changed-file-url-paths", () => {
  window.location.reload();
});
```

If you have several apps, look at `event.detail` to only reload when something related to the current app changed.

elm-watch doesn’t reload the page by default, since it’s difficult to know which files affect which pages.

## Security

### Network exposure

By default, elm-watch’s server only listens on `127.0.0.1`, which means that it is only available on your computer. Set `host` (or the `ELM_WATCH_HOST` [environment variable](../environment-variables/)) to `0.0.0.0` to expose the server on the local network, to [test on other devices](../network/).

Be careful when exposing elm-watch on public Wi-Fi: Anyone on the same network could then access the server, and read the source code of your project if you use `"serve": "."`. They could also connect to elm-watch’s WebSocket, for example to trigger your [ELM_WATCH_OPEN_EDITOR](../editor/#elm_watch_open_editor) command.

(This is why most examples use `"serve": "public"` – to only expose a single folder. `"serve": "."` is convenient, but `"serve": "some-folder"` exposes less on the network if you use that feature.)

### Allowed hosts

elm-watch’s server only accepts requests for certain hosts. This protects against two kinds of attacks from web sites you visit:

- [DNS rebinding]: A malicious web site can make its own domain point to `127.0.0.1`, and then read files from elm-watch’s server as if they were its own. elm-watch rejects such requests by checking the `Host` header.
- Connecting to elm-watch’s WebSocket: Another web site can load your compiled Elm JS via a `<script>` tag, and use it to connect to elm-watch’s WebSocket. elm-watch rejects such connections by checking the `Origin` header (in addition to the `Host` header). Connections without an `Origin` header are allowed, since they don’t come from a browser. The port is ignored, so a page served by another server on `localhost` can still connect.

These hosts are always allowed:

- `localhost` and `*.localhost`.
- `*.local` (for example `my-macbook.local`, for testing on your phone).
- IP addresses that can’t be on the public internet: loopback (`127.0.0.1`, `::1`), private networks (`10.x.x.x`, `172.16.x.x`–`172.31.x.x`, `192.168.x.x`, `fc00::/7`) and link-local (`169.254.x.x`, `fe80::/10`).
- The hosts of the links elm-watch prints: The `host` it listens on, or your computer’s network IP addresses when listening on `0.0.0.0`.
- The host of `webSocketUrl`, if set.

To allow more hosts, add them to `"allowedHosts"` in [elm-watch.json](../elm-watch.json/):

```json
"allowedHosts": ["dev.example.com"]
```

An alternative is to add the host to the `ELM_WATCH_ALLOWED_HOSTS` environment variable (comma separated). It is _combined_ with `"allowedHosts"`.

Only exact host names are supported – no wildcards like `*.example.com`. A wildcard on a shared domain (like a tunnel service’s) would let anyone with a subdomain there connect to your elm-watch WebSocket.

If a request is rejected, elm-watch tells you which host to add: Rejected HTTP requests get an error page, and rejected WebSocket connections are logged in the terminal.

Pages opened via `file://` can’t connect to elm-watch’s WebSocket. Browsers send `Origin: null` for them, but also for sandboxed iframes, which any web site can create. elm-watch can’t tell them apart, so it rejects them all. Open your page via `http://` instead.

[dns rebinding]: https://en.wikipedia.org/wiki/DNS_rebinding
