---
title: Testing on other devices
parent: Guides
nav_order: 5
---

# Testing on other devices

By default, elm-watch’s server is only available on your computer. Here’s how to reach it from your phone, via a VPN, a custom domain or a tunnel.

## On your phone

Expose elm-watch on the local network by setting the `ELM_WATCH_HOST` environment variable:

```
ELM_WATCH_HOST=0.0.0.0 elm-watch hot
```

elm-watch then prints links with your computer’s network IP addresses, like `http://192.168.1.12:63454`. Open one on your phone (on the same Wi-Fi). `http://your-computer-name.local:63454` usually works too.

You can also put `"host": "0.0.0.0"` in [elm-watch.json](../elm-watch.json/), but an environment variable lets you only do it when you need to. Be careful on public Wi-Fi: See [Network exposure](../server/#network-exposure).

Clicking error locations on your phone doesn’t open your editor, since the browser opens the editor on the device you click on. Use [a command](../editor/#a-command) for `ELM_WATCH_OPEN_EDITOR` if you want that to work.

## Via a VPN

Set `ELM_WATCH_HOST` to your computer’s IP address on the VPN, for example `ELM_WATCH_HOST=100.101.102.103`, to only expose elm-watch on the VPN.

## Custom domains

If you point a domain to your computer (for example with `/etc/hosts`), add it to `"allowedHosts"` in elm-watch.json:

```json
"allowedHosts": ["dev.example.com"]
```

Without that, elm-watch rejects the requests – see [Allowed hosts](../server/#allowed-hosts) for why. `localhost`, `*.localhost` and `*.local` are always allowed, so `http://admin.localhost:63454` works out of the box.

## Tunnels

Tunnels like ngrok give you a public HTTPS URL that forwards to your computer. The page is then served on `https://my-name.ngrok.dev`, but the compiled JS would try to connect to elm-watch’s WebSocket on elm-watch’s port. Tell it to connect through the tunnel instead:

```
ELM_WATCH_WEBSOCKET_URL=wss://my-name.ngrok.dev/elm-watch elm-watch hot
```

That’s all – the host of `ELM_WATCH_WEBSOCKET_URL` is [allowed](../server/#allowed-hosts) automatically. An environment variable works well for this, since the tunnel host is often different for different people.
