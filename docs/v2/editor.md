---
title: Opening errors in your editor
parent: Guides
nav_order: 4
---

<!-- prettier-ignore-start -->

# Opening errors in your editor
{: .no_toc }

1. TOC
{:toc}

<!-- prettier-ignore-end -->

Click an error location in the browser’s error overlay – or press Enter, there or in the terminal – and elm-watch opens the file in your editor, at the right line and column.

There are two ways to set it up:

- [Choose your editor](#choose-your-editor) when elm-watch asks. If your editor is in the list, that’s all you need to do.
- [Set `ELM_WATCH_OPEN_EDITOR`](#elm_watch_open_editor) to a URL or a command. Works with any editor, in all your projects.

## Choose your editor

The first time you open an error location, elm-watch asks which editor to use: VS Code, Cursor, Zed, IntelliJ IDEA or WebStorm. Click one, or press its number.

elm-watch then opens the error location via a URL, such as `vscode://file/path/to/Main.elm:10:5`. The first time, the browser (and VS Code) asks if you want to open the editor – you can tick a box to not be asked again. From the terminal, the URL is opened via `open` on macOS, `xdg-open` on Linux and `rundll32` on Windows.

The choice is stored in `elm-stuff/elm-watch/stuff.json`, so it is remembered for all browsers, but not in other projects. To change it, press e in the error overlay or the terminal.

Using another editor? Choose “Other” (or press 6) to see how to set it up with `ELM_WATCH_OPEN_EDITOR`.

Note that the browser opens the editor on the device you click on. If you test on your phone, clicking error locations there does nothing. Use [a command](#a-command) if you want that to work.

## ELM_WATCH_OPEN_EDITOR

Set the `ELM_WATCH_OPEN_EDITOR` environment variable to either [a URL](#a-url) or [a command](#a-command). If it starts like a URL (`something://`), it’s a URL. Otherwise it’s a command.

Run `elm-watch editor` to get started. It explains how to try out a value, and how to set the environment variable permanently in your shell. When trying out a value, it opens your `package.json` at the `"elm-watch"` line and shows where the cursor should end up – so you can check that both line and column are right (some editors count from 0).

Use single quotes around the value in your shell: Both URLs (`{file}`) and commands (`$file`) contain characters that some shells would otherwise replace. And remember to restart elm-watch after changing the environment variable.

`ELM_WATCH_OPEN_EDITOR` is used in all your projects, but you can still choose one of the built-in editors in a specific project. To go back to `ELM_WATCH_OPEN_EDITOR` in that project, press e and then 6.

If opening an error location fails, the error overlay (or the terminal, if you opened it from there) shows why.

### A URL

The browser opens the URL, just like when you [choose your editor](#choose-your-editor). These placeholders are replaced:

| Placeholder | Replaced with |
| --- | --- |
| `{file}` | The absolute path of the file, URL encoded. Always starts with a `/` (also on Windows: `/C:/Users/you/project/src/Main.elm`). |
| `{line}` and `{column}` | The line and column numbers, starting at 1. |
| `{line0}` and `{column0}` | The same, but starting at 0. |

For example, PyCharm (and probably other [JetBrains] IDEs, which count columns from 0):

```
pycharm://open?file={file}&line={line}&column={column0}
```

Only URLs for opening apps are allowed – not `http:`, `https:`, `file:`, `javascript:` and the like. The URL must contain `{file}`, and must not contain whitespace.

### A command

Set `ELM_WATCH_OPEN_EDITOR` to some shell script code. For example:

```
export ELM_WATCH_OPEN_EDITOR='code --goto "$file:$line:$column"'
```

Some commands for a few editors:

| Editor          | Command                                            |
| --------------- | -------------------------------------------------- |
| [VS Code]       | `code --goto "$file:$line:$column"`                |
| [IntelliJ IDEA] | `idea --line "$line" --column "$column0" "$file"`  |
| [Rider]         | `rider --line "$line" --column "$column0" "$file"` |
| [Sublime Text]  | `subl "$file:$line:$column"`                       |
| [Zed]           | `zed "$file:$line:$column"`                        |
| [Emacs]         | `emacsclient --no-wait "+$line:$column" "$file"`   |

- JetBrains IDEs don’t come with a command in `PATH` out of the box. If you install with the JetBrains Toolbox, turn on its shell scripts (“Tools” > “Shell scripts location” in its settings). Or use the full path to the IDE, like `/Applications/Rider.app/Contents/MacOS/rider` on macOS.
- For Sublime Text, you might need to [enable the `subl` command][subl]. For Zed, run `cli: install` from the command palette.
- Put quotes around `"$file"`, in case the path contains spaces.

On Windows, the command runs in `cmd.exe`, so use `%file%` instead of `$file`: `code --goto "%file%:%line%:%column%"`.

The details:

- Shell: `cmd.exe` on Windows, otherwise `sh` (using [child_process.spawn] with `shell: true`).
- Working directory: The `elm-watch.json` directory (or `root` with the [JavaScript API](../javascript-api/)).
- Environment variables:
  - `file`: The absolute path of the file.
  - `line` and `column`: Starting at 1. `1` if the error has no line or column.
  - `line0` and `column0`: The same, but starting at 0.
- The command must exit with code 0 within 5 seconds. Otherwise elm-watch kills it and shows an error, including its output. So use commands that hand the file over to your editor and exit (like `code --goto`), rather than commands that stay running (like starting vim in the terminal).
- For safety, elm-watch only opens files that are part of your project: Elm files of your targets, `elm.json`, `elm-watch.json`, and files with errors from an [errors reporter](../javascript-api/#showing-errors-from-other-tools).

[child_process.spawn]: https://nodejs.org/api/child_process.html#child_processspawncommand-args-options
[emacs]: https://www.gnu.org/software/emacs/
[intellij idea]: https://www.jetbrains.com/idea/
[jetbrains]: https://www.jetbrains.com/
[rider]: https://www.jetbrains.com/rider/
[subl]: https://www.sublimetext.com/docs/command_line.html
[sublime text]: https://www.sublimetext.com/
[vs code]: https://code.visualstudio.com/
[zed]: https://zed.dev/
