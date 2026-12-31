import { createRequire } from "node:module";

// Copied from:
// https://github.com/vitest-dev/vitest/issues/4043#issuecomment-2383567554

// JSDom + Vitest don't play well with each other. Long story short - default
// TextEncoder produces Uint8Array objects that are _different_ from the global
// Uint8Array objects, so some functions that compare their types explode.
// https://github.com/vitest-dev/vitest/issues/4043#issuecomment-1905172846
class ESBuildAndJSDOMCompatibleTextEncoder extends TextEncoder {
  constructor() {
    super();
  }

  override encode(input: string): Uint8Array<ArrayBuffer> {
    if (typeof input !== "string") {
      throw new TypeError("`input` must be a string");
    }

    const decodedURI = decodeURIComponent(encodeURIComponent(input));
    const arr = new Uint8Array(decodedURI.length);
    const chars = decodedURI.split("");
    for (let i = 0; i < chars.length; i++) {
      // oxlint-disable-next-line typescript/no-non-null-assertion
      arr[i] = decodedURI[i]!.charCodeAt(0);
    }
    return arr;
  }
}

global.TextEncoder = ESBuildAndJSDOMCompatibleTextEncoder;

// jsdom (28+) implements WebSocket on top of undici’s WebSocket, which extends
// Node’s EventTarget. Vitest imports jsdom (and thereby undici) _before_ it
// replaces the globals with jsdom’s, so undici’s classes extend Node’s
// EventTarget and Event – but for some events undici calls `new Event(…)` at
// runtime, which then is jsdom’s Event. Node’s EventTarget throws on those:
// “The "event" argument must be an instance of Event. Received an instance of
// Event”. Turn such events into Node Events. undici’s own event classes, like
// MessageEvent, already extend Node’s Event.
if ("jsdom" in globalThis) {
  const require = createRequire(
    createRequire(import.meta.url).resolve("jsdom"),
  );
  const undici = require("undici") as {
    WebSocket: typeof WebSocket;
    MessageEvent: typeof MessageEvent;
  };
  const NodeEvent = Object.getPrototypeOf(undici.MessageEvent) as new (
    type: string,
    eventInitDict?: EventInit,
  ) => Event;
  // Returning boolean (instead of a type guard) keeps TypeScript from narrowing
  // `event` to `never`, since NodeEvent and jsdom’s Event have the same type.
  const isNodeEvent = (event: Event): boolean => event instanceof NodeEvent;
  const NodeEventTarget = Object.getPrototypeOf(
    undici.WebSocket,
  ) as typeof EventTarget;
  undici.WebSocket.prototype.dispatchEvent = function (event) {
    return NodeEventTarget.prototype.dispatchEvent.call(
      this,
      isNodeEvent(event) ? event : new NodeEvent(event.type, event),
    );
  };
}
