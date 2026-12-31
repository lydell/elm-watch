// @vitest-environment jsdom
import * as fs from "fs";
import * as path from "path";
import { afterEach, describe, expect, test } from "vitest";
import NodeWebSocket from "ws";

import type { WebSocketToServerMessage } from "../client/WebSocketMessages.ts";
import { createErrorReporter } from "../src/index.ts";
import {
  grep,
  onlyErrorMessages,
  stringSnapshotSerializer,
  wait,
  waitOneFrame,
} from "./Helpers.ts";
import {
  cleanupAfterEachTest,
  expandUi,
  failInit,
  fixtureDir,
  isOverlayVisible,
  nextMsg,
  run,
  switchCompilationMode,
  waitForElmWatchIdle,
} from "./HotHelpers.ts";

expect.addSnapshotSerializer(stringSnapshotSerializer);

describe("hot", () => {
  afterEach(cleanupAfterEachTest);

  describe("Parse WebSocket connect request url errors", () => {
    const originalWebSocket = WebSocket;
    let _lastWebSocket: WebSocket | undefined = undefined;
    // The tags of the (non-binary) messages received by the browser.
    let receivedTags: Array<string> = [];

    afterEach(() => {
      window.WebSocket = originalWebSocket;
      _lastWebSocket = undefined;
      receivedTags = [];
    });

    function modifyUrl(f: (url: URL) => void): void {
      class TestWebSocket extends WebSocket {
        constructor(url: URL | string) {
          if (typeof url === "string") {
            throw new Error(
              "TestWebSocket expects the url to be a URL object, not a string!",
            );
          }

          f(url);

          super(url);

          this.addEventListener("message", (event) => {
            if (typeof event.data === "string") {
              receivedTags.push(
                (JSON.parse(event.data) as { tag: string }).tag,
              );
            }
          });

          // oxlint-disable-next-line typescript/no-this-alias
          _lastWebSocket = this;
        }
      }

      window.WebSocket = TestWebSocket;
    }

    function disconnect(): void {
      if (_lastWebSocket === undefined) {
        throw new Error("No WebSocket to disconnect!");
      }
      _lastWebSocket.close();
    }

    function send(message: WebSocketToServerMessage): void {
      if (_lastWebSocket === undefined) {
        throw new Error("No WebSocket to send message to!");
      }
      _lastWebSocket.send(JSON.stringify(message));
    }

    test("bad url", async () => {
      let i = 0;
      modifyUrl((url) => {
        i++;
        if (i === 1) {
          url.pathname = "nope";
        }
      });

      const { terminal } = await run({
        fixture: "basic",
        args: ["BadUrl"],
        scripts: ["BadUrl.js"],
        isTTY: false,
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: () => "Stop",
      });

      expect(grep(terminal, /rejected/)).toMatchInlineSnapshot(
        `✅ ⧙13:10:05⧘ Up to date   ⧙rejected web socket from "http://localhost": wrong URL prefix – "/elm-watch?" != "/nope?elmWa"⧘`,
      );
    });

    test("params decode error and disconnect", async () => {
      modifyUrl((url) => {
        url.searchParams.set("elmCompiledTimestamp", "2021-12-11");
      });

      const { onlyExpandedRenders } = await run({
        fixture: "basic",
        args: ["ParamsDecodeError"],
        scripts: ["ParamsDecodeError.js"],
        init: failInit,
        onIdle: ({ idle }) => {
          switch (idle) {
            case 1:
              disconnect();
              return "KeepGoing";
            default:
              return "Stop";
          }
        },
      });

      expect(onlyExpandedRenders).toMatchInlineSnapshot(`
        ▲ ❌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Close elm-watch]
        ❌ ParamsDecodeError Unexpected error · 13:10:05
        I ran into an unexpected error! This is the error message:
        I ran into trouble parsing the web socket connection URL parameters:

        At root["elmCompiledTimestamp"]:
        Expected a number
        Got: "2021-12-11"

        The URL parameters look like this:

        elmWatchVersion=%25VERSION%25&webSocketToken=37476437-1911-402a-9c87-fd94405770d2&targetName=ParamsDecodeError&elmCompiledTimestamp=2021-12-11

        The web socket code I generate is supposed to always connect using a correct URL, so something is up here.

        Or maybe the JavaScript code running in the browser was compiled with an older version of elm-watch? If so, try reloading the page.
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ 🔌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        🔌 ParamsDecodeError Connecting · 13:10:05
        Attempt 1.
        Connecting now…
        [Connect now] (disabled)
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ ⏳
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        ⏳ ParamsDecodeError Waiting for compilation · 13:10:05
        Compilation mode for ParamsDecodeError
        ◯ (disabled) Debug
        ◯ (disabled) Standard
        ◯ (disabled) Optimize
        The Elm debugger isn't available at this point.
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ ❌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Close elm-watch]
        ❌ ParamsDecodeError Unexpected error · 13:10:05
        I ran into an unexpected error! This is the error message:
        I ran into trouble parsing the web socket connection URL parameters:

        At root["elmCompiledTimestamp"]:
        Expected a number
        Got: "2021-12-11"

        The URL parameters look like this:

        elmWatchVersion=%25VERSION%25&webSocketToken=37476437-1911-402a-9c87-fd94405770d2&targetName=ParamsDecodeError&elmCompiledTimestamp=2021-12-11

        The web socket code I generate is supposed to always connect using a correct URL, so something is up here.

        Or maybe the JavaScript code running in the browser was compiled with an older version of elm-watch? If so, try reloading the page.
        Drag emoji or press shift+arrows to move
      `);
    });

    test("wrong version and send message anyway", async () => {
      modifyUrl((url) => {
        url.searchParams.set("elmWatchVersion", "0.0.0");
      });

      const { onlyExpandedRenders } = await run({
        fixture: "basic",
        args: ["WrongVersion"],
        scripts: ["WrongVersion.js"],
        init: failInit,
        onIdle: async () => {
          let received = 0;
          const allReceived = nextMsg(
            (msg) => msg.tag === "WebSocketMessageReceived" && ++received === 2,
          );
          send({
            tag: "ChangedCompilationMode",
            compilationMode: "optimize",
          });
          send({ tag: "FocusedTab" });
          // Wait for the above messages to be processed before stopping (needed
          // for code coverage).
          await allReceived;
          await waitForElmWatchIdle();
          return "Stop" as const;
        },
      });

      expect(onlyExpandedRenders).toMatchInlineSnapshot(`
        ▲ ❌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Close elm-watch]
        ❌ WrongVersion Unexpected error · 13:10:05
        I ran into an unexpected error! This is the error message:
        The compiled JavaScript code running in the browser says it was compiled with:

        elm-watch 0.0.0

        But the server is:

        elm-watch %VERSION%

        Maybe the JavaScript code running in the browser was compiled with an older version of elm-watch? If so, try reloading the page.
        Drag emoji or press shift+arrows to move
      `);

      // Nothing else, since elm-watch 1.x can’t decode other messages.
      expect(receivedTags).toStrictEqual(["StatusChanged"]);
    });

    test("wrong version and a target that isn't built", async () => {
      // Like a file left over from an older elm-watch version, for a target
      // that has been renamed or removed since.
      modifyUrl((url) => {
        url.searchParams.set("elmWatchVersion", "0.0.0");
        url.searchParams.set("targetName", "nope");
      });

      const { onlyExpandedRenders } = await run({
        fixture: "target-not-found",
        args: ["Enabled"],
        scripts: ["Enabled1.js"],
        init: failInit,
        onIdle: () => "Stop",
      });

      expect(onlyExpandedRenders).toMatchInlineSnapshot(`
        ▲ ❌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Close elm-watch]
        ❌ Enabled1 Unexpected error · 13:10:05
        I ran into an unexpected error! This is the error message:
        The compiled JavaScript code running in the browser says it was compiled with:

        elm-watch 0.0.0

        But the server is:

        elm-watch %VERSION%

        It also says it is for this target:

        nope

        But I'm not building a target with that name. The page most likely loads a file left over from elm-watch 0.0.0. Change the page to load one of these targets instead (and maybe delete the old file):

        EnabledNotFound
        Enabled1
        Enabled2

        These targets are also available in elm-watch.json, but are not enabled (because of the CLI arguments passed):

        Disabled1
        Disabled2
        Drag emoji or press shift+arrows to move
      `);
      expect(receivedTags).toStrictEqual(["StatusChanged"]);
    });

    test("omitting the version is ok (useful for third party clients)", async () => {
      modifyUrl((url) => {
        url.searchParams.delete("elmWatchVersion");
      });

      const { onlyExpandedRenders, terminal } = await run({
        fixture: "basic",
        args: ["Html"],
        scripts: ["Html.js"],
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: () => "Stop",
      });

      expect(onlyExpandedRenders).toMatchInlineSnapshot(``);

      expect(terminal).toMatchInlineSnapshot(`
        ✅ Html⧙                                           1.23 s E ¦  55 ms W |   9 ms I⧘
        🌐 http://localhost:59123

        ✅ ⧙13:10:05⧘ Compiled in ⧙123 ms⧘   ⧙web socket connected: Html⧘
      `);
    });

    test("wrong token", async () => {
      let i = 0;
      modifyUrl((url) => {
        i++;
        if (i === 1) {
          url.searchParams.set("webSocketToken", "wrong");
        }
      });

      const { terminal } = await run({
        fixture: "basic",
        args: ["WrongToken"],
        scripts: ["WrongToken.js"],
        isTTY: false,
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: () => "Stop",
      });

      expect(grep(terminal, /rejected/)).toMatchInlineSnapshot(
        `✅ ⧙13:10:05⧘ Up to date   ⧙rejected web socket from "http://localhost": invalid security token⧘`,
      );
    });

    test("rejected connections", async () => {
      let webSocketUrl: string | undefined = undefined;
      const statuses: Array<number | undefined> = [];
      modifyUrl((url) => {
        webSocketUrl = url.href;
      });

      const { terminal } = await run({
        fixture: "basic",
        args: ["HostOrOriginNotAllowed"],
        scripts: ["HostOrOriginNotAllowed.js"],
        isTTY: false,
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: async () => {
          if (webSocketUrl === undefined) {
            throw new Error("Expected webSocketUrl to be set.");
          }
          const url = new URL(webSocketUrl);
          const badUrl = new URL(url);
          badUrl.pathname = "/nope";
          const wrongToken = new URL(url);
          wrongToken.searchParams.set("webSocketToken", "wrong");
          for (const [urlToConnect, headers] of [
            [url, { Host: "evil.com:1234" }],
            [url, { Host: "evil.com/" }],
            [url, { Origin: "https://evil.com" }],
            [url, { Origin: "not a url" }],
            [url, { Origin: "null" }],
            [badUrl, {}],
            [wrongToken, {}],
          ] as const) {
            statuses.push(
              await connectRejectedNodeWebSocket(urlToConnect.href, headers),
            );
            // Wait for each rejection to be printed on its own line.
            await waitForElmWatchIdle();
          }
          return "Stop" as const;
        },
      });

      expect(grep(terminal, /rejected/)).toMatchInlineSnapshot(`
        ✅ ⧙13:10:05⧘ Up to date   ⧙rejected web socket from unknown origin: Host header not allowed – add "evil.com" to allowedHosts (see https://lydell.github.io/elm-watch/v2/link#allowed-hosts)⧘
        ✅ ⧙13:10:05⧘ Up to date   ⧙rejected web socket from unknown origin: invalid Host header: "evil.com/"⧘
        ✅ ⧙13:10:05⧘ Up to date   ⧙rejected web socket from "https://evil.com": origin not allowed – add "evil.com" to allowedHosts (see https://lydell.github.io/elm-watch/v2/link#allowed-hosts)⧘
        ✅ ⧙13:10:05⧘ Up to date   ⧙rejected web socket from "not a url": invalid origin: "not a url"⧘
        ✅ ⧙13:10:05⧘ Up to date   ⧙rejected web socket from "null": pages opened via file:// (and sandboxed iframes) cannot connect – open the page via http:// instead, for example using elm-watch's server (see https://lydell.github.io/elm-watch/v2/link#allowed-hosts)⧘
        ✅ ⧙13:10:05⧘ Up to date   ⧙rejected web socket from unknown origin: wrong URL prefix – "/elm-watch?" != "/nope?elmWa"⧘
        ✅ ⧙13:10:05⧘ Up to date   ⧙rejected web socket from unknown origin: invalid security token⧘
      `);

      expect(statuses).toStrictEqual([403, 403, 403, 403, 403, 404, 403]);
    });

    test("web socket protocol errors do not crash elm-watch", async () => {
      const closeCodes: Array<number> = [];
      let webSocketUrl: string | undefined = undefined;
      modifyUrl((url) => {
        webSocketUrl = url.href;
      });

      const { terminal } = await run({
        fixture: "basic",
        args: ["ProtocolError"],
        scripts: ["ProtocolError.js"],
        isTTY: false,
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: async ({ idle }) => {
          switch (idle) {
            case 1: {
              if (webSocketUrl === undefined) {
                throw new Error("Expected webSocketUrl to be set.");
              }
              // Opcode 0xF is reserved.
              closeCodes.push(
                await sendBadData(webSocketUrl, (webSocket) => {
                  (
                    webSocket as unknown as { _socket: NodeJS.WritableStream }
                  )._socket.write(Buffer.from([0x8f, 0x80, 0, 0, 0, 0]));
                }),
              );
              // Larger than `maxPayload`. Only the frame header is sent: The
              // server rejects the frame based on the length in the header.
              // Actually sending 1 MB makes the server close the connection
              // with unread data, which resets it (ECONNRESET) instead of a
              // clean close, depending on timing.
              closeCodes.push(
                await sendBadData(webSocketUrl, (webSocket) => {
                  const header = Buffer.from([
                    // FIN + text frame, masked + 64-bit length.
                    0x81, 0xff, 0, 0, 0, 0, 0, 0, 0, 0,
                    // Masking key.
                    0, 0, 0, 0,
                  ]);
                  header.writeUInt32BE(1024 * 1024 + 1, 6);
                  (
                    webSocket as unknown as { _socket: NodeJS.WritableStream }
                  )._socket.write(header);
                }),
              );
              return "Stop" as const;
            }
            default:
              throw new Error(`Unexpected idle: ${idle}`);
          }
        },
      });

      expect(terminal).toMatchInlineSnapshot(`
        🌐 http://localhost:59123
        ⏳ Dependencies
        ✅ Dependencies
        ⏳ ProtocolError: elm make (typecheck only)
        ✅ ProtocolError⧙   765 ms T ¦  50 ms W⧘

        ✅ ⧙13:10:05⧘ Compiled in ⧙123 ms⧘
        ⏳ ProtocolError: elm make
        ✅ ProtocolError⧙   1.23 s E ¦  55 ms W |   9 ms I⧘

        ✅ ⧙13:10:05⧘ Compiled in ⧙123 ms⧘   ⧙web socket connected: ProtocolError⧘
      `);

      expect(closeCodes).toStrictEqual([1002, 1009]);
    });

    test("target not found", async () => {
      modifyUrl((url) => {
        url.searchParams.set("targetName", "nope");
      });

      const { terminal, onlyExpandedRenders } = await run({
        fixture: "target-not-found",
        args: ["Enabled"],
        scripts: ["Enabled1.js"],
        init: failInit,
        onIdle: () => "Stop",
      });

      expect(onlyErrorMessages(terminal)).toMatchInlineSnapshot(`
        ⧙── INPUTS NOT FOUND ──────────────────────────────────── ⧘⧙Target: EnabledNotFound⧘

        You asked me to compile these inputs:

        src/EnabledNotFound.elm ⧙(/Users/you/project/tests/fixtures/hot/target-not-found/src/EnabledNotFound.elm)⧘

        ⧙But they don't exist!⧘

        Is something misspelled? Or do you need to create them?

        ℹ️ ⧙13:10:05⧘ Compiled in ⧙123 ms⧘
      `);

      expect(onlyExpandedRenders).toMatchInlineSnapshot(`
        ▲ ❌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Close elm-watch]
        ❌ Enabled1 Unexpected error · 13:10:05
        I ran into an unexpected error! This is the error message:
        The compiled JavaScript code running in the browser says it is for this target:

        nope

        But I can't find that target in elm-watch.json!

        These targets are available in elm-watch.json:

        EnabledNotFound
        Enabled1
        Enabled2

        These targets are also available in elm-watch.json, but are not enabled (because of the CLI arguments passed):

        Disabled1
        Disabled2

        Maybe this target used to exist in elm-watch.json, but you removed or changed it?
        If so, try reloading the page.
        Drag emoji or press shift+arrows to move
      `);
    });

    test("target not found (no disabled targets)", async () => {
      modifyUrl((url) => {
        url.searchParams.set("targetName", "nope");
      });

      const { onlyExpandedRenders } = await run({
        fixture: "single",
        args: ["Main"],
        scripts: ["Main.js"],
        init: failInit,
        onIdle: () => "Stop",
      });

      expect(onlyExpandedRenders).toMatchInlineSnapshot(`
        ▲ ❌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Close elm-watch]
        ❌ Main Unexpected error · 13:10:05
        I ran into an unexpected error! This is the error message:
        The compiled JavaScript code running in the browser says it is for this target:

        nope

        But I can't find that target in elm-watch.json!

        These targets are available in elm-watch.json:

        Main

        Maybe this target used to exist in elm-watch.json, but you removed or changed it?
        If so, try reloading the page.
        Drag emoji or press shift+arrows to move
      `);
    });

    test("target not found (elm-watch options)", async () => {
      modifyUrl((url) => {
        url.searchParams.set("targetName", "nope");
      });

      const { onlyExpandedRenders } = await run({
        fixture: "single",
        args: ["Main"],
        scripts: ["Main.js"],
        useElmWatchFunction: true,
        init: failInit,
        onIdle: () => "Stop",
      });

      expect(onlyExpandedRenders).toMatchInlineSnapshot(`
        ▲ ❌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Close elm-watch]
        ❌ Main Unexpected error · 13:10:05
        I ran into an unexpected error! This is the error message:
        The compiled JavaScript code running in the browser says it is for this target:

        nope

        But I can't find that target in the elm-watch options!

        These targets are available in the elm-watch options:

        Main

        Maybe this target used to exist in the elm-watch options, but you removed or changed it?
        If so, try reloading the page.
        Drag emoji or press shift+arrows to move
      `);
    });

    test("change target name", async () => {
      const fixture = "change-target-name";
      const dir = fixtureDir(fixture);
      const elmWatchJsonPath = path.join(dir, "elm-watch.json");
      const elmWatchJsonTemplatePath = path.join(
        dir,
        "elm-watch.template.json",
      );
      const elmWatchJsonString = fs.readFileSync(
        elmWatchJsonTemplatePath,
        "utf8",
      );
      fs.writeFileSync(elmWatchJsonPath, elmWatchJsonString);

      const { renders } = await run({
        fixture,
        scripts: ["Main.js"],
        isTTY: false,
        init: (node) => {
          try {
            window.Elm?.["Main"]?.init({ node });
          } catch {
            // Ignore elm-watch proxy “error” on reload.
          }
        },
        onIdle: ({ idle }) => {
          switch (idle) {
            case 1:
              fs.writeFileSync(
                elmWatchJsonPath,
                elmWatchJsonString.replace("Main", "Renamed"),
              );
              return "KeepGoing";
            case 2:
              expandUi();
              window.__ELM_WATCH.RELOAD_PAGE(undefined);
              return "KeepGoing";
            default:
              return "Stop";
          }
        },
      });

      expect(renders).toMatchInlineSnapshot(`
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ ✅
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▲ ❌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Close elm-watch]
        ❌ Main Unexpected error · 13:10:05
        I ran into an unexpected error! This is the error message:
        The compiled JavaScript code running in the browser says it is for this target:

        Main

        But I can't find that target in elm-watch.json!

        These targets are available in elm-watch.json:

        Renamed

        Maybe this target used to exist in elm-watch.json, but you removed or changed it?
        If so, try reloading the page.
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ ✅
      `);
    });

    test("target disabled", async () => {
      modifyUrl((url) => {
        url.searchParams.set("targetName", "Html");
      });

      const { onlyExpandedRenders } = await run({
        fixture: "basic",
        args: ["TargetDisabled"],
        scripts: ["TargetDisabled.js"],
        init: failInit,
        onIdle: () => "Stop",
      });

      expect(onlyExpandedRenders).toMatchInlineSnapshot(`
        ▲ ❌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Close elm-watch]
        ❌ TargetDisabled Unexpected error · 13:10:05
        I ran into an unexpected error! This is the error message:
        The compiled JavaScript code running in the browser says it is for this target:

        Html

        That target does exist in elm-watch.json, but isn't enabled.

        These targets are enabled via CLI arguments:

        TargetDisabled

        These targets exist in elm-watch.json but aren't enabled:

        Html
        Worker
        Removed
        Readonly
        InjectError
        BadUrl
        ParamsDecodeError
        WrongVersion
        WrongToken
        HostOrOriginNotAllowed
        ProtocolError
        SendBadJson
        Reconnect
        HttpCaching
        "Esc\\apes"

        If you want to have this target compiled, restart elm-watch either with more CLI arguments or no CLI arguments at all!
        Drag emoji or press shift+arrows to move
      `);
    });

    test("send bad json", async () => {
      let first = true;

      class TestWebSocket extends WebSocket {
        override send(message: string): void {
          if (first) {
            super.send(JSON.stringify({ tag: "Nope" }));
            first = false;
          } else {
            super.send(message);
          }
        }
      }

      window.WebSocket = TestWebSocket;

      const { onlyExpandedRenders } = await run({
        fixture: "basic",
        args: ["SendBadJson"],
        scripts: ["SendBadJson.js"],
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: ({ idle }) => {
          switch (idle) {
            case 1:
              switchCompilationMode("optimize");
              return "KeepGoing";
            default:
              return "Stop";
          }
        },
      });

      expect(onlyExpandedRenders).toMatchInlineSnapshot(`
        ▲ ✅
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        ✅ SendBadJson Successfully compiled · 13:10:05
        Compilation mode for SendBadJson
        ◯ (disabled) Debug
        ◉ Standard
        ◯ Optimize
        The Elm debugger isn't supported by \`Html\` programs.
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ ⏳🚀
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        ⏳ SendBadJson Waiting for compilation · 13:10:05
        Compilation mode for SendBadJson
        ◯ (disabled) Debug
        ◯ (disabled) Standard
        ◉ (disabled) Optimize
        The Elm debugger isn't supported by \`Html\` programs.
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ ❌🚀
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Close elm-watch]
        ❌ SendBadJson Unexpected error · 13:10:05
        I ran into an unexpected error! This is the error message:
        The compiled JavaScript code running in the browser seems to have sent a message that the web socket server cannot recognize!

        At root["tag"]:
        Expected one of these tags:
         "ChangedCompilationMode",
         "ChoseEditor",
         "FocusedTab",
         "PressedOpenEditor"
        Got: "Nope"

        The web socket code I generate is supposed to always send correct messages, so something is up here.
        Drag emoji or press shift+arrows to move
      `);
    });

    test("reconnect a few times", async () => {
      let i = 0;
      modifyUrl((url) => {
        i++;
        if (i <= 2) {
          url.port = "65252"; // Hopefully unused port.
        }
      });

      const { renders } = await run({
        fixture: "basic",
        args: ["Reconnect"],
        scripts: ["Reconnect.js"],
        expandUiImmediately: true,
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: () => "Stop",
      });

      expect(renders).toMatchInlineSnapshot(`
        ▼ 🔌
        ================================================================================
        ▲ 🔌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        🔌 Reconnect Connecting · 13:10:05
        Attempt 1.
        Connecting now…
        [Connect now] (disabled)
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ 🔌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        🔌 Reconnect Connecting · 13:10:05
        Attempt 1 failed.
        Trying again after 1.01 seconds.
        [Connect now]
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ 🔌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        🔌 Reconnect Connecting · 13:10:05
        Attempt 2.
        Trying again now…
        [Connect now] (disabled)
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ 🔌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        🔌 Reconnect Connecting · 13:10:05
        Attempt 2 failed.
        Trying again after 1.04 seconds.
        [Connect now]
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ 🔌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        🔌 Reconnect Connecting · 13:10:05
        Attempt 3.
        Trying again now…
        [Connect now] (disabled)
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ ⏳
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        ⏳ Reconnect Waiting for compilation · 13:10:05
        Compilation mode for Reconnect
        ◯ (disabled) Debug
        ◯ (disabled) Standard
        ◯ (disabled) Optimize
        The Elm debugger isn't available at this point.
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ ⏳
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        ⏳ Reconnect Waiting for compilation · 13:10:05
        Compilation mode for Reconnect
        ◯ (disabled) Debug
        ◉ (disabled) Standard
        ◯ (disabled) Optimize
        The Elm debugger isn't available at this point.
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▼ 🔌
        ================================================================================
        ▲ 🔌
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        🔌 Reconnect Connecting · 13:10:05
        Attempt 1.
        Connecting now…
        [Connect now] (disabled)
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ ⏳
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        ⏳ Reconnect Waiting for compilation · 13:10:05
        Compilation mode for Reconnect
        ◯ (disabled) Debug
        ◉ (disabled) Standard
        ◯ (disabled) Optimize
        The Elm debugger isn't supported by \`Html\` programs.
        Drag emoji or press shift+arrows to move
        ================================================================================
        ▲ ✅
        --------------------------------------------------------------------------------
        elm-watch %VERSION%
        [Hide until reload or error]
        [Close elm-watch]
        ✅ Reconnect Successfully compiled · 13:10:05
        Compilation mode for Reconnect
        ◯ (disabled) Debug
        ◉ Standard
        ◯ Optimize
        The Elm debugger isn't supported by \`Html\` programs.
        Drag emoji or press shift+arrows to move
      `);
    });

    test("outdated timestamp", async () => {
      modifyUrl((url) => {
        url.searchParams.set("elmCompiledTimestamp", "0");
      });

      const { terminal, renders } = await run({
        fixture: "basic",
        args: ["Html"],
        scripts: ["Html.js"],
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: () => "Stop",
      });

      expect(terminal).toMatchInlineSnapshot(`
        ✅ Html⧙                                           1.23 s E ¦  55 ms W |   9 ms I⧘
        🌐 http://localhost:59123

        ✅ ⧙13:10:05⧘ Compiled in ⧙123 ms⧘   ⧙web socket connected: Html⧘
      `);

      expect(renders).toMatchInlineSnapshot(`
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ ✅
      `);
    });
  });

  describe("web socket lifecycle", () => {
    const originalWebSocket = WebSocket;
    // oxlint-disable-next-line no-console
    const originalConsoleError = console.error;
    let webSockets: Array<WebSocket> = [];
    let webSocketCreatedTimes: Array<number> = [];
    let failConnectionIndex: number | undefined = undefined;
    let sentMessages: Array<string> = [];
    let consoleErrors: Array<string> = [];

    afterEach(() => {
      window.WebSocket = originalWebSocket;
      // oxlint-disable-next-line no-console
      console.error = originalConsoleError;
      webSockets = [];
      webSocketCreatedTimes = [];
      failConnectionIndex = undefined;
      sentMessages = [];
      consoleErrors = [];
    });

    function setupTestWebSocket(
      options: { failConnectionIndex?: number } = {},
    ): void {
      ({ failConnectionIndex } = options);

      class TestWebSocket extends WebSocket {
        constructor(url: URL | string) {
          const actualUrl = new URL(url);
          if (webSockets.length === failConnectionIndex) {
            actualUrl.port = "65252"; // Hopefully unused port.
          }
          super(actualUrl);
          webSockets.push(this);
          webSocketCreatedTimes.push(Date.now());
        }

        override send(message: string): void {
          sentMessages.push(message);
          super.send(message);
        }
      }

      window.WebSocket = TestWebSocket;

      // oxlint-disable-next-line no-console
      console.error = (...args: Array<unknown>) => {
        // For example “elm-watch: Failed to send WebSocket message”.
        consoleErrors.push(args.map(String).join(" "));
      };
    }

    function getLastWebSocket(): WebSocket {
      const webSocket = webSockets.at(-1);
      if (webSocket === undefined) {
        throw new Error("No WebSocket!");
      }
      return webSocket;
    }

    async function closeAndWait(webSocket: WebSocket): Promise<void> {
      await new Promise((resolve) => {
        webSocket.addEventListener("close", resolve, { once: true });
        webSocket.close();
      });
    }

    function focus(): void {
      window.dispatchEvent(new CustomEvent("focus", { detail: "Reconnect" }));
    }

    test("window listeners work even if the first connection failed", async () => {
      // The page is reloaded once after the first compilation (index 0). Fail
      // the first connection after that reload.
      setupTestWebSocket({ failConnectionIndex: 1 });

      await run({
        fixture: "basic",
        args: ["Reconnect"],
        scripts: ["Reconnect.js"],
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: async () => {
          const acknowledged = new Promise((resolve) => {
            getLastWebSocket().addEventListener("message", resolve, {
              once: true,
            });
          });
          focus();
          // Don’t wait forever if `FocusedTab` was never sent.
          await Promise.race([acknowledged, wait(1000)]);
          return "Stop" as const;
        },
      });

      // Connection before page reload + failed connection + reconnection.
      expect(webSockets).toHaveLength(3);
      expect(sentMessages).toStrictEqual([
        JSON.stringify({ tag: "FocusedTab" }),
      ]);
      expect(consoleErrors).toStrictEqual([]);
    });

    test("web sockets are never reported closed too soon after being created", async () => {
      setupTestWebSocket();
      const minCloseMs = 200;
      let closeStartTime = 0;
      let numWebSocketsBefore = 0;

      await run({
        fixture: "basic",
        args: ["Reconnect"],
        scripts: ["Reconnect.js"],
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: async ({ idle }) => {
          switch (idle) {
            case 1:
              window.__ELM_WATCH.MIN_CLOSE_MS = minCloseMs;
              numWebSocketsBefore = webSockets.length;
              // The first reconnect fails, the second succeeds.
              failConnectionIndex = numWebSocketsBefore;
              // Make sure the current web socket is old enough.
              await wait(minCloseMs);
              closeStartTime = Date.now();
              await closeAndWait(getLastWebSocket());
              return "KeepGoing";
            default:
              return "Stop";
          }
        },
      });

      expect(webSockets).toHaveLength(numWebSocketsBefore + 2);
      const [failedTime = 0, succeededTime = 0] =
        webSocketCreatedTimes.slice(numWebSocketsBefore);
      // A connection that has been open for a while is reported closed right
      // away, and then we reconnect right away.
      expect(failedTime - closeStartTime).toBeLessThan(minCloseMs);
      // A connection attempt that fails is reported after the minimum time.
      // (Allow timers to fire a millisecond “early” according to `Date`.)
      expect(succeededTime - failedTime).toBeGreaterThanOrEqual(minCloseMs - 1);
    });

    test("going away closes wait before reconnecting", async () => {
      setupTestWebSocket();
      const goingAwayDelayMs = 200;
      let closeTime = 0;
      let numWebSocketsBefore = 0;

      await run({
        fixture: "basic",
        args: ["Reconnect"],
        scripts: ["Reconnect.js"],
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: ({ idle }) => {
          switch (idle) {
            case 1:
              window.__ELM_WATCH.GOING_AWAY_DELAY_MS = goingAwayDelayMs;
              numWebSocketsBefore = webSockets.length;
              closeTime = Date.now();
              // Like Firefox when navigating away from the page. (Pages can’t
              // close web sockets with code 1001 themselves.)
              getLastWebSocket().dispatchEvent(
                new CloseEvent("close", { code: 1001 }),
              );
              return "KeepGoing";
            default:
              return "Stop";
          }
        },
      });

      expect(webSockets).toHaveLength(numWebSocketsBefore + 1);
      const [reconnectTime = 0] =
        webSocketCreatedTimes.slice(numWebSocketsBefore);
      // (Allow timers to fire a millisecond “early” according to `Date`.)
      expect(reconnectTime - closeTime).toBeGreaterThanOrEqual(
        goingAwayDelayMs - 1,
      );
    });

    test("the error overlay stays visible while reconnecting", async () => {
      setupTestWebSocket();
      const inputPath = path.join(fixtureDir("basic"), "src", "HtmlMain.elm");
      const visibility: Array<boolean> = [];
      const clickableLocations: Array<boolean> = [];
      const hasClickableLocation = (): boolean =>
        document
          .getElementById("elm-watch2")
          ?.shadowRoot?.querySelector(
            `[data-test-id="Overlay"] .errorLocationButton`,
          ) instanceof HTMLButtonElement;

      await run({
        fixture: "basic",
        args: ["Reconnect"],
        scripts: ["Reconnect.js"],
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: async ({ idle }) => {
          switch (idle) {
            case 1:
              fs.appendFileSync(inputPath, "\nbroken =\n");
              return "KeepGoing";
            case 2: {
              visibility.push(isOverlayVisible());
              clickableLocations.push(hasClickableLocation());
              // Record the visibility after every render from now on: Losing
              // the connection, reconnecting and getting the errors again.
              const { ON_RENDER } = window.__ELM_WATCH;
              window.__ELM_WATCH.ON_RENDER = (targetName) => {
                ON_RENDER(targetName);
                visibility.push(isOverlayVisible());
              };
              await closeAndWait(getLastWebSocket());
              // Without a connection, error locations can’t be opened.
              clickableLocations.push(hasClickableLocation());
              return "KeepGoing";
            }
            default:
              clickableLocations.push(hasClickableLocation());
              return "Stop";
          }
        },
      });

      expect(visibility.length).toBeGreaterThan(2);
      expect(visibility.every((visible) => visible)).toBe(true);
      expect(clickableLocations).toStrictEqual([true, false, true]);
    });

    test("external error locations can only be opened while connected", async () => {
      setupTestWebSocket();
      const errors = createErrorReporter();
      errors.set("codegen", [
        {
          message: "Bad JSON",
          location: { file: "translations.json", line: 3 },
        },
      ]);
      const clickableLocations: Array<boolean> = [];
      const hasClickableLocation = (): boolean =>
        document
          .getElementById("elm-watch2")
          ?.shadowRoot?.querySelector(
            `[data-test-id="Overlay"] .errorLocationButton`,
          ) instanceof HTMLButtonElement;

      await run({
        fixture: "basic",
        args: ["Reconnect"],
        scripts: ["Reconnect.js"],
        useElmWatchFunction: { errors },
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: async ({ idle }) => {
          switch (idle) {
            case 1:
              clickableLocations.push(hasClickableLocation());
              await closeAndWait(getLastWebSocket());
              clickableLocations.push(hasClickableLocation());
              return "KeepGoing";
            default:
              clickableLocations.push(hasClickableLocation());
              return "Stop";
          }
        },
      });

      expect(clickableLocations).toStrictEqual([true, false, true]);
    });

    test("events from previous web sockets are ignored", async () => {
      setupTestWebSocket();
      let oldWebSocket: WebSocket | undefined = undefined;
      let numWebSocketsBefore = 0;

      const { renders } = await run({
        fixture: "basic",
        args: ["Reconnect"],
        scripts: ["Reconnect.js"],
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: async ({ idle }) => {
          switch (idle) {
            case 1:
              oldWebSocket = getLastWebSocket();
              numWebSocketsBefore = webSockets.length;
              await closeAndWait(oldWebSocket);
              return "KeepGoing";
            default:
              if (oldWebSocket === undefined) {
                throw new Error("Expected an old WebSocket!");
              }
              // Simulate late events from the previous, closed, web socket.
              // They used to make the client reconnect again (leaving the
              // current web socket open) and handle messages twice.
              oldWebSocket.dispatchEvent(
                new MessageEvent("message", { data: "not json" }),
              );
              oldWebSocket.dispatchEvent(new Event("error"));
              oldWebSocket.dispatchEvent(new Event("close"));
              // The client handles these right away. Give it a frame to render.
              await waitOneFrame();
              return "Stop";
          }
        },
      });

      expect(webSockets).toHaveLength(numWebSocketsBefore + 1);
      expect(renders).toMatchInlineSnapshot(`
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ ✅
        ================================================================================
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ ✅
      `);
    });

    test("focus while connecting does not close the new connection", async () => {
      setupTestWebSocket();
      let numWebSocketsBefore = 0;

      const { renders } = await run({
        fixture: "basic",
        args: ["Reconnect"],
        scripts: ["Reconnect.js"],
        init: (node) => {
          window.Elm?.["HtmlMain"]?.init({ node });
        },
        onIdle: async ({ idle }) => {
          switch (idle) {
            case 1:
              numWebSocketsBefore = webSockets.length;
              // Like on iOS: The web socket closes while the phone is locked.
              await closeAndWait(getLastWebSocket());
              // When unlocking, "visibilitychange" triggers an immediate
              // reconnect, quickly followed by "focus".
              window.dispatchEvent(new Event("visibilitychange"));
              focus();
              return "KeepGoing";
            default:
              // The new web socket used to be closed due to a missing
              // `FocusedTabAcknowledged`. That timeout only starts when
              // `FocusedTab` is sent, which `sentMessages` below checks.
              return "Stop";
          }
        },
      });

      expect(webSockets).toHaveLength(numWebSocketsBefore + 1);
      expect(sentMessages).toStrictEqual([]);
      expect(consoleErrors).toStrictEqual([]);
      expect(renders).toMatchInlineSnapshot(`
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ ✅
        ================================================================================
        ▼ 🔌
        ================================================================================
        ▼ ⏳
        ================================================================================
        ▼ ✅
      `);
    });
  });
});

// Connects, sends something the server’s `ws` emits an error for, and resolves
// with the close code.
async function sendBadData(
  url: string,
  send: (webSocket: NodeWebSocket) => void,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const webSocket = new NodeWebSocket(url);
    webSocket.on("open", () => {
      send(webSocket);
    });
    webSocket.on("close", (code) => {
      resolve(code);
    });
    webSocket.on("error", reject);
  });
}

async function connectRejectedNodeWebSocket(
  url: string,
  headers: Record<string, string>,
): Promise<number | undefined> {
  return new Promise((resolve, reject) => {
    const webSocket = new NodeWebSocket(url, { headers });
    webSocket.on("open", () => {
      webSocket.close();
      reject(new Error(`Expected the connection to be rejected: ${url}`));
    });
    webSocket.on("unexpected-response", (_request, response) => {
      resolve(response.statusCode);
    });
    webSocket.on("error", reject);
  });
}
