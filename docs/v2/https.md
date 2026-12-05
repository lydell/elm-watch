---
title: HTTPS
parent: Guides
nav_order: 7
---

# HTTPS

I recommend plain `http://` for local development. Browsers treat `http://localhost` as secure, and I can’t remember a single time `https://` during development saved me from a bug – it mostly complicates things with certificates. But some web features only work on secure pages, for example when testing on your phone via the local network. Here’s how to get `https://` if you need it.

elm-watch’s compiled JS connects to elm-watch’s WebSocket with `ws://` on `http://` pages, and with `wss://` on `https://` pages. (Browsers don’t allow `ws://` on `https://` pages.) elm-watch’s own server is plain HTTP, so on an `https://` page the WebSocket gets stuck at 🔌 until you set up one of these:

## Option 1: Give elm-watch an HTTPS server

With the [JavaScript API](../javascript-api/), pass an HTTPS server as a [custom server](../javascript-api/#custom-server). Then both your page and the WebSocket use HTTPS:

```js
// elm-watch.mjs
import * as fs from "node:fs";
import * as https from "node:https";
import * as path from "node:path";
import { elmWatch } from "elm-watch";

// Deal with certificates in whatever way you’d like:
const CERTIFICATE = {
  key: fs.readFileSync(
    path.join(import.meta.dirname, "certificate", "dev.key"),
  ),
  cert: fs.readFileSync(
    path.join(import.meta.dirname, "certificate", "dev.crt"),
  ),
};

process.exitCode = await elmWatch({
  root: import.meta.dirname,
  runMode: "hot",
  serve: "public",
  targets: [
    {
      type: "application",
      name: "Main",
      elmJson: "elm.json",
      inputs: ["src/Main.elm"],
      output: "public/build/main.js",
    },
  ],
  createServer: ({ onRequest, onUpgrade }) =>
    https.createServer(CERTIFICATE, onRequest).on("upgrade", onUpgrade),
});
```

The [HTTPS example] is a complete setup, which also creates a self-signed certificate for you (or lets you use [mkcert] for a certificate that browsers trust).

## Option 2: Proxy the WebSocket through your HTTPS server

If you already serve your page with your own HTTPS server (or a tunnel), proxy elm-watch’s WebSocket through it:

1. In your HTTPS server, forward WebSocket connections for paths starting with `/elm-watch` to elm-watch’s port.
2. Set `"webSocketUrl"` in [elm-watch.json](../elm-watch.json/) (or the `ELM_WATCH_WEBSOCKET_URL` [environment variable](../environment-variables/)) to that address, like `wss://dev.example.com/elm-watch`. Keep the `/elm-watch` path: elm-watch only accepts WebSocket connections on it (unless your proxy rewrites the path).

The host of `"webSocketUrl"` is automatically [allowed](../server/#allowed-hosts). If your page is served on another host, add it to `"allowedHosts"` too.

## Self-signed certificates

Browsers don’t trust self-signed certificates, so you need to click past a warning the first time. With Option 2, if the WebSocket is on another port than the page, you also need to visit that port once (like `https://localhost:12345`) and accept the certificate there – otherwise the WebSocket silently fails to connect in Firefox and Safari. A certificate that browsers trust, like one from [mkcert], avoids all that.

[https example]: https://github.com/lydell/elm-watch/tree/main/examples/https#readme
[mkcert]: https://github.com/FiloSottile/mkcert
