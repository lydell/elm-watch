import * as fs from "fs";
import * as http from "http";
import * as net from "net";
import { setTimeout } from "node:timers/promises";
import * as os from "os";
import * as path from "path";
import { describe, expect, test, vi } from "vitest";
import WebSocket from "ws";

import { AllowedHost } from "../src/AllowedHosts.ts";
import {
  type OutputRequest,
  DevServer,
  type DevServerMsg,
  type DevServerOptions,
} from "../src/DevServer.ts";
import { markAsHost } from "../src/Host.ts";
import { markAsPort } from "../src/Port.ts";
import {
  markAsAbsolutePath,
  markAsStaticFilesDir,
  markAsWebSocketToken,
  type TargetName,
} from "../src/Types.ts";
import { stringSnapshotSerializer } from "./Helpers.ts";

expect.addSnapshotSerializer(stringSnapshotSerializer);

const TOKEN = "token";

const OPTIONS: DevServerOptions = {
  createServer: ({ onRequest, onUpgrade }) =>
    http.createServer(onRequest).on("upgrade", onUpgrade),
  portChoice: { tag: "NoPort" },
  host: markAsHost("127.0.0.1"),
  staticFilesDirectory: undefined,
  webSocketToken: markAsWebSocketToken(TOKEN),
  allowedHosts: [],
  configSource: { tag: "Options" },
};

async function withServer(
  allowedHosts: Array<string>,
  f: (helpers: {
    get: (headers: http.OutgoingHttpHeaders) => Promise<string>;
    connect: (
      headers: http.OutgoingHttpHeaders,
      urlPath?: string,
      token?: string,
    ) => Promise<string>;
    rejections: Array<unknown>;
    port: number;
  }) => Promise<void>,
): Promise<void> {
  const server = new DevServer({
    ...OPTIONS,
    allowedHosts: allowedHosts.map((host) => {
      const result = AllowedHost.decoder(host);
      if (result.tag === "DecoderError") {
        throw new Error(`Invalid allowed host: ${host}`);
      }
      return result.value;
    }),
  });
  const rejections: Array<unknown> = [];
  server.setDispatch((msg: DevServerMsg) => {
    switch (msg.tag) {
      case "WebSocketConnectionRejected":
        rejections.push(msg);
        return;
      case "WebSocketConnected":
        msg.connection.webSocket.close();
        return;
      default:
        return;
    }
  });
  await server.listening;
  const { port } = server;

  const get = (headers: http.OutgoingHttpHeaders): Promise<string> =>
    new Promise((resolve, reject) => {
      http
        .get({ port, headers, agent: false }, (response) => {
          let body = "";
          response.on("data", (chunk: Buffer) => {
            body += chunk.toString();
          });
          response.on("end", () => {
            const h1 = /<h1>([^<]*)<\/h1>/.exec(body)?.[1] ?? "(no h1)";
            resolve(`${response.statusCode ?? "(no status)"} ${h1}`);
          });
        })
        .on("error", reject);
    });

  const connect = (
    headers: http.OutgoingHttpHeaders,
    urlPath = "/elm-watch",
    token = TOKEN,
  ): Promise<string> =>
    new Promise((resolve, reject) => {
      const webSocket = new WebSocket(
        `ws://127.0.0.1:${port}${urlPath}?webSocketToken=${token}`,
        { headers },
      );
      webSocket.on("open", () => {
        webSocket.close();
        resolve("open");
      });
      webSocket.on("unexpected-response", (_request, response) => {
        resolve(
          `${response.statusCode ?? "(no status)"} ${String(response.headers["x-reason"])}`,
        );
      });
      webSocket.on("error", reject);
    });

  try {
    await f({ get, connect, rejections, port });
  } finally {
    await server.close();
  }
}

describe("DevServer", () => {
  test("HTTP requests: Host header", async () => {
    await withServer(["dev.example.com"], async ({ get }) => {
      expect(await get({})).toMatchInlineSnapshot(
        `200 Enable elm-watch static file server?`,
      );
      expect(await get({ Host: "localhost:1234" })).toMatchInlineSnapshot(
        `200 Enable elm-watch static file server?`,
      );
      expect(await get({ Host: "my-macbook.local" })).toMatchInlineSnapshot(
        `200 Enable elm-watch static file server?`,
      );
      expect(await get({ Host: "dev.example.com" })).toMatchInlineSnapshot(
        `200 Enable elm-watch static file server?`,
      );
      expect(await get({ Host: "evil.com:1234" })).toMatchInlineSnapshot(
        `403 Host not allowed`,
      );
      expect(await get({ Host: "evil.com/" })).toMatchInlineSnapshot(
        `403 Invalid Host header`,
      );
    });
  });

  test("isAllowedHost for custom request handlers", async () => {
    let isAllowedHost:
      | ((request: http.IncomingMessage) => boolean)
      | undefined = undefined;
    const server = new DevServer({
      ...OPTIONS,
      createServer: ({
        onRequest,
        onUpgrade,
        isAllowedHost: givenIsAllowedHost,
      }) => {
        isAllowedHost = givenIsAllowedHost;
        return http.createServer(onRequest).on("upgrade", onUpgrade);
      },
    });
    server.setDispatch(() => {
      // Do nothing.
    });
    await server.listening;
    await server.close();

    const check = (host: string | undefined): boolean | undefined => {
      const request = new http.IncomingMessage(new net.Socket());
      request.headers.host = host;
      return isAllowedHost?.(request);
    };
    expect(check("localhost:1234")).toBe(true);
    expect(check("127.0.0.1")).toBe(true);
    expect(check("evil.com")).toBe(false);
    expect(check(undefined)).toBe(false);
  });

  test("WebSocket: Host and Origin headers", async () => {
    await withServer(["dev.example.com"], async ({ connect, rejections }) => {
      expect(await connect({})).toMatchInlineSnapshot(`open`);
      expect(
        await connect({
          Host: "localhost:8000",
          Origin: "http://localhost:3000",
        }),
      ).toMatchInlineSnapshot(`open`);
      expect(
        await connect({
          Host: "127.0.0.1:8000",
          Origin: "https://dev.example.com",
        }),
      ).toMatchInlineSnapshot(`open`);
      expect(rejections).toStrictEqual([]);

      expect(
        await connect({
          Host: "evil.com:8000",
          Origin: "http://evil.com:8000",
        }),
      ).toMatchInlineSnapshot(`403 Host not allowed`);
      expect(
        await connect({ Host: "localhost:8000", Origin: "https://evil.com" }),
      ).toMatchInlineSnapshot(`403 Origin not allowed`);
      expect(
        await connect({ Host: "localhost:8000", Origin: "not a url" }),
      ).toMatchInlineSnapshot(`403 Origin not allowed`);
      // file:// pages and sandboxed iframes.
      expect(
        await connect({ Host: "localhost:8000", Origin: "null" }),
      ).toMatchInlineSnapshot(`403 Origin not allowed`);

      expect(rejections).toMatchInlineSnapshot(`
        [
          {
            origin: http://evil.com:8000,
            reason: {
              rejectedHost: {
                hostname: evil.com,
                tag: NotAllowed,
              },
              tag: HostNotAllowed,
            },
            tag: WebSocketConnectionRejected,
          },
          {
            origin: https://evil.com,
            reason: {
              rejectedOrigin: {
                hostname: evil.com,
                tag: NotAllowed,
              },
              tag: OriginNotAllowed,
            },
            tag: WebSocketConnectionRejected,
          },
          {
            origin: not a url,
            reason: {
              rejectedOrigin: {
                tag: Invalid,
                value: not a url,
              },
              tag: OriginNotAllowed,
            },
            tag: WebSocketConnectionRejected,
          },
          {
            origin: null,
            reason: {
              rejectedOrigin: {
                tag: NullOrigin,
              },
              tag: OriginNotAllowed,
            },
            tag: WebSocketConnectionRejected,
          },
        ]
      `);
    });
  });

  test("WebSocket: URL path", async () => {
    await withServer([], async ({ connect, rejections }) => {
      expect(await connect({}, "/elm-watch")).toMatchInlineSnapshot(`open`);
      // The client adds a random path segment, to avoid Firefox’s delays after
      // failed connections.
      expect(await connect({}, "/elm-watch/123456")).toMatchInlineSnapshot(
        `open`,
      );
      expect(rejections).toStrictEqual([]);

      expect(await connect({}, "/elm-watch/")).toMatchInlineSnapshot(
        `404 Invalid URL`,
      );
      expect(await connect({}, "/elm-watch/abc")).toMatchInlineSnapshot(
        `404 Invalid URL`,
      );
      expect(await connect({}, "/elm-watch/1/2")).toMatchInlineSnapshot(
        `404 Invalid URL`,
      );
      expect(await connect({}, "/elm-watchx")).toMatchInlineSnapshot(
        `404 Invalid URL`,
      );
      expect(await connect({}, "/nope")).toMatchInlineSnapshot(
        `404 Invalid URL`,
      );
      expect(rejections).toHaveLength(5);
    });
  });

  test("WebSocket: token", async () => {
    await withServer([], async ({ connect, rejections }) => {
      expect(await connect({}, "/elm-watch", "wrong")).toMatchInlineSnapshot(
        `403 Invalid token`,
      );
      expect(await connect({}, "/elm-watch", "")).toMatchInlineSnapshot(
        `403 Invalid token`,
      );
      expect(rejections).toHaveLength(2);
    });
  });

  // Clients based on undici (such as Node.js’ global WebSocket, and jsdom)
  // follow the fetch spec and re-send the handshake once after a 401
  // Unauthorized (to add credentials from the URL – even if there are none).
  // Browsers don’t. A 403 Forbidden makes every client try just once, so the
  // rejection isn’t printed twice.
  test("WebSocket: wrong token rejects Node.js’ global WebSocket just once", async () => {
    await withServer([], async ({ rejections, port }) => {
      await new Promise<void>((resolve) => {
        const webSocket = new globalThis.WebSocket(
          `ws://127.0.0.1:${port}/elm-watch?webSocketToken=wrong`,
        );
        webSocket.addEventListener("close", () => {
          resolve();
        });
      });
      expect(rejections).toHaveLength(1);
    });
  });

  test("a web socket connecting in the same millisecond as another still gets a higher priority", async () => {
    // Freeze the clock, so that both web sockets connect in the same millisecond.
    vi.useFakeTimers({ toFake: ["Date"] });
    const server = new DevServer(OPTIONS);
    const priorities: Array<number> = [];
    server.setDispatch((msg) => {
      if (msg.tag === "WebSocketConnected") {
        priorities.push(msg.connection.priority);
        msg.connection.webSocket.close();
      }
    });
    try {
      await server.listening;
      for (let i = 0; i < 2; i++) {
        await new Promise<void>((resolve, reject) => {
          const webSocket = new WebSocket(
            `ws://127.0.0.1:${server.port}/elm-watch?webSocketToken=${TOKEN}`,
          );
          webSocket.on("close", () => {
            resolve();
          });
          webSocket.on("error", reject);
        });
      }
      expect(priorities).toHaveLength(2);
      expect(priorities[1]).toBeGreaterThan(priorities[0] ?? Infinity);
    } finally {
      vi.useRealTimers();
      await server.close();
    }
  });

  test("messages received while dispatch is unset are queued and replayed", async () => {
    const server = new DevServer(OPTIONS);

    const log: Array<string> = [];
    const describeMsg = (msg: DevServerMsg): string =>
      msg.tag === "WebSocketMessageReceived"
        ? `${msg.tag} ${(msg.data as Buffer).toString()}`
        : msg.tag;
    const record =
      (name: string) =>
      (msg: DevServerMsg): void => {
        log.push(`${name}: ${describeMsg(msg)}`);
      };

    // Spy on the queueing, to know when messages have arrived.
    let numQueued = 0;
    const originalDispatchToQueue = server.dispatchToQueue;
    server.dispatchToQueue = (msg) => {
      numQueued++;
      originalDispatchToQueue(msg);
    };
    const waitForQueued = (n: number): Promise<void> =>
      vi.waitFor(() => {
        expect(numQueued).toBe(n);
      });

    server.setDispatch(record("A"));
    await server.listening;
    server.unsetDispatch();

    const webSocket = new WebSocket(
      `ws://127.0.0.1:${server.port}/elm-watch?webSocketToken=${TOKEN}`,
    );
    try {
      await new Promise<void>((resolve, reject) => {
        webSocket.on("open", () => {
          resolve();
        });
        webSocket.on("error", reject);
      });
      webSocket.send("one");
      webSocket.send("two");
      await waitForQueued(3);
      expect(log).toStrictEqual([]);

      // Replayed in a microtask, not during `setDispatch`.
      server.setDispatch(record("B"));
      expect(log).toStrictEqual([]);
      await setTimeout(0);
      expect(log).toStrictEqual([
        "B: WebSocketConnected",
        "B: WebSocketMessageReceived one",
        "B: WebSocketMessageReceived two",
      ]);

      // If dispatch is unset again before the replay, the messages are queued
      // again (not lost), and replayed on the next `setDispatch`.
      log.length = 0;
      server.unsetDispatch();
      webSocket.send("three");
      await waitForQueued(4);
      server.setDispatch(record("C"));
      server.unsetDispatch();
      await setTimeout(0);
      expect(log).toStrictEqual([]);
      server.setDispatch(record("D"));
      await setTimeout(0);
      expect(log).toStrictEqual(["D: WebSocketMessageReceived three"]);

      // The queue is cleared after replaying.
      server.setDispatch(record("E"));
      await setTimeout(0);
      expect(log).toStrictEqual(["D: WebSocketMessageReceived three"]);
    } finally {
      webSocket.close();
      await server.close();
    }
  });

  test("output requests are kept track of until responded to or given up on", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "elm-watch-requests-"));
    fs.writeFileSync(path.join(dir, "Main.js"), "on disk");
    fs.writeFileSync(path.join(dir, "other.js"), "other");
    const server = new DevServer({
      ...OPTIONS,
      staticFilesDirectory: markAsStaticFilesDir(markAsAbsolutePath(dir)),
    });
    server.setResolveOutput((absolutePath) =>
      path.basename(absolutePath) === "Main.js"
        ? ("Main" as TargetName)
        : undefined,
    );
    const received: Array<OutputRequest> = [];
    server.setDispatch((msg) => {
      if (msg.tag === "OutputRequested") {
        received.push(msg.outputRequest);
      }
    });
    await server.listening;

    const request = (
      urlPath: string,
    ): { response: Promise<string>; abort: () => void } => {
      const clientRequest = http.get({
        port: server.port,
        path: urlPath,
        agent: false,
      });
      const response = new Promise<string>((resolve, reject) => {
        clientRequest.on("response", (incoming) => {
          let body = "";
          incoming.on("data", (chunk: Buffer) => {
            body += chunk.toString();
          });
          incoming.on("end", () => {
            resolve(body);
          });
        });
        clientRequest.on("error", reject);
      });
      return {
        response,
        abort: () => {
          response.catch(() => {
            // Expected.
          });
          clientRequest.destroy();
        },
      };
    };

    try {
      // Other files are served right away.
      expect(await request("/other.js").response).toBe("other");
      expect(received).toStrictEqual([]);

      // Responded to.
      const first = request("/Main.js");
      await vi.waitFor(() => {
        expect(received).toHaveLength(1);
      });
      expect(Array.from(server.getOutputRequests())).toStrictEqual(received);
      received[0]?.serveJavaScript("compiled");
      expect(server.getOutputRequests().size).toBe(0);
      expect(await first.response).toBe("compiled");

      const second = request("/Main.js");
      await vi.waitFor(() => {
        expect(received).toHaveLength(2);
      });
      received[1]?.serveFile();
      expect(server.getOutputRequests().size).toBe(0);
      expect(await second.response).toBe("on disk");

      // Given up on.
      const third = request("/Main.js");
      await vi.waitFor(() => {
        expect(received).toHaveLength(3);
      });
      expect(server.getOutputRequests().size).toBe(1);
      third.abort();
      await vi.waitFor(() => {
        expect(server.getOutputRequests().size).toBe(0);
      });
    } finally {
      await server.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  describe("port conflicts", () => {
    async function listenOther(host: string | undefined): Promise<http.Server> {
      const server = http.createServer();
      await new Promise<void>((resolve) => {
        server.listen(0, host, resolve);
      });
      return server;
    }

    async function closeServer(server: http.Server): Promise<void> {
      await new Promise((resolve) => {
        server.close(resolve);
      });
    }

    function createServer(port: number): DevServer {
      return new DevServer({
        ...OPTIONS,
        portChoice: {
          tag: "PortFromConfig",
          port: markAsPort(port),
          persistedPort: undefined,
        },
      });
    }

    // On macOS, listening on 127.0.0.1 succeeds even if another program
    // listens on the same port on `::`, 0.0.0.0 or ::1. We still want to
    // report a port conflict in those cases.
    for (const otherHost of [undefined, "::", "0.0.0.0", "127.0.0.1", "::1"]) {
      test(`other program listening on ${otherHost ?? "(default)"}`, async () => {
        const other = await listenOther(otherHost);
        const { port } = other.address() as net.AddressInfo;
        const server = createServer(port);
        const result = await new Promise<string>((resolve, reject) => {
          server.setDispatch((msg) => {
            resolve(msg.tag === "DevServerError" ? msg.error.tag : msg.tag);
          });
          server.listening
            .then(() => {
              resolve("Listening");
            })
            .catch(reject);
        });
        await server.close();
        await closeServer(other);
        expect(result).toBe("PortConflict");
      });
    }

    test("closing while checking the port", async () => {
      const temporary = await listenOther("127.0.0.1");
      const { port } = temporary.address() as net.AddressInfo;
      await closeServer(temporary);

      const server = createServer(port);
      await server.close();
      // Give the port check time to finish.
      await setTimeout(100);

      // The port should not have been taken after closing.
      const again = http.createServer();
      await expect(
        new Promise<void>((resolve, reject) => {
          again.once("error", reject);
          again.listen(port, "127.0.0.1", resolve);
        }),
      ).resolves.toBeUndefined();
      await closeServer(again);
    });
  });
});
