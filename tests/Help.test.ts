import { describe, expect, test } from "vitest";

import elmWatchCli from "../src/ElmWatch.ts";
import { type Env, NO_COLOR } from "../src/Env.ts";
import {
  assertExitCode,
  clean,
  CursorWriteStream,
  logDebug,
  MemoryWriteStream,
  SilentReadStream,
  stringSnapshotSerializer,
  TEST_ENV,
} from "./Helpers.ts";

async function helpHelper(
  args: Array<string>,
  env: Env = process.env,
): Promise<string> {
  const stdout = new CursorWriteStream();
  const stderr = new MemoryWriteStream();

  const exitCode = await elmWatchCli(args, {
    cwd: import.meta.dirname,
    env: {
      ...TEST_ENV,
      ...env,
    },
    stdin: new SilentReadStream(),
    stdout,
    stderr,
    logDebug,
  });

  const stdoutString = clean(stdout.getOutput());

  assertExitCode(
    0,
    exitCode,
    stdoutString,
    stderr.content,
    import.meta.dirname,
  );
  expect(stderr.content).toBe("");

  return stdoutString;
}

expect.addSnapshotSerializer(stringSnapshotSerializer);

describe("help", () => {
  test("default", async () => {
    const output = await helpHelper(["help"]);

    expect(output).toMatchInlineSnapshot(`
      ⧙elm-watch init [--javascript|--typescript]⧘
          Create an ⧙elm-watch.json⧘ in the current directory, with a target
          for each Elm file with ⧙main⧘. If you already have an
          ⧙elm-watch.json⧘ from elm-watch 1, it is upgraded instead.
          With ⧙--javascript⧘ or ⧙--typescript⧘: Create elm-watch.mjs
          or elm-watch.mts instead, for using the JavaScript API. If you
          already have an ⧙elm-watch.json⧘, it is migrated to the new file.
          https://lydell.github.io/elm-watch/v2/link#javascript-api

      ⧙elm-watch make [--debug|--optimize] [target names...]⧘
          Compile Elm code into JS. Similar to ⧙elm make⧘.

      ⧙elm-watch hot [--debug|--optimize] [target names...]⧘
          Recompile whenever your Elm files change,
          and reload the compiled JS in the browser.
          You can switch to ⧙--debug⧘ and ⧙--optimize⧘
          mode in the browser. The flags set the mode for
          targets you haven’t switched in the browser.

      By default all targets in the closest ⧙elm-watch.json⧘ are built.
      Pass ⧙target names⧘ to only build some. Names are matched by substring!

      ⧙elm-watch editor⧘
          Set up ⧙ELM_WATCH_OPEN_EDITOR⧘ for opening
          error locations in your editor.

      ⧙---⧘

      ⧙Symbol legend:⧘

          ⚪️ queued for elm make
          🟢 elm make done – queued for postprocess
          ⏳ elm make or postprocess
          🚨 error
          ⛔️ skipped
          ✅ success
          ℹ️ info
          🌐 server

      ⧙Durations legend:⧘

          ⧙Q⧘ queued for elm make
          ⧙E⧘ elm make
          ⧙T⧘ elm make (typecheck only)
          ⧙W⧘ find all related Elm file paths
          ⧙I⧘ inject hot reloading code
          ⧙P⧘ postprocess
          ⧙¦⧘ next is run in parallel

      ⧙---⧘

      ⧙Environment variables:⧘
          ⧙NO_COLOR⧘
              Disable colored output

          ⧙ELM_WATCH_OPEN_EDITOR⧘
              A URL or a command for opening your editor
              when clicking error locations in the browser
              https://lydell.github.io/elm-watch/v2/link#clickable-error-locations

          ⧙ELM_WATCH_HOST⧘
              Override "host" in ⧙elm-watch.json⧘
              Defaults to 127.0.0.1 (only your computer)
              Set it to 0.0.0.0 to expose on the local network

          ⧙ELM_WATCH_WEBSOCKET_URL⧘
              Override "webSocketUrl" in ⧙elm-watch.json⧘ dynamically

          ⧙ELM_WATCH_ALLOWED_HOSTS⧘
              Comma-separated hosts to allow in addition to "allowedHosts"

      ⧙Documentation:⧘
          https://lydell.github.io/elm-watch/v2/link#home

      ⧙Version:⧘
          %VERSION%
    `);

    expect(await helpHelper([])).toBe(output);
    expect(await helpHelper(["-h"])).toBe(output);
    expect(await helpHelper(["-help"])).toBe(output);
    expect(await helpHelper(["--help"])).toBe(output);
    expect(await helpHelper(["whatever", "-h"])).toBe(output);
    expect(await helpHelper(["whatever", "-help"])).toBe(output);
    expect(await helpHelper(["whatever", "--help"])).toBe(output);
    expect(await helpHelper(["-h", "whatever"])).toBe(output);
    expect(await helpHelper(["-help", "whatever"])).toBe(output);
    expect(await helpHelper(["--help", "whatever"])).toBe(output);
  });

  test("NO_COLOR", async () => {
    expect(await helpHelper(["help"], { [NO_COLOR]: "1" }))
      .toMatchInlineSnapshot(`
        elm-watch init [--javascript|--typescript]
            Create an elm-watch.json in the current directory, with a target
            for each Elm file with main. If you already have an
            elm-watch.json from elm-watch 1, it is upgraded instead.
            With --javascript or --typescript: Create elm-watch.mjs
            or elm-watch.mts instead, for using the JavaScript API. If you
            already have an elm-watch.json, it is migrated to the new file.
            https://lydell.github.io/elm-watch/v2/link#javascript-api

        elm-watch make [--debug|--optimize] [target names...]
            Compile Elm code into JS. Similar to elm make.

        elm-watch hot [--debug|--optimize] [target names...]
            Recompile whenever your Elm files change,
            and reload the compiled JS in the browser.
            You can switch to --debug and --optimize
            mode in the browser. The flags set the mode for
            targets you haven’t switched in the browser.

        By default all targets in the closest elm-watch.json are built.
        Pass target names to only build some. Names are matched by substring!

        elm-watch editor
            Set up ELM_WATCH_OPEN_EDITOR for opening
            error locations in your editor.

        ---

        Durations legend:

            Q queued for elm make
            E elm make
            T elm make (typecheck only)
            W find all related Elm file paths
            I inject hot reloading code
            P postprocess
            / next is run in parallel

        ---

        Environment variables:
            NO_COLOR
                Disable colored output

            ELM_WATCH_OPEN_EDITOR
                A URL or a command for opening your editor
                when clicking error locations in the browser
                https://lydell.github.io/elm-watch/v2/link#clickable-error-locations

            ELM_WATCH_HOST
                Override "host" in elm-watch.json
                Defaults to 127.0.0.1 (only your computer)
                Set it to 0.0.0.0 to expose on the local network

            ELM_WATCH_WEBSOCKET_URL
                Override "webSocketUrl" in elm-watch.json dynamically

            ELM_WATCH_ALLOWED_HOSTS
                Comma-separated hosts to allow in addition to "allowedHosts"

        Documentation:
            https://lydell.github.io/elm-watch/v2/link#home

        Version:
            %VERSION%
      `);
  });
});
