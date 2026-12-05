# Right pane and engine analysis: implementation plan

## Goal

The right half of the screen gets its own tab panel with three views: **Analysis**, **Explanations** and **Search**. Analysis runs Stockfish 19 in a Web Worker, showing the principal variations, the evaluation and the search stats. The other two views are placeholders for now.

The board and move history stay on the left. Analysis follows the current position: it restarts when the position changes and pauses in setup mode.

## Scope, itemized

| #   | Feature           | What it involves                                                                                                   |
| --- | ----------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | Right pane tabs   | Analysis, Explanations and Search tabs in the right pane; placeholders for the two later views.                    |
| 2   | Engine delivery   | Serving the Stockfish files, picking the threading variant, and loading the engine with a visible state.           |
| 3   | Engine protocol   | UCI handshake, options, starting and stopping searches, and reading `info` lines.                                  |
| 4   | Analysis view     | One line per principal variation, plus depth, score and time. Restarts with the position.                          |
| 5   | Settings          | A popover with the engine, depth (including unlimited), lines, memory, threads, raw view and advanced stats.       |
| 6   | Isolation headers | The cross-origin isolation headers the multi-threaded engines need, with a fallback to the single-threaded builds. |

## What the dependencies already cover

Verified by running the installed Stockfish 19.0.1 builds in Node and by reading the package README, not just the docs.

| Need                   | Covered by                                                                                                                    | Gaps                                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Engine in the browser  | `new Worker(engineJs)`, `worker.postMessage("uci")`, `worker.onmessage`                                                       | We own the worker lifecycle, the loading state and the cleanup.                                                       |
| Engine files           | `stockfish/bin/stockfish-19-lite-single.js` + `.wasm` (1.8 MB), `stockfish-19-lite.js` + `.wasm` (1.7 MB)                     | The `.js` file expects its `.wasm` next to it, or its URL in the worker hash.                                         |
| Full-strength engines  | `stockfish-19-single.js` + `.wasm` and `stockfish-19.js` + `.wasm`, about 94 MB each                                          | Large download and memory footprint.                                                                                  |
| Threads                | Multi-threaded builds report `Threads` with a maximum of 32; the single-threaded builds report a maximum of 1                 | Multi-threaded builds need cross-origin isolation; the setting does nothing on single-threaded builds.                |
| Engine options         | `MultiPV` (1 to 256), `Hash` (default 16, in MB), `Ponder`, `Skill Level`, `Move Overhead`, `UCI_Chess960`, `UCI_ShowWDL`     | None; `EvalFile` differs between lite (`nn-61e7af4bb97d.nnue`) and full (`nn-1a298aa575a0.nnue`) but we never set it. |
| Search output          | `info` lines with `depth`, `seldepth`, `multipv`, `score cp` or `score mate`, `nodes`, `nps`, `time`, `hashfull`, `pv`        | We parse and merge the lines ourselves, because each depth emits a batch of partial lines.                            |
| Stopping a search      | `stop` ends the search early; the engine then emits a final `bestmove`                                                        | Output from the stopped search must not land in the new one; a generation counter handles this.                       |
| Readiness and options  | `uci` then `uciok`; `setoption name <name> value <value>` applies at once; `isready` then `readyok`                           | Options must be applied between searches, not during one.                                                             |
| Cross-origin isolation | `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`; `crossOriginIsolated` in the page | Needs HTTPS or localhost, and the deploy target must pass the headers through.                                        |
| Checks                 | `chess.js` turns a UCI line into SAN and move numbers                                                                         | A UCI line is a list of long algebraic moves, so it must be replayed from the current FEN.                            |

## Decisions

Confirmed with the user:

- The right pane has three tabs: Analysis, Explanations and Search. Explanations and Search are placeholders.
- The engine dropdown offers **Stockfish 19 Lite** (the default) and **Stockfish 19 Full**.
- Each engine runs in its multi-threaded variant when the page is cross-origin isolated and in its single-threaded variant otherwise.
- Depth is a choice between 1 and 30 and **Unlimited** (infinite analysis).
- Default depth is 12; the default is one principal variation.

Defaults, not separately confirmed:

- Default memory is 64 MB, with a range of 16 to 512 MB. Stockfish's own default is 16 MB.
- Default threads is 1, with a range up to the maximum the engine reports (at most 32).
- Lines can be set from 1 to 5, although the engine accepts up to 256.
- Analysis starts by itself when the Analysis tab is open in play mode, and pauses in setup mode.
- Playing a move, navigating the history, or importing a game restarts the analysis on the new position.
- Scores are shown from White's point of view, as `+0.35`, `-1.20`, `M3` or `-M3`.
- Settings are remembered in the browser between reloads.
- The engine loads the first time the Analysis tab is opened, not when the page loads.
- The two views that are not built yet show a short "Not available yet" message.

## Architecture

| Piece                                      | Responsibility                                                                                                                    |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `src/hooks.server.ts`                      | Adds the two isolation headers to every response.                                                                                 |
| `src/lib/engine/engines.ts`                | The engine catalogue: name, download size, worker script URL and the WebAssembly URL for the single and multi-threaded variants.  |
| `src/lib/engine/sources.ts`                | The engine scripts, imported as text so the route below can serve them.                                                           |
| `src/lib/engine/worker.ts`                 | Creates the worker for an engine, choosing the variant from `crossOriginIsolated`, and reports whether threads are available.     |
| `src/routes/engine/[file]/+server.ts`      | Serves `lite-multi.js`, `full-single.js` and the other two scripts, so the isolation headers travel with the worker script.       |
| `src/lib/engine/uci.ts`                    | Turns UCI text lines into typed events and formats `cp` and `mate` scores. No DOM.                                                |
| `src/lib/engine/client.svelte.ts`          | The engine client: handshake, options, start, stop, pause, generation counter, and the current lines and stats as reactive state. |
| `src/lib/engine/settings.svelte.ts`        | Defaults, ranges and validation, plus saving and loading from `localStorage`.                                                     |
| `src/lib/engine/pv.ts`                     | Replays a UCI principal variation from a FEN and returns the moves with numbers and SAN.                                          |
| `src/lib/components/AnalysisPanel.svelte`  | The tab: header row, stats, the lines and the raw view.                                                                           |
| `src/lib/components/EngineSettings.svelte` | The settings popover.                                                                                                             |
| `src/routes/+page.svelte`                  | The right pane tabs and the wiring between the current position and the analysis panel.                                           |

State for the engine lives in the client object, created by the page and passed to the panel as a prop, in the same way the board receives the `GameTree`. The page only passes the current FEN and the mode.

### Loading the worker

The engine scripts are imported as text and served by a SvelteKit route:

```ts
import source from 'stockfish/bin/stockfish-19-lite.js?raw';

// GET /engine/lite-multi.js
return new Response(source, { headers: { 'content-type': 'text/javascript' } });
```

The WebAssembly binary stays a hashed Vite asset (`?url`), and its URL travels in the hash of the worker URL, which the engine reads at startup:

```ts
new Worker(`/engine/lite-multi.js#${wasmUrl}`);
```

The route exists because Chrome refuses to start a worker whose own response is not cross-origin isolated. Static assets bypass the SvelteKit hooks, so a worker loaded straight from Vite's asset directory fails with `ERR_BLOCKED_BY_RESPONSE`. The route puts every worker script behind the hooks.

The wasm fetch from inside the worker is a normal same-origin `fetch`, so the binary does not need the isolation headers.

### Search lifecycle

1. On first use, create the worker, send `uci`, wait for `uciok`, apply the stored options, send `isready`, wait for `readyok`.
2. To analyse, increment the search generation, send `position fen <fen>` and then `go depth <n>` or `go infinite`.
3. On each `info` line, keep the highest depth seen for its `multipv` index; drop lines from an older generation.
4. To stop, send `stop` and ignore everything except the `bestmove` that ends the old search.
5. Changing the position, settings, engine, or pause state stops the current search first.

## Slices

Each slice begins with its Gherkin scenario, which must fail before implementation. Pure logic is unit tested; anything that needs a real layout or a real engine is end to end.

### 1. Right pane tabs

Add the three tabs and their placeholders. The existing "the right half is empty" scenario becomes "the right half shows the Analysis tab".

Draft scenario (`@e2e`):

```gherkin
Scenario: The right half offers the workspace views
  Given the home page is open
  When the workspace has rendered
  Then the right half shows the Analysis tab
  And the right half offers the Explanations tab
  And the right half offers the Search tab
  When I open the Explanations tab
  Then it shows "Not available yet"
```

### 2. Engine delivery

Add `src/hooks.server.ts` with the isolation headers, the engine catalogue with four files, and the worker factory. Confirm in development and in a build that both engines boot and that a search returns `info` lines. Add the loading state to the panel.

Confirmed in this slice: the engine boots from Vite's served URLs, the multi-threaded build runs when the page is isolated, and the single-threaded fallback runs when it is not.

Draft scenarios (unit):

```gherkin
Scenario: Use the multi-threaded engine on an isolated page
  Given the page is cross-origin isolated
  When I choose the lite engine
  Then the worker uses "stockfish-19-lite.js"
  And threads are available

Scenario: Fall back to the single-threaded engine
  Given the page is not cross-origin isolated
  When I choose the full engine
  Then the worker uses "stockfish-19-single.js"
  And threads are not available
```

### 3. UCI protocol and engine client

Implement the line parser and the client against a fake worker, so the tests need no WASM.

Draft scenarios (unit):

```gherkin
Scenario: Parse an info line
  Given the UCI line "info depth 12 seldepth 18 multipv 1 score cp 34 nodes 120000 nps 900000 time 130 pv e2e4 e7e5"
  When the line is parsed
  Then it is an info event at depth 12
  And its score is 34 centipawns
  And its line is "e2e4 e7e5"

Scenario: Read a mate score
  Given the UCI line "info depth 8 multipv 1 score mate -3 pv h7h8q"
  When the line is parsed
  Then the score is a mate in 3 for Black

Scenario: Ignore the last search
  Given the engine is analysing the starting position
  When the position changes to one after "e4"
  Then the previous search's lines are cleared
  And a late "info depth 20" line from it is ignored

Scenario: Turn a principal variation into moves
  Given the starting position
  And the UCI line "e2e4 e7e5 g1f3"
  When the line is replayed
  Then the moves are "1. e4 e5 2. Nf3"
```

### 4. Analysis view

The header with the engine dropdown and settings button, the stats row, the lines, and the raw view. Analysis starts when the tab is open in play mode and restarts with the position. Setup mode pauses it. Finished games show the game state instead of an evaluation.

Draft scenarios (`@e2e`):

```gherkin
Scenario: Show analysis for the current position
  Given the home page is open in play mode
  When I open the Analysis tab
  Then the analysis shows a principal variation
  And the analysis shows a depth
  And the analysis shows a score

Scenario: Restart the analysis after a move
  Given the home page is open in play mode
  And the analysis shows a line for the starting position
  When I move the piece from e2 to e4
  Then the analysis shows a line for the new position

Scenario: Pause and resume the analysis
  Given the analysis is running
  When I pause the analysis
  Then the analysis shows "Paused"
  When I resume the analysis
  Then the analysis shows a principal variation
```

Also unit tested: the score is shown from White's point of view, and a finished position produces no line.

### 5. Settings

The popover with every setting, applied immediately, plus the engine dropdown at the top of the panel. Changing the engine loads the new one and restarts. Settings survive a reload.

Draft scenarios (`@e2e`):

```gherkin
Scenario: Choose the full engine
  Given the analysis is running on the lite engine
  When I choose "Stockfish 19 Full"
  Then the analysis shows a loading state
  And the analysis eventually shows a principal variation

Scenario: Show several lines
  Given the analysis is running
  When I set the number of lines to 3
  Then the analysis shows 3 principal variations

Scenario: Analyse without a depth limit
  Given the analysis is running
  When I choose unlimited depth
  Then the depth keeps increasing

Scenario: Show the raw engine output
  Given the analysis is running
  When I turn on the raw view
  Then I see the UCI output

Scenario: Threads need the multi-threaded engine
  Given the page is not cross-origin isolated
  When I open the analysis settings
  Then the threads setting is disabled
  And it explains that threads need the multi-threaded engine
```

Unit tested: the defaults, the allowed ranges, saving and loading, and that changing a setting stops the search before it restarts.

## Verification

Before finishing each slice, run the CI checks:

```bash
npm run check
npm run lint
npm test
npm run test:e2e
```

End-to-end analysis assertions stay loose: a line is shown, a depth is reached, the raw view has content. They never assert a particular best move, because engine speed varies between machines. The first engine start gets a longer timeout.

## Open risks

- **Worker loading:** settled in slice 2. The engine script is served by our own route so it carries the isolation headers, and the wasm URL travels in the worker hash. Verified in development, in a build, and in preview.
- **Isolation headers on other hosts:** the hooks cover every SvelteKit response, so the route works on any adapter. Any engine file served outside the hooks would be blocked by Chrome for multi-threaded builds.
- **Deployment:** the full engine is about 94 MB and some hosts cap file sizes. The deploy target is still unknown.
- **Load time and memory:** the full engine takes seconds to start and much more memory than lite; phones and low-memory machines may struggle. Measured locally: lite about 1 s, full about 5 s. The default stays on lite for this reason.
- **Cross-origin isolation:** the whole app becomes stricter about resources from other origins. The app loads none today; anything added later must allow embedding.
- **End-to-end timing:** the engine start and the first search add seconds to a test. Keep the number of engine tests small and give them a generous timeout.
