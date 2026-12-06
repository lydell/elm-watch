---
title: Loading the compiled JS
parent: Guides
nav_order: 1
---

<!-- prettier-ignore-start -->

# Loading the compiled JS
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

elm-watch compiles your Elm code to a JS file, just like `elm make src/Main.elm --output public/build/main.js`. This page is about how to use that file. It works the same with elm-watch and with plain `elm make`.

## In the browser

Load the file with a plain `<script>` tag:

```html
<script src="/build/main.js"></script>
```

It creates a global variable called `Elm`, with your apps in it:

```js
var app = Elm.Main.init({ node: document.getElementById("root") });
```

If the `Elm` global already exists, it is extended. That’s how you can load several compiled Elm files on the same page.

## Elm.Main.init()

If your Elm module is called `Main`, start it with `Elm.Main.init()`. If the module is called `Blog.Home`, it’s `Elm.Blog.Home.init()`, and so on.

`init` takes an object with up to two properties:

- `flags`: If your program takes flags (the first parameter of your Elm `init` function), pass them here.
- `node`: The DOM node that Elm takes over, for programs that need one.

You can leave out properties that aren’t needed for your program, and the entire object if none of them are needed. Which ones can be used depends on the program type:

| Program               | `flags`  | `node`                   |
| --------------------- | -------- | ------------------------ |
| `Html`                | ignored  | required                 |
| `Browser.sandbox`     | ignored  | required                 |
| `Browser.element`     | optional | required                 |
| `Browser.document`    | optional | ignored, always `<body>` |
| `Browser.application` | optional | ignored, always `<body>` |
| `Platform.worker`     | optional | ignored, no `view`       |

Elm might replace the node you pass with a new one, for example if you passed a `<div>` but your `view` renders a `<main>`.

## Ports

`init` returns an object, usually called `app`. If you define ports – _and use them_ – they are available at `app.ports`:

```elm
port sendMessage : String -> Cmd msg

port messageReceiver : (String -> msg) -> Sub msg
```

```js
// Elm to JS:
app.ports.sendMessage.subscribe((message) => {
  console.log(message);
});

// JS to Elm:
app.ports.messageReceiver.send("hello");
```

There’s also `unsubscribe`, which takes the same function as `subscribe`.

If your program doesn’t use any ports, `app.ports` doesn’t exist at all. If a port is unexpectedly missing, double check that it is actually used – all the way from where you call it, until its return value reaches `main`.

## Scripts, not modules

Don’t load the compiled JS with `type="module"`, and don’t `import` it:

```html
<!-- 🚨 Doesn’t work! -->
<script type="module" src="/build/main.js"></script>

<!-- ✅ No type attribute. -->
<script src="/build/main.js"></script>
```

```js
// 🚨 Doesn’t work!
import Elm from "./build/main.js";

// 🚨 Doesn’t work either!
import "./build/main.js";
```

JavaScript has two modes: _scripts_ and _modules_. Module mode is used for `type="module"` and files loaded with `import`. The compiled Elm JS is made for script mode:

- It doesn’t use `export`, so there’s nothing to `import`.
- It creates the `Elm` global with `this.Elm = ...`. In script mode, top-level `this` is the global object (`window` in browsers). That’s what makes [Platform.worker] programs work in Web Workers and Node.js too, where there is no `window`. In module mode, top-level `this` is `undefined`.

Bundlers add their own problems: They might rewrite that `this` to a local object, so that `window.Elm` is never created. And they waste time parsing the whole compiled Elm JS for nothing.

So load the compiled Elm JS in its own `<script>` tag, and use `window.Elm` from your other JS:

```js
const app = window.Elm.Main.init({ node: document.getElementById("root") });
```

It might look old-school compared to `import`, but it’s simple, it only affects one line of code, it keeps your Elm decoupled from all other JS, and it makes hot reloading work without any setup. It can even be good for caching: Your Elm code might change often, while your other JS (perhaps using npm packages) can be cached separately.

### If you really want to import

You can turn the compiled JS into an actual ES module with a [postprocess](../postprocess/) function:

```js
function postprocess(code) {
  return `const output = {}; (function(){${code}}).call(output); export default output.Elm;`;
}
```

See the [esm example](https://github.com/lydell/elm-watch/tree/main/examples/esm#readme).

{: .warning }  
⚠️ Hot reloading is slower and uses more memory with modules. elm-watch evaluates the new code as a script if possible, and as a module only when it has to (because of `import` or `export`). Browsers never forget a module once it has been loaded, so each hot reload keeps a copy of your compiled Elm code in memory until you reload the page – in Chromium, about 0.5 MB per hot reload for a small app. Consider postprocessing into a module only in `make` mode (`runMode === "make"`), and keep using a plain script tag during development.

{: .warning }  
⚠️ If your page loads a JS file which in turn `import`s the compiled Elm code, the page might load more slowly: The compiled Elm code can’t start downloading until the first file has been downloaded and run.

Note that [elm-esm] does not work with elm-watch: It replaces a bit too much of the code.

## In Node.js

[Platform.worker] programs can run in Node.js. (Other program types too, if you use [jsdom].) Use `require`, also from ES modules:

```js
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { Elm } = require("./build/main.js");
const app = Elm.Main.init();
```

See also [Workers](../workers/) for hot reloading in Node.js and Web Workers.

[elm-esm]: https://github.com/ChristophP/elm-esm
[jsdom]: https://github.com/jsdom/jsdom
[platform.worker]: https://package.elm-lang.org/packages/elm/core/latest/Platform#worker
