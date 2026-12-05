import { EMOJI, emojiWidthFix } from "./Compile.ts";
import { docsLink } from "./DocsLinks.ts";
import {
  ELM_WATCH_ALLOWED_HOSTS,
  ELM_WATCH_HOST,
  ELM_WATCH_OPEN_EDITOR,
  ELM_WATCH_WEBSOCKET_URL,
  NO_COLOR,
} from "./Env.ts";
import { bold, dim } from "./Helpers.ts";
import type { TerminalConfig } from "./Terminal.ts";

const elmWatchJson = bold("elm-watch.json");

export function render(terminalConfig: TerminalConfig): string {
  // Not trimming on purpose.
  const symbolLegend = terminalConfig.fancy
    ? `
${bold("Symbol legend:")}

${Object.values(EMOJI)
  .map(({ emoji, description }) => {
    const indent = "    ";
    return `${indent}${emojiWidthFix({
      emoji,
      column: indent.length + 3,
      isTTY: terminalConfig.isTTY,
    })} ${description}`;
  })
  .join("\n")}
`
    : "";

  return `
${bold("elm-watch init [--javascript|--typescript]")}
    Create an ${elmWatchJson} in the current directory, with a target
    for each Elm file with ${bold("main")}. If you already have an
    ${elmWatchJson} from elm-watch 1, it is upgraded instead.
    With ${bold("--javascript")} or ${bold("--typescript")}: Create elm-watch.mjs
    or elm-watch.mts instead, for using the JavaScript API. If you
    already have an ${elmWatchJson}, it is migrated to the new file.
    ${docsLink("javascript-api")}

${bold("elm-watch make [--debug|--optimize] [target names...]")}
    Compile Elm code into JS. Similar to ${bold("elm make")}.

${bold("elm-watch hot [--debug|--optimize] [target names...]")}
    Recompile whenever your Elm files change,
    and reload the compiled JS in the browser.
    You can switch to ${bold("--debug")} and ${bold("--optimize")}
    mode in the browser. The flags set the mode for
    targets you haven’t switched in the browser.

By default all targets in the closest ${elmWatchJson} are built.
Pass ${bold("target names")} to only build some. Names are matched by substring!

${bold("elm-watch editor")}
    Set up ${bold(ELM_WATCH_OPEN_EDITOR)} for opening
    error locations in your editor.

${dim("---")}
${symbolLegend}
${bold("Durations legend:")}

    ${bold("Q")} queued for elm make
    ${bold("E")} elm make
    ${bold("T")} elm make (typecheck only)
    ${bold("W")} find all related Elm file paths
    ${bold("I")} inject hot reloading code
    ${bold("P")} postprocess
    ${bold(terminalConfig.fancy ? "¦" : "/")} next is run in parallel

${dim("---")}

${bold("Environment variables:")}
    ${bold(NO_COLOR)}
        Disable colored output

    ${bold(ELM_WATCH_OPEN_EDITOR)}
        A URL or a command for opening your editor
        when clicking error locations in the browser
        ${docsLink("clickable-error-locations")}

    ${bold(ELM_WATCH_HOST)}
        Override "host" in ${elmWatchJson}
        Defaults to 127.0.0.1 (only your computer)
        Set it to 0.0.0.0 to expose on the local network

    ${bold(ELM_WATCH_WEBSOCKET_URL)}
        Override "webSocketUrl" in ${elmWatchJson} dynamically

    ${bold(ELM_WATCH_ALLOWED_HOSTS)}
        Comma-separated hosts to allow in addition to "allowedHosts"

${bold("Documentation:")}
    ${docsLink("home")}

${bold("Version:")}
    %VERSION%
`.trim();
}
