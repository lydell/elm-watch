---
title: Environment variables
parent: Reference
nav_order: 4
---

# Environment variables

Environment variables take precedence over [elm-watch.json](../elm-watch.json/) and the [JavaScript API](../javascript-api/) options, letting each developer override with their own settings. An empty environment variable counts as unset, so `ELM_WATCH_HOST= elm-watch hot` ignores `ELM_WATCH_HOST` set in your shell.

| Environment variable | Description |
| --- | --- |
| `ELM_WATCH_OPEN_EDITOR` | A URL or a command for opening error locations in your editor. See [Opening errors in your editor](../editor/#elm_watch_open_editor). |
| `ELM_WATCH_HOST` | Overrides `host`. Set it to `0.0.0.0` to expose elm-watch on the local network. See [Testing on other devices](../network/). |
| `ELM_WATCH_ALLOWED_HOSTS` | Comma separated hosts, added to `allowedHosts`. Invalid hosts are ignored. See [Allowed hosts](../server/#allowed-hosts). |
| `ELM_WATCH_WEBSOCKET_URL` | Overrides `webSocketUrl`. Ignored if invalid. |
| `NO_COLOR` | Disables colored output in the terminal. |
| `GITHUB_ACTIONS` | Set by GitHub Actions. Makes `elm-watch make` report errors as [annotations](../cli/#github-actions). Use `GITHUB_ACTIONS= elm-watch make` to turn that off. |

With the JavaScript API, environment variables are read from the `env` option, which defaults to `process.env`. To ignore one, leave it out:

```js
const { ELM_WATCH_HOST, ...env } = process.env;

process.exitCode = await elmWatch({
  // ...
  env,
});
```
