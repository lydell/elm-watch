import type * as http from "http";
import type * as https from "https";
import type * as stream from "stream";

/**
 * - `"hot"`: Like `elm-watch hot`. Watches files, compiles and hot reloads
 *   until you press ctrl+c (or abort `signal`).
 * - `"make"`: Like `elm-watch make`. Compiles once and exits.
 */
export type RunMode = "hot" | "make";

/**
 * Like `elm make` without flags (`"standard"`), with `--debug` or with
 * `--optimize`.
 */
export type CompilationMode = "debug" | "standard" | "optimize";

/**
 * A readable stream, like `process.stdin` or a `stream.PassThrough`. The extra
 * fields are only needed for a terminal.
 */
export type ReadStream = stream.Readable & {
  /**
   * If true (and `stdout` is a TTY too), elm-watch reads keypresses in raw
   * mode. Then `isRaw` and `setRawMode` are required too.
   */
  isTTY?: boolean | undefined;
  isRaw?: boolean | undefined;
  setRawMode?: ((mode: boolean) => unknown) | undefined;
};

/**
 * A writable stream, like `process.stdout`, a `stream.PassThrough` or a file
 * stream. The extra fields are only needed for a terminal.
 */
export type WriteStream = stream.Writable & {
  /**
   * If true, elm-watch updates its output in place by clearing the screen and
   * moving the cursor around. Otherwise it only appends.
   */
  isTTY?: boolean | undefined;
  /**
   * The terminal width, used to fit the output to the screen.
   *
   * @default 80
   */
  columns?: number | undefined;
  /**
   * The terminal height, used to fit the output to the screen.
   *
   * @default Infinity
   */
  rows?: number | undefined;
};

/**
 * Creates elm-watch’s HTTP server, so you can wrap it (to proxy some requests
 * to your backend, for example, or to use HTTPS). The default:
 *
 * ```js
 * ({ onRequest, onUpgrade }) =>
 *   http.createServer(onRequest).on("upgrade", onUpgrade)
 * ```
 *
 * You don’t need to add `.on("error", ...)`. elm-watch does that for you.
 *
 * @see https://lydell.github.io/elm-watch/v2/link#custom-server
 */
export type CreateServer = (listeners: {
  /**
   * Handles regular HTTP requests. It serves the files of the static files
   * folder set via the `serve` option (or a page telling you how to enable it).
   * Wrap it to handle some requests yourself.
   */
  onRequest: http.RequestListener;
  /**
   * Handles WebSocket connections. elm-watch’s WebSockets never connect if
   * you forget `.on("upgrade", onUpgrade)`. elm-watch’s WebSocket URLs always
   * start with `/elm-watch`. If you have WebSockets of your own, pass only
   * those URLs to `onUpgrade`.
   */
  onUpgrade: (
    req: InstanceType<typeof http.IncomingMessage>,
    socket: stream.Duplex,
    head: Buffer,
  ) => void;
  /**
   * Whether the request is for an allowed host. `onRequest` and `onUpgrade`
   * only accept requests for allowed hosts (to protect against DNS rebinding
   * attacks). Use this to do the same check in your own request handlers,
   * before proxying a request for example.
   *
   * @see https://lydell.github.io/elm-watch/v2/link#allowed-hosts
   */
  isAllowedHost: (req: InstanceType<typeof http.IncomingMessage>) => boolean;
}) =>
  | ReturnType<typeof http.createServer>
  | ReturnType<typeof https.createServer>;

/**
 * Decides the links printed on the 🌐 line in the terminal in `"hot"` mode.
 * Useful when the page isn’t served by elm-watch’s server, for example when
 * it is served by another server or on another host. Return strings or `URL`s
 * starting with `http:` or `https:`. Return an empty array to hide the line.
 *
 * This only changes what is printed, not which hosts the server accepts
 * (see `allowedHosts`).
 *
 * The `URL`s are new on every call, so it is safe to mutate them. Use
 * `new URL(url)` if you need a copy. Called whenever the 🌐 line is printed
 * (which can be often), so keep it fast. If it throws or returns something
 * invalid, the 🌐 line shows the error instead.
 *
 * @see https://lydell.github.io/elm-watch/v2/link#server-links
 */
export type ServerLinks = (defaultLinks: {
  /** elm-watch’s server, like `http://localhost:63454`. */
  local: URL;
  /**
   * When `host` is `"0.0.0.0"`: one link per IPv4 network address of this
   * computer, like `http://192.168.1.12:63454`. Otherwise empty.
   */
  network: Array<URL>;
}) => Array<URL | string>;

/**
 * Transforms Elm’s JavaScript output. The function gets the code and should
 * return new code (or a promise of it). Use it to patch the code, or to minify
 * it in `"optimize"` mode.
 *
 * - In `"hot"` mode, `code` already contains elm-watch’s hot reloading code.
 * - If your function throws (or rejects its promise), the error is shown just
 *   like a compilation error.
 * - Runs in the same thread as elm-watch, so avoid heavy synchronous work.
 *   (When it comes to minifiers, prefer those that run on other threads,
 *   like SWC or esbuild.)
 * - The function should generally be free of side effects. elm-watch decides
 *   exactly when to call it, and might throw away the result.
 *
 * @see https://lydell.github.io/elm-watch/v2/link#postprocess
 */
export type Postprocess = (
  code: string,
  info: {
    compilationMode: CompilationMode;
    runMode: RunMode;
  },
) => string | Promise<string>;

export type Target = ApplicationTarget | PackageTarget;

/** Compiles Elm files with `main` to JavaScript. */
export type ApplicationTarget = {
  type: "application";
  /** Displayed in the terminal and in the browser. Must be unique. */
  name: string;
  /**
   * An elm.json with `"type": "application"`, relative to `root`. Usually
   * simply `"elm.json"`.
   */
  elmJson: string;
  /**
   * The command to run for compiling. `"lamdera"` (the Lamdera compiler)
   * can compile vanilla Elm apps too, with Lamdera’s improvements.
   *
   * @default "elm"
   */
  compiler?: Compiler | undefined;
  /** `.elm` files with `main`, relative to `root`. Must not be empty. */
  inputs: Array<string>;
  /** A `.js` file, relative to the `root` option. */
  output: string;
  /**
   * Transforms Elm’s JavaScript output. See {@link Postprocess}.
   *
   * @see https://lydell.github.io/elm-watch/v2/link#postprocess
   */
  postprocess?: Postprocess | undefined;
};

/**
 * Type checks a package (like running `elm make` without arguments does).
 *
 * @see https://lydell.github.io/elm-watch/v2/link#package-targets
 */
export type PackageTarget = {
  type: "package";
  /** Displayed in the terminal and in the browser. Must be unique. */
  name: string;
  /**
   * An elm.json with `"type": "package"`, relative to `root`. Usually
   * simply `"elm.json"`.
   */
  elmJson: string;
  /**
   * The command to run. `"lamdera"` (the Lamdera compiler) can compile
   * vanilla Elm code too, with Lamdera’s improvements.
   *
   * @default "elm"
   */
  compiler?: Compiler | undefined;
};

/**
 * The command to run: `"elm"` or `"lamdera"` (the Lamdera compiler).
 *
 * @see https://lydell.github.io/elm-watch/v2/link#lamdera-compiler
 */
export type Compiler = "elm" | "lamdera";

/**
 * The options for {@link elmWatch}.
 *
 * @see https://lydell.github.io/elm-watch/v2/link#javascript-api
 */
export type Options = {
  /**
   * `"hot"` (like `elm-watch hot`) or `"make"` (like `elm-watch make`).
   */
  runMode: RunMode;

  /**
   * In `"make"` mode: The compilation mode for all targets.
   *
   * In `"hot"` mode: The compilation mode for targets you haven’t switched to
   * another compilation mode in the browser UI.
   *
   * @default "standard"
   */
  compilationMode?: CompilationMode | undefined;

  /**
   * Absolute path. Relative paths in the options are resolved from here, and
   * elm-watch keeps its state in `elm-stuff/elm-watch/` inside it. Usually
   * `import.meta.dirname`.
   */
  root: string;

  /** What to compile. At least one target is required. */
  targets: Array<Target>;

  /**
   * Port for elm-watch’s HTTP and WebSocket server. Only set this if you need
   * a specific port.
   *
   * Default: The port from last time, or an arbitrary available port. (A port
   * set with this option is not remembered for later runs without it.)
   */
  port?: number | undefined;

  /**
   * The host for elm-watch’s server to listen on, as in Node.js’
   * `server.listen(port, host)`. Use `"0.0.0.0"` to expose the server on the
   * local network (to test on your phone, for example).
   *
   * The `ELM_WATCH_HOST` environment variable takes precedence.
   *
   * @default "127.0.0.1" (only your computer)
   * @see https://lydell.github.io/elm-watch/v2/link#network-exposure
   */
  host?: string | undefined;

  /**
   * A directory of static files for elm-watch’s server to serve, relative to
   * `root`. CSS files in it are hot reloaded, and requests for target outputs
   * in it wait for compilation to finish.
   *
   * @see https://lydell.github.io/elm-watch/v2/link#server
   */
  serve?: string | undefined;

  /**
   * How the compiled JS connects to elm-watch’s WebSocket, for when it has to
   * go through a proxy. Must start with `ws:` or `wss:`. Use a path starting
   * with `/elm-watch`, like `wss://dev.example.com/elm-watch`, and route those
   * URLs to elm-watch in your proxy.
   *
   * Default: The page’s host name, with elm-watch’s port.
   *
   * The `ELM_WATCH_WEBSOCKET_URL` environment variable takes precedence.
   *
   * @see https://lydell.github.io/elm-watch/v2/link#https
   */
  webSocketUrl?: string | undefined;

  /**
   * Extra host names that elm-watch’s server accepts requests for. Exact host
   * names only (no wildcards). `localhost`, `*.localhost`, `*.local` and
   * private IP addresses are always allowed.
   *
   * The `ELM_WATCH_ALLOWED_HOSTS` environment variable (comma separated) extends
   * this option (it does not override it).
   *
   * @see https://lydell.github.io/elm-watch/v2/link#allowed-hosts
   */
  allowedHosts?: Array<string> | undefined;

  /**
   * Wraps elm-watch’s HTTP server, to proxy some requests or use HTTPS, for
   * example. See {@link CreateServer}.
   *
   * @default ({ onRequest, onUpgrade }) => http.createServer(onRequest).on("upgrade", onUpgrade)
   * @see https://lydell.github.io/elm-watch/v2/link#custom-server
   */
  createServer?: CreateServer | undefined;

  /**
   * The links printed on the 🌐 line in the terminal in `"hot"` mode. Return
   * an empty array to hide the line. See {@link ServerLinks}.
   *
   * @default ({ local, network }) => [local, ...network]
   * @see https://lydell.github.io/elm-watch/v2/link#server-links
   */
  serverLinks?: ServerLinks | undefined;

  /**
   * Errors from other tools, shown like Elm’s errors. See
   * {@link createErrorReporter}.
   */
  errors?: ErrorReporter | undefined;

  /**
   * Pass a signal and abort it to make elm-watch exit (in `"hot"` mode).
   * The promise returned by {@link elmWatch} then resolves to 0.
   * Running `elm` processes are allowed to finish first. That’s also how
   * elm-watch behaves when receiving SIGTERM, by the way.
   *
   * @see https://lydell.github.io/elm-watch/v2/link#stopping-elm-watch
   */
  signal?: AbortSignal | undefined;

  /**
   * The environment variables. The elm-watch environment variables (like
   * `ELM_WATCH_HOST` and `ELM_WATCH_OPEN_EDITOR`) are read from here, just
   * like for the `elm-watch` command. Remove them if you don’t want them to
   * have an effect. `elm` runs with this environment too (with one difference:
   * `node_modules/.bin` directories prepended to `PATH`).
   *
   * @default process.env
   * @see https://lydell.github.io/elm-watch/v2/link#environment-variables
   */
  env?: Record<string, string | undefined> | undefined;

  /**
   * Where elm-watch reads keyboard input from (in `"hot"` mode, when both
   * `stdin` and `stdout` are TTYs). Pass `new stream.PassThrough()` to keep
   * elm-watch away from the keyboard, if your own script needs it.
   *
   * @default process.stdin
   */
  stdin?: ReadStream | undefined;

  /**
   * Where elm-watch writes its output, including errors.
   *
   * @default process.stdout
   */
  stdout?: WriteStream | undefined;

  /**
   * Only used for elm-watch’s debug logging. All regular output, including
   * errors, goes to `stdout`.
   *
   * @default process.stderr
   */
  stderr?: WriteStream | undefined;
};

/**
 * Runs elm-watch, like the `elm-watch hot` and `elm-watch make` commands.
 *
 * ```js
 * process.exitCode = await elmWatch({ ... });
 * ```
 *
 * The promise doesn’t resolve until elm-watch exits, so define everything your
 * options use (like postprocess functions) above the call.
 *
 * @returns A promise of an exit code: 0 for success and 1 for errors.
 * @see https://lydell.github.io/elm-watch/v2/link#javascript-api
 */
export declare function elmWatch(options: Options): Promise<number>;

/**
 * Shows errors from other tools (such as esbuild, or code generation) together
 * with Elm’s errors, in the terminal and in the browser. Pass the reporter as
 * the `errors` option. It can be used both before and while elm-watch runs.
 *
 * ```js
 * const errors = createErrorReporter();
 * errors.set("codegen", [{ message: "Missing key: goodbye" }]);
 * errors.set("codegen", []); // When fixed.
 * process.exitCode = await elmWatch({ ..., errors });
 * ```
 *
 * @see https://lydell.github.io/elm-watch/v2/link#error-reporter
 */
export declare function createErrorReporter(): ErrorReporter;

/** Created by {@link createErrorReporter}. */
export type ErrorReporter = {
  /**
   * Replaces the errors of `source` (such as `"esbuild"`). An empty array
   * clears them.
   *
   * `source` is shown as the title of the errors, and listed together with
   * the targets. It must be a non-empty, single line string, and must not be
   * the same as a target name. Throws a `TypeError` for invalid arguments.
   *
   * In `"make"` mode, any errors when elm-watch finishes make the exit code 1.
   */
  set: (source: string, errors: Array<ExternalError>) => void;
};

/**
 * An error from another tool. Extra fields are allowed, so you can pass
 * errors from other tools (such as esbuild’s) as-is.
 */
export type ExternalError = {
  /**
   * Shown as-is. Can contain colors (ANSI escape codes), which are shown in
   * the browser too. Other escape codes are removed.
   */
  message: string;
  /**
   * Makes it possible to open the error in your editor.
   *
   * @see https://lydell.github.io/elm-watch/v2/link#clickable-error-locations
   */
  location?:
    | {
        /** Relative to `root`, or absolute. */
        file: string;
        /** Starts at 1. */
        line?: number | undefined;
        /** Starts at 1. */
        column?: number | undefined;
      }
    | undefined;
};
