---
title: Why elm-watch
parent: Background
nav_order: 1
---

<!-- prettier-ignore-start -->

# Why elm-watch
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

Remember the first time you ran `elm make`? It’s super fast, has beautiful output, and is really stable. If most of your code is Elm, why complicate things with extra layers where things can go wrong? elm-watch tries to stay as close to that as possible.

And remember trying out Elm with `elm reactor`? Easy to get started with, but you quickly grew out of it? elm-watch tries to be a more powerful alternative to that as well.

## What elm-watch cares about

- Speed. elm-watch does as little as possible besides running `elm make` for you. Doing less work is always faster.
- [Hot reloading](../hot-reloading/) you can trust. The goal is to never leave you wondering if it worked.
- Elm’s lovely, colorful error messages – kept intact, and shown [one at a time](../ui/#one-error-at-a-time), in the terminal and in the browser.
- No extra cache. Elm already has one – `elm-stuff/` – and it’s all you need. (elm-watch even repairs `elm-stuff/` if `elm` gets interrupted at the wrong moment.)
- Taking advantage of Elm. For example, `elm make --output /dev/null` type checks without generating JS, which elm-watch uses for apps you’re not currently looking at.
- Scaling to many apps. Only the apps open in a browser are compiled – most recently used first. The rest are only type checked.
- Being hackable – just enough. Need to adjust Elm’s output? That’s a [`String -> String` function](../postprocess/) away. Need more from the dev server? [Wrap it](../javascript-api/#custom-server) with a few lines of plain Node.js.
- Stability. elm-watch has an extensive test suite, covering both the CLI and hot reloading in the browser.

## Compared to a simple file watcher

You could use any file watcher to run `elm make src/Main.elm --output build/main.js` when `.elm` files change. Can’t get much simpler, right? Here’s what elm-watch adds:

- Timing control. What happens when files change faster than `elm make` runs – like when you save a lot, refactor across files or switch git branches? The `elm make` calls might queue up and take a lot of extra time, or events might be dropped so you end up with outdated errors. elm-watch waits a few milliseconds after each change to let things settle, and if more files change while compiling, it runs _one_ new compilation.
- Multiple apps. When your project grows from `src/Main.elm` to also `src/Admin.elm`, a simple watcher command gets wasteful: Changing `src/AdminHelpers.elm` recompiles `src/Main.elm` too. elm-watch parses the `import`s of your Elm files to know which files affect which targets, and only recompiles what’s needed – the app you used most recently first.
- No duplicate errors. Running several `elm make` in a row shows the same error in shared code over and over. elm-watch shows each error once.
- One config for watching and building. Your targets are defined in one place, used for both `elm-watch hot` and `elm-watch make`.
- Hot reloading and the browser UI – including switching to the Elm debugger with a click, instead of restarting with a flag.

## Compared to build tools with Elm plugins

Tools like Vite, webpack and Parcel can compile Elm through plugins. But support for other languages than JavaScript always feels a bit like an afterthought in such tools – I made elm-watch out of frustration with that. elm-watch shows Elm’s errors the way Elm intended, and goes the extra mile with hot reloading.

Also, JavaScript build tools come and go. By pairing elm-watch with another build tool, rather than letting that build tool take care of Elm too, your Elm setup stays the same when you switch tools for JavaScript. See [Using elm-watch with other tools](../other-tools/). It’s a bit more setup, so it’s up to you to decide if it’s worth it.

## What elm-watch is not

- A compiler for other things than Elm. Bring your own TypeScript and CSS setup, or whatever you need.
- A code generator.
- A test runner. elm-watch compiles applications and type checks [packages](../elm-watch.json/#package-targets), but doesn’t type check tests. Use `elm-test --watch` for that – you get to see if your tests pass, too!

elm-watch comes with what you need to get going with an Elm project, but don’t expect it to do everything that Vite does. Let elm-watch excel at compiling Elm quickly and reliably, and own the rest of the stack yourself.

## Design choices

### A minimal dev server

elm-watch needs an HTTP server anyway: WebSockets connect via HTTP before switching to the WebSocket protocol. Since it’s there, it might as well serve your files – `Browser.application` needs a server, and serving `index.html` for all URLs is all it takes to make that work. CSS hot reloading comes along, since CSS is stateless and easy to reload reliably.

But that’s where it stops. The configuration is `"serve": "public"` rather than an object, on purpose, to not invite more options. I don’t want to drown in feature requests for the dev server – I want to focus on Elm. And I think it’s easier to write a little bit of code when you need more advanced things, than to read documentation about options: You can do anything, and debug it when it doesn’t work. Hence the [custom server](../javascript-api/#custom-server) option.

### Only reloading what’s reliable

elm-watch hot reloads Elm and CSS, but doesn’t reload the page when other files change. Images sound easy, but images set by CSS `background-image` are very difficult to reload. JS is full of state and can’t be hot reloaded, and with `import` it’s difficult to know which JS files affect which pages. So elm-watch only does what it can do near perfectly, and leaves the rest to you – see [Reacting to changed files](../server/#reacting-to-changed-files).

### Unmodified output

`elm-watch make` writes exactly what `elm make` produces. elm-watch _could_ for example replace `this.Elm` with `globalThis.Elm` to make the output work as a module, but where would it stop? Patching the output is your call – with a [postprocess](../postprocess/) function.
