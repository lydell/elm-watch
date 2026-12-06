---
title: Terminal and browser UI
parent: Reference
nav_order: 6
---

<!-- prettier-ignore-start -->

# Terminal and browser UI
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

## Status icons

The browser UI uses these icons:

| Icon | Meaning |
| --- | --- |
| ✅ | Successfully compiled. |
| 🔌 | Connecting (or sleeping before trying to reconnect – the panel has a “Connect now” button). |
| ⏳ | Waiting for compilation (or waiting for the page to reload). |
| 🚨 | Compilation error (or an error in `elm.json` or the inputs, or errors from an [errors reporter](../javascript-api/#showing-errors-from-other-tools)). |
| ⛔️ | Eval error: The new code threw an error when it ran in the browser. |
| ❌ | Unexpected error. |
| 🚫 | Opened via `file://` – there’s no hot reloading then. Open the page via `http://` instead, for example using elm-watch’s [dev server](../server/). |

Pay extra attention to 🚨. It means that your latest changes didn’t compile, so you’re running an older version of your app.

The terminal uses mostly the same icons, and a few of its own. `elm-watch --help` lists them, and explains the timings shown after each target.

## The browser UI

With `elm-watch hot`, there’s a little emoji in the bottom-left corner of the page, showing the current status. After a successful hot reload, there’s a green animation coming from the ✅ – so you never have to wonder if the hot reload went through, or if you edited the wrong piece of code. When the status changes to 🚨, the animation is red.

If several targets are on the page, there’s still just one emoji, showing the worst status of them all. A small 🚀 next to it means that some target is in `--optimize` mode.

Click the emoji to open a little panel. It has one row per target, with the status, the time it was last updated (handy for knowing when the last hot reload was applied), and a choice between the standard compilation mode, `--debug` and `--optimize`. elm-watch remembers your choice per target, also across restarts – so if you like to have the Elm debugger on at all times, it stays on.

The panel opens by itself when something needs your attention, such as eval errors and unexpected errors.

If the emoji is in the way, drag it somewhere else. It snaps to the closest side of the window. You can also move it with Shift + arrow keys while it (or the panel) has focus. The position is remembered (in `localStorage`) for all pages on the same origin.

Need a screenshot without the emoji? Click the crossed-out eye in the panel (“Hide until reload or error”). The emoji comes back when you reload the page, or when there are errors.

To always hide elm-watch’s UI, for whatever reason, add this CSS to your page:

```css
#elm-watch2 {
  display: none !important;
}
```

(You won’t see compilation errors in the browser then!)

## The error overlay

When there are compilation errors, elm-watch shows them in the browser too, in an overlay. It picks up the colors from your terminal, if possible. (So does the panel opened from the status emoji, by the way.)

You can close the overlay (with the close button, or by pressing <kbd>Escape</kbd>), and it stays closed until the next time you save and get errors. This lets you play around with the app while making changes – for example to check how it used to behave in a certain situation. Note that you are running an old version of the app – the latest compilation with no errors. Press <kbd>Escape</kbd> again to bring it back, or click “Show errors” in the panel.

## One error at a time

Both the error overlay and the terminal show one error at a time, so you can focus on fixing it before moving on to the next. Next to the title of the error is the file, line and column (relative to the folder you ran elm-watch from). At the bottom is which error and file you’re at, and the keyboard keys you can use. In the browser, the keys are also buttons, so you can click them.

| Key | Action |
| --- | --- |
| <kbd>←</kbd> <kbd>→</kbd> (or <kbd>h</kbd> <kbd>l</kbd>) | Previous/next error. |
| <kbd>↑</kbd> <kbd>↓</kbd> (or <kbd>k</kbd> <kbd>j</kbd>) | Previous/next file. |
| <kbd>Enter</kbd> (or <kbd>o</kbd>) | Open the error in your editor (see [Opening errors in your editor](../editor/)). |
| <kbd>e</kbd> | Change which editor to open errors in. |
| <kbd>Space</kbd> | Expand or collapse long code (see below). |
| <kbd>a</kbd> | Show all errors at once (press again to go back to one at a time). |
| <kbd>Escape</kbd> | Close the error overlay. |
| <kbd>Tab</kbd>, <kbd>Shift+Tab</kbd> | Terminal only: Next/previous target. |

In the browser, the errors of all targets on the page are shown together. The terminal shows the errors of one target at a time – hence the <kbd>Tab</kbd> shortcut for switching. When the terminal output isn’t interactive, such as when piping to a file, all errors are printed as usual.

Sometimes Elm shows a lot of code in an error. For example, if you forget a branch in a `case` expression with 50 branches, Elm shows the whole `case` expression. elm-watch collapses long code like that. It keeps the start of the code and the lines Elm points at (with some context), and replaces the rest with a line like `¦ (16 lines)`. Press <kbd>Space</kbd> (or click “(16 lines)” in the browser) to see all of it. It stays expanded for all errors until you press <kbd>Space</kbd> again. When showing all errors at once, nothing is collapsed.
