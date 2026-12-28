import { describe, expect, test } from "vitest";

import { retryWaitMs } from "../client/Ui.ts";
import {
  type Cmd,
  init,
  type Model,
  type Msg,
  update,
  type UpdateConfig,
} from "../client/Update.ts";
import type { WebSocketToClientMessage } from "../client/WebSocketMessages.ts";
import { stringSnapshotSerializer } from "./Helpers.ts";

expect.addSnapshotSerializer(stringSnapshotSerializer);

// The client is a TEA program: `update` is pure, and all side effects happen in
// `runCmd` in client.ts. These tests feed messages directly to `update`, which
// makes it possible to test things like reconnecting and focusing while
// connecting deterministically. The integration tests in HotConnect.test.ts
// depend on timing.

class Simulation {
  private model: Model;

  private now = 0;

  private readonly transcript: Array<string> = [];

  // From the `SleepBeforeReconnect` cmds, to fire their timers.
  private readonly sleeps: Array<{
    attemptNumber: number;
    sleepStartDate: Date;
  }> = [];

  private readonly config: UpdateConfig;

  constructor(config: Partial<UpdateConfig> = {}) {
    this.config = {
      originalCompilationMode: "standard",
      initialElmCompiledTimestamp: 1,
      isFileProtocol: false,
      ...config,
    };
    const [model, cmds] = init(this.config, this.date(), undefined);
    this.model = model;
    this.log("init", cmds);
  }

  wait(ms: number): this {
    this.now += ms;
    this.transcript.push(`(${ms} ms later)`);
    return this;
  }

  send(makeMsg: (date: Date) => Msg): this {
    const msg = makeMsg(this.date());
    const [model, cmds] = update(this.config, msg, this.model);
    this.model = model;
    for (const cmd of cmds) {
      if (cmd.tag === "SleepBeforeReconnect") {
        this.sleeps.push(cmd);
      }
    }
    this.log(describeMsg(msg), cmds);
    return this;
  }

  // Defaults to the timer of the latest sleep.
  timerFired(sleepIndex = this.sleeps.length - 1): this {
    const sleep = this.sleeps[sleepIndex];
    if (sleep === undefined) {
      throw new Error(`No sleep at index ${sleepIndex}.`);
    }
    return this.send((date) => ({
      tag: "SleepBeforeReconnectDone",
      date,
      attemptNumber: sleep.attemptNumber,
      sleepStartDate: sleep.sleepStartDate,
    }));
  }

  receive(message: WebSocketToClientMessage): this {
    return this.send((date) => ({
      tag: "WebSocketMessageReceived",
      date,
      data: JSON.stringify(message),
    }));
  }

  toString(): string {
    return this.transcript.join("\n\n");
  }

  private date(): Date {
    return new Date(this.now);
  }

  private log(what: string, cmds: Array<Cmd>): void {
    this.transcript.push(
      [
        `> ${what}`,
        `  ${describeModel(this.model)}`,
        ...cmds
          .filter((cmd) => cmd.tag !== "NoCmd" && cmd.tag !== "Render")
          .map((cmd) => `  cmd: ${describeCmd(cmd)}`),
      ].join("\n"),
    );
  }
}

function describeMsg(msg: Msg): string {
  switch (msg.tag) {
    case "UiMsg":
      return `${msg.tag} ${msg.msg.tag}`;
    case "SleepBeforeReconnectDone":
      return `${msg.tag} (attempt ${msg.attemptNumber}, sleep started at ${msg.sleepStartDate.getTime()} ms)`;
    case "WebSocketMessageReceived": {
      const data = typeof msg.data === "string" ? msg.data : "";
      const tag = /"tag":"(\w+)"/.exec(data)?.[1] ?? data;
      const status = /"status":\{"tag":"(\w+)"/.exec(data)?.[1];
      return `${msg.tag} ${tag}${status === undefined ? "" : ` ${status}`}`;
    }
    default:
      return msg.tag;
  }
}

function describeModel(model: Model): string {
  const { status } = model;
  const details = [
    `status: ${status.tag}`,
    ...("attemptNumber" in status ? [`attempt ${status.attemptNumber}`] : []),
    ...("errors" in status && status.errors !== undefined
      ? [`${status.errors.size} errors`]
      : []),
    ...("reasons" in status
      ? status.reasons.map((reason) => `reason: ${reason}`)
      : []),
    `mode: ${model.compilationMode}`,
    `timestamp: ${model.elmCompiledTimestamp}`,
  ];
  return details.join(", ");
}

function describeCmd(cmd: Cmd): string {
  switch (cmd.tag) {
    case "SendMessage":
      return `${cmd.tag} ${cmd.message.tag}`;
    case "SleepBeforeReconnect":
      return `${cmd.tag} (attempt ${cmd.attemptNumber}, ${retryWaitMs(cmd.attemptNumber)} ms)`;
    case "Reconnect":
      return `${cmd.tag} (timestamp ${cmd.elmCompiledTimestamp})`;
    case "Flash":
      return `${cmd.tag} ${cmd.flashType}`;
    case "TriggerReachedIdleState":
      return `${cmd.tag} ${cmd.reason}`;
    case "Eval":
      return `${cmd.tag} ${cmd.code}`;
    case "HandleStaticFilesChanged":
      return `${cmd.tag} ${
        typeof cmd.changedFileUrlPaths === "string"
          ? cmd.changedFileUrlPaths
          : cmd.changedFileUrlPaths.join(", ")
      }`;
    default:
      return cmd.tag;
  }
}

const msg = {
  connected: (date: Date): Msg => ({ tag: "WebSocketConnected", date }),
  closed: (date: Date): Msg => ({ tag: "WebSocketClosed", date }),
  focused: (): Msg => ({ tag: "FocusedTab" }),
  visible: (date: Date): Msg => ({
    tag: "PageVisibilityChangedToVisible",
    date,
  }),
  reconnectNow: (date: Date): Msg => ({
    tag: "UiMsg",
    date,
    msg: { tag: "PressedConnectNow" },
  }),
  changeCompilationMode: (date: Date): Msg => ({
    tag: "UiMsg",
    date,
    msg: {
      tag: "ChangedCompilationMode",
      compilationMode: "optimize",
    },
  }),
  evalSucceeded: (date: Date): Msg => ({ tag: "EvalSucceeded", date }),
  evalErrored: (date: Date): Msg => ({ tag: "EvalErrored", date }),
};

const successfullyCompiled: WebSocketToClientMessage = {
  tag: "SuccessfullyCompiled",
  code: "/* new code */",
  elmCompiledTimestamp: 2,
  compilationMode: "standard",
};

const openEditorFailed: WebSocketToClientMessage = {
  tag: "OpenEditorFailed",
  error: { tag: "CommandFailed", message: "exit 1" },
};

const upToDate: WebSocketToClientMessage = {
  tag: "StatusChanged",
  status: { tag: "AlreadyUpToDate", compilationMode: "standard" },
};

const compileError: WebSocketToClientMessage = {
  tag: "StatusChanged",
  status: {
    tag: "CompileError",
    compilationMode: "standard",
    errors: [
      {
        title: "TYPE MISMATCH",
        htmlContent: "Oops",
      },
    ],
  },
};

describe("client update", () => {
  test("connect", () => {
    expect(new Simulation().send(msg.connected).receive(upToDate).toString())
      .toMatchInlineSnapshot(`
        > init
          status: Connecting, attempt 1, mode: standard, timestamp: 1

        > WebSocketConnected
          status: Busy, mode: standard, timestamp: 1

        > WebSocketMessageReceived StatusChanged AlreadyUpToDate
          status: Idle, mode: standard, timestamp: 1
          cmd: TriggerReachedIdleState AlreadyUpToDate
      `);
  });

  test("reconnect with increasing waits", () => {
    expect(
      new Simulation()
        .send(msg.closed)
        // Both "error" and "close" happen: Only start reconnecting once.
        .send(msg.closed)
        // Timers can fire a millisecond “early” according to `Date`. That must
        // not stop us from reconnecting.
        .wait(retryWaitMs(1) - 1)
        .timerFired()
        .send(msg.closed)
        .wait(retryWaitMs(2))
        .timerFired()
        .send(msg.connected)
        .receive(upToDate)
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketClosed
        status: SleepingBeforeReconnect, attempt 1, mode: standard, timestamp: 1
        cmd: SleepBeforeReconnect (attempt 1, 1010 ms)

      > WebSocketClosed
        status: SleepingBeforeReconnect, attempt 1, mode: standard, timestamp: 1

      (1009 ms later)

      > SleepBeforeReconnectDone (attempt 1, sleep started at 0 ms)
        status: Connecting, attempt 2, mode: standard, timestamp: 1
        cmd: Reconnect (timestamp 1)

      > WebSocketClosed
        status: SleepingBeforeReconnect, attempt 2, mode: standard, timestamp: 1
        cmd: SleepBeforeReconnect (attempt 2, 1040 ms)

      (1040 ms later)

      > SleepBeforeReconnectDone (attempt 2, sleep started at 1009 ms)
        status: Connecting, attempt 3, mode: standard, timestamp: 1
        cmd: Reconnect (timestamp 1)

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived StatusChanged AlreadyUpToDate
        status: Idle, mode: standard, timestamp: 1
        cmd: TriggerReachedIdleState AlreadyUpToDate
    `);
  });

  test("reconnect waits", () => {
    expect(
      [1, 2, 5, 10, 15, 19, 20, 21, 100].map(
        (attemptNumber) => `${attemptNumber}: ${retryWaitMs(attemptNumber)}`,
      ),
    ).toMatchInlineSnapshot(`
      [
        1: 1010,
        2: 1040,
        5: 1250,
        10: 2000,
        15: 3250,
        19: 4610,
        20: 5000,
        21: 5000,
        100: 5000,
      ]
    `);
  });

  test("reconnect now, and when the page becomes visible", () => {
    expect(
      new Simulation()
        .send(msg.closed)
        .send(msg.reconnectNow)
        .send(msg.closed)
        // The timer from the sleep before “Connect now”: Ignored.
        .wait(retryWaitMs(2))
        .timerFired(0)
        .send(msg.visible)
        // Only reconnects when sleeping.
        .send(msg.visible)
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketClosed
        status: SleepingBeforeReconnect, attempt 1, mode: standard, timestamp: 1
        cmd: SleepBeforeReconnect (attempt 1, 1010 ms)

      > UiMsg PressedConnectNow
        status: Connecting, attempt 2, mode: standard, timestamp: 1
        cmd: Reconnect (timestamp 1)

      > WebSocketClosed
        status: SleepingBeforeReconnect, attempt 2, mode: standard, timestamp: 1
        cmd: SleepBeforeReconnect (attempt 2, 1040 ms)

      (1040 ms later)

      > SleepBeforeReconnectDone (attempt 1, sleep started at 0 ms)
        status: SleepingBeforeReconnect, attempt 2, mode: standard, timestamp: 1

      > PageVisibilityChangedToVisible
        status: Connecting, attempt 3, mode: standard, timestamp: 1
        cmd: Reconnect (timestamp 1)

      > PageVisibilityChangedToVisible
        status: Connecting, attempt 3, mode: standard, timestamp: 1
    `);
  });

  // Mirrors “focus while connecting does not close the new connection” in
  // HotConnect.test.ts.
  test("focus only sends a message when connected", () => {
    expect(
      new Simulation()
        .send(msg.focused)
        .send(msg.closed)
        .send(msg.focused)
        .wait(retryWaitMs(2))
        .timerFired()
        .send(msg.connected)
        .send(msg.focused)
        .receive({ tag: "FocusedTabAcknowledged" })
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > FocusedTab
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketClosed
        status: SleepingBeforeReconnect, attempt 1, mode: standard, timestamp: 1
        cmd: SleepBeforeReconnect (attempt 1, 1010 ms)

      > FocusedTab
        status: SleepingBeforeReconnect, attempt 1, mode: standard, timestamp: 1

      (1040 ms later)

      > SleepBeforeReconnectDone (attempt 1, sleep started at 0 ms)
        status: Connecting, attempt 2, mode: standard, timestamp: 1
        cmd: Reconnect (timestamp 1)

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > FocusedTab
        status: Busy, mode: standard, timestamp: 1
        cmd: SendMessage FocusedTab
        cmd: WebSocketTimeoutBegin

      > WebSocketMessageReceived FocusedTabAcknowledged
        status: Busy, mode: standard, timestamp: 1
        cmd: WebSocketTimeoutClear
    `);
  });

  test("file:// never connects", () => {
    expect(
      new Simulation({ isFileProtocol: true })
        .send(msg.focused)
        .send(msg.visible)
        .send(msg.reconnectNow)
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: FileProtocol, mode: standard, timestamp: 1

      > FocusedTab
        status: FileProtocol, mode: standard, timestamp: 1

      > PageVisibilityChangedToVisible
        status: FileProtocol, mode: standard, timestamp: 1

      > UiMsg PressedConnectNow
        status: FileProtocol, mode: standard, timestamp: 1
    `);
  });

  test("successfully compiled", () => {
    expect(
      new Simulation()
        .send(msg.connected)
        .receive({
          tag: "SuccessfullyCompiled",
          code: "/* new code */",
          elmCompiledTimestamp: 2,
          compilationMode: "standard",
        })
        .send(msg.evalSucceeded)
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived SuccessfullyCompiled
        status: Busy, mode: standard, timestamp: 2
        cmd: Eval /* new code */

      > EvalSucceeded
        status: Idle, mode: standard, timestamp: 2
        cmd: Flash success
        cmd: TriggerReachedIdleState EvalSucceeded
    `);
  });

  test("flashes on hot reloads and errors, but not on reconnect", () => {
    expect(
      new Simulation()
        .send(msg.connected)
        .receive(upToDate)
        .receive(successfullyCompiled)
        .send(msg.evalSucceeded)
        .send(msg.closed)
        .send(msg.connected)
        .receive(upToDate)
        .receive(compileError)
        .send(() => ({ tag: "ReloadAllCssDone", didChange: true }))
        .send(() => ({ tag: "ReloadAllCssDone", didChange: false }))
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived StatusChanged AlreadyUpToDate
        status: Idle, mode: standard, timestamp: 1
        cmd: TriggerReachedIdleState AlreadyUpToDate

      > WebSocketMessageReceived SuccessfullyCompiled
        status: Idle, mode: standard, timestamp: 2
        cmd: Eval /* new code */

      > EvalSucceeded
        status: Idle, mode: standard, timestamp: 2
        cmd: Flash success
        cmd: TriggerReachedIdleState EvalSucceeded

      > WebSocketClosed
        status: Connecting, attempt 1, mode: standard, timestamp: 2
        cmd: Reconnect (timestamp 2)

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 2

      > WebSocketMessageReceived StatusChanged AlreadyUpToDate
        status: Idle, mode: standard, timestamp: 2
        cmd: TriggerReachedIdleState AlreadyUpToDate

      > WebSocketMessageReceived StatusChanged CompileError
        status: CompileError, 1 errors, mode: standard, timestamp: 2
        cmd: Flash error
        cmd: TriggerReachedIdleState CompileError

      > ReloadAllCssDone
        status: CompileError, 1 errors, mode: standard, timestamp: 2
        cmd: Flash success

      > ReloadAllCssDone
        status: CompileError, 1 errors, mode: standard, timestamp: 2
    `);
  });

  test("compilation mode changed", () => {
    expect(
      new Simulation()
        .send(msg.connected)
        .receive(upToDate)
        .send(msg.changeCompilationMode)
        .receive({
          tag: "SuccessfullyCompiled",
          code: "/* new code */",
          elmCompiledTimestamp: 2,
          compilationMode: "optimize",
        })
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived StatusChanged AlreadyUpToDate
        status: Idle, mode: standard, timestamp: 1
        cmd: TriggerReachedIdleState AlreadyUpToDate

      > UiMsg ChangedCompilationMode
        status: Busy, mode: optimize, timestamp: 1
        cmd: SendMessage ChangedCompilationMode

      > WebSocketMessageReceived SuccessfullyCompiled
        status: WaitingForReload, reason: compilation mode changed from standard to optimize., mode: optimize, timestamp: 1
    `);
  });

  test("compilation mode can only be changed when connected and not busy", () => {
    expect(
      new Simulation()
        .send(msg.changeCompilationMode)
        .send(msg.connected)
        .send(msg.changeCompilationMode)
        .receive(upToDate)
        .send(msg.changeCompilationMode)
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > UiMsg ChangedCompilationMode
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > UiMsg ChangedCompilationMode
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived StatusChanged AlreadyUpToDate
        status: Idle, mode: standard, timestamp: 1
        cmd: TriggerReachedIdleState AlreadyUpToDate

      > UiMsg ChangedCompilationMode
        status: Busy, mode: optimize, timestamp: 1
        cmd: SendMessage ChangedCompilationMode
    `);
  });

  test("proxy files reload without a reason", () => {
    expect(
      new Simulation({ originalCompilationMode: "proxy" })
        .send(msg.connected)
        .receive({
          tag: "SuccessfullyCompiled",
          code: "/* real code */",
          elmCompiledTimestamp: 2,
          compilationMode: "standard",
        })
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: proxy, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: proxy, timestamp: 1

      > WebSocketMessageReceived SuccessfullyCompiled
        status: WaitingForReload, mode: standard, timestamp: 1
    `);
  });

  test("errors are kept while reconnecting", () => {
    // The errors are most likely still relevant. Keeping them avoids the error
    // overlay disappearing while disconnected, and blinking when connecting.
    expect(
      new Simulation()
        .send(msg.connected)
        .receive(compileError)
        .send(msg.closed)
        .send(msg.closed)
        .wait(retryWaitMs(1))
        .timerFired()
        .send(msg.connected)
        .receive(upToDate)
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived StatusChanged CompileError
        status: CompileError, 1 errors, mode: standard, timestamp: 1
        cmd: Flash error
        cmd: TriggerReachedIdleState CompileError

      > WebSocketClosed
        status: Connecting, attempt 1, 1 errors, mode: standard, timestamp: 1
        cmd: Reconnect (timestamp 1)

      > WebSocketClosed
        status: SleepingBeforeReconnect, attempt 1, 1 errors, mode: standard, timestamp: 1
        cmd: SleepBeforeReconnect (attempt 1, 1010 ms)

      (1010 ms later)

      > SleepBeforeReconnectDone (attempt 1, sleep started at 0 ms)
        status: Connecting, attempt 2, 1 errors, mode: standard, timestamp: 1
        cmd: Reconnect (timestamp 1)

      > WebSocketConnected
        status: Busy, 1 errors, mode: standard, timestamp: 1

      > WebSocketMessageReceived StatusChanged AlreadyUpToDate
        status: Idle, mode: standard, timestamp: 1
        cmd: TriggerReachedIdleState AlreadyUpToDate
    `);
  });

  test("errors are kept while busy", () => {
    expect(
      new Simulation()
        .send(msg.connected)
        .receive(compileError)
        .send(msg.changeCompilationMode)
        .receive({
          tag: "StatusChanged",
          status: { tag: "Busy", compilationMode: "optimize" },
        })
        .receive({
          tag: "StatusChanged",
          status: { tag: "AlreadyUpToDate", compilationMode: "optimize" },
        })
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived StatusChanged CompileError
        status: CompileError, 1 errors, mode: standard, timestamp: 1
        cmd: Flash error
        cmd: TriggerReachedIdleState CompileError

      > UiMsg ChangedCompilationMode
        status: Busy, 1 errors, mode: optimize, timestamp: 1
        cmd: SendMessage ChangedCompilationMode

      > WebSocketMessageReceived StatusChanged Busy
        status: Busy, 1 errors, mode: optimize, timestamp: 1

      > WebSocketMessageReceived StatusChanged AlreadyUpToDate
        status: Idle, mode: optimize, timestamp: 1
        cmd: TriggerReachedIdleState AlreadyUpToDate
    `);
  });

  test("eval errored", () => {
    expect(
      new Simulation()
        .send(msg.connected)
        .receive(successfullyCompiled)
        .send(msg.evalErrored)
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived SuccessfullyCompiled
        status: Busy, mode: standard, timestamp: 2
        cmd: Eval /* new code */

      > EvalErrored
        status: EvalError, mode: standard, timestamp: 2
        cmd: OpenPanel
        cmd: Flash error
        cmd: TriggerReachedIdleState EvalErrored
    `);
  });

  test("connection lost while evaluating", () => {
    // Evaluating is async. If the WebSocket closes meanwhile, the result must
    // not overwrite the reconnect status.
    expect(
      new Simulation()
        .send(msg.connected)
        .receive(successfullyCompiled)
        .send(msg.closed)
        .send(msg.evalSucceeded)
        .send(msg.closed)
        .send(msg.evalErrored)
        .wait(retryWaitMs(1))
        .timerFired()
        .send(msg.connected)
        .receive(upToDate)
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived SuccessfullyCompiled
        status: Busy, mode: standard, timestamp: 2
        cmd: Eval /* new code */

      > WebSocketClosed
        status: Connecting, attempt 1, mode: standard, timestamp: 2
        cmd: Reconnect (timestamp 2)

      > EvalSucceeded
        status: Connecting, attempt 1, mode: standard, timestamp: 2

      > WebSocketClosed
        status: SleepingBeforeReconnect, attempt 1, mode: standard, timestamp: 2
        cmd: SleepBeforeReconnect (attempt 1, 1010 ms)

      > EvalErrored
        status: SleepingBeforeReconnect, attempt 1, mode: standard, timestamp: 2

      (1010 ms later)

      > SleepBeforeReconnectDone (attempt 1, sleep started at 0 ms)
        status: Connecting, attempt 2, mode: standard, timestamp: 2
        cmd: Reconnect (timestamp 2)

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 2

      > WebSocketMessageReceived StatusChanged AlreadyUpToDate
        status: Idle, mode: standard, timestamp: 2
        cmd: TriggerReachedIdleState AlreadyUpToDate
    `);
  });

  test("eval needs reload while reconnecting", () => {
    // Reloading the page connects anew anyway.
    expect(
      new Simulation()
        .send(msg.connected)
        .receive(successfullyCompiled)
        .send(msg.closed)
        .send((date) => ({
          tag: "EvalNeedsReload",
          date,
          reasons: [{ tag: "NewPortAdded", name: "toJs", moduleName: "Main" }],
        }))
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived SuccessfullyCompiled
        status: Busy, mode: standard, timestamp: 2
        cmd: Eval /* new code */

      > WebSocketClosed
        status: Connecting, attempt 1, mode: standard, timestamp: 2
        cmd: Reconnect (timestamp 2)

      > EvalNeedsReload
        status: WaitingForReload, reason: a new port 'toJs' was added. The idea is to give JavaScript code a chance to set it up!, mode: standard, timestamp: 2
    `);
  });

  test("eval needs reload, with duplicate reasons removed", () => {
    expect(
      new Simulation()
        .send(msg.connected)
        .receive(successfullyCompiled)
        .send((date) => ({
          tag: "EvalNeedsReload",
          date,
          reasons: [
            { tag: "NewPortAdded", name: "toJs", moduleName: "Main" },
            { tag: "NewPortAdded", name: "toJs", moduleName: "Main" },
            { tag: "PortTypeChanged", name: "fromJs", moduleName: "Main" },
          ],
        }))
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived SuccessfullyCompiled
        status: Busy, mode: standard, timestamp: 2
        cmd: Eval /* new code */

      > EvalNeedsReload
        status: WaitingForReload, reason: a new port 'toJs' was added. The idea is to give JavaScript code a chance to set it up!, reason: the type of the port 'fromJs' changed. The idea is to give JavaScript code a chance to set it up!, mode: standard, timestamp: 2
    `);
  });

  test("open editor failed", () => {
    expect(
      new Simulation()
        .send(msg.connected)
        .receive(compileError)
        // Shown in the panel together with the errors.
        .receive(openEditorFailed)
        // A new compile error clears the open editor error.
        .receive(compileError)
        .receive(upToDate)
        // Ignored when there are no errors.
        .receive(openEditorFailed)
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived StatusChanged CompileError
        status: CompileError, 1 errors, mode: standard, timestamp: 1
        cmd: Flash error
        cmd: TriggerReachedIdleState CompileError

      > WebSocketMessageReceived OpenEditorFailed
        status: CompileError, 1 errors, mode: standard, timestamp: 1
        cmd: ShowOpenEditorError
        cmd: TriggerReachedIdleState OpenEditorFailed

      > WebSocketMessageReceived StatusChanged CompileError
        status: CompileError, 1 errors, mode: standard, timestamp: 1
        cmd: Flash error
        cmd: TriggerReachedIdleState CompileError

      > WebSocketMessageReceived StatusChanged AlreadyUpToDate
        status: Idle, mode: standard, timestamp: 1
        cmd: TriggerReachedIdleState AlreadyUpToDate

      > WebSocketMessageReceived OpenEditorFailed
        status: Idle, mode: standard, timestamp: 1
        cmd: ShowOpenEditorError
        cmd: TriggerReachedIdleState OpenEditorFailed
    `);
  });

  test("static files changed", () => {
    expect(
      new Simulation()
        .send(msg.connected)
        .receive(upToDate)
        .receive({
          tag: "StaticFilesChanged",
          changedFileUrlPaths: ["/style.css", "/index.html"],
        })
        .receive({ tag: "StaticFilesMayHaveChangedWhileDisconnected" })
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived StatusChanged AlreadyUpToDate
        status: Idle, mode: standard, timestamp: 1
        cmd: TriggerReachedIdleState AlreadyUpToDate

      > WebSocketMessageReceived StaticFilesChanged
        status: Idle, mode: standard, timestamp: 1
        cmd: HandleStaticFilesChanged /style.css, /index.html

      > WebSocketMessageReceived StaticFilesMayHaveChangedWhileDisconnected
        status: Idle, mode: standard, timestamp: 1
        cmd: HandleStaticFilesChanged AnyFileMayHaveChanged
    `);
  });

  test("bad message from the server", () => {
    expect(
      new Simulation()
        .send(msg.connected)
        .receive({ tag: "Nope" } as unknown as WebSocketToClientMessage)
        .toString(),
    ).toMatchInlineSnapshot(`
      > init
        status: Connecting, attempt 1, mode: standard, timestamp: 1

      > WebSocketConnected
        status: Busy, mode: standard, timestamp: 1

      > WebSocketMessageReceived Nope
        status: UnexpectedError, mode: standard, timestamp: 1
        cmd: OpenPanel
        cmd: Flash error
    `);
  });
});
