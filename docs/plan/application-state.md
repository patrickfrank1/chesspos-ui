# Application state: design and implementation plan

## Goal

Make every part of the UI and the LLM coach read and write one consistent
application state. The left-hand board is always the reference position for the
Analysis, Explanations and Search tabs. The coach may also create private,
conversation-scoped **virtual boards** for hypothetical lines without ever
changing what the user sees.

The workspace supports multiple physical boards as tabs in the left pane.

## Concepts and sharpened definitions

### Physical board

A **physical board** is one tab in the left pane. It owns everything the user
sees and edits for that board:

- the game tree (`GameTree`) and the focused node;
- the derived current FEN and move list;
- play/setup mode and the setup draft;
- transient PV preview and its invalidation key;
- the board's analysis record (per position) and search state;
- the coach conversation belonging to this board.

The canonical position is the focused tree node's FEN. A PV preview and a setup
draft are explicitly _view/draft_ states, not new canonical positions.

- The **canonical physical position** is the focused tree node selected by a
  move (or the root). Temporary display changes never become the physical board
  position and never enter the game tree.
- **Setup mode** disables position-dependent analysis/search/coach actions (or
  clearly freezes them to the canonical play position); the coach never treats
  the incomplete setup draft as the current position. Only "Start playing"
  commits the draft to the tree.
- **PV preview** is only active in the Analysis tab, is clearly labelled as a
  preview of a line from the focused position, and is cleared on board switch,
  position change, tab switch, settings change or engine change. When the
  Explanations or Search tab is active the displayed board is always the
  canonical focused position. Copying a variation to the tree is an explicit
  mutation, not a side effect of previewing.

Multiple physical boards share one workspace-level engine configuration
(engine + network + tab search defaults). Per-board state does not own the
engine worker.

### Workspace board limits and cache

- At most **5 open physical board tabs**, configurable via a workspace constant.
  The `+` action is disabled when the limit is reached, with an explanation.
- Closing a tab moves its `PhysicalBoard` state into a bounded LRU cache of
  **recently closed boards** (default 10, configurable).
- Closed boards are reopenable from the UI (a "recently closed" menu/button in
  the tab bar; a keyboard shortcut can be added later). Reopening restores the
  complete board state: tree, focus, mode, setup draft, conversation, virtual
  boards and analysis/search references.
- Picking a closed board when 5 tabs are open is blocked with an explanation
  until a tab is closed.
- Closing the last open tab keeps the workspace usable by replacing it with a
  fresh standard-starting-position board (or closing can be disabled for the
  last tab; see open questions).

### Analysis cache (separate from the board cache)

The board-state LRU and the analysis cache answer two different questions and
have different sizes and lifetimes:

- The **board LRU** holds interactive workspace state (game tree, conversation,
  virtual boards) for tabs the user is not looking at. It is bounded by count of
  boards (10) and is about restoring UI state cheaply.
- The **analysis cache** holds completed engine results keyed by
  `(engine, network, fen, depth, multipv, hash, threads)`. It is a pure,
  reusable computation cache shared by physical boards, virtual boards and
  conversations. It is bounded independently at **50 positions** by default
  (configurable), and an analysis result is immutable once complete.

Separating them means:

- Reopening an evicted closed board, opening another board containing the same
  position (transposed line, imported game), or returning to a position in the
  same board can reuse a completed engine result instantly instead of running
  the engine again.
- Cancelling a conversation/board or evicting it from the board LRU does not
  have to throw away expensive completed analyses.
- The board state only stores the semantic record (position, request, status,
  source, timestamps) and references/entries in the shared analysis store; the
  analysis payload can be reused while still recording which board/coach
  requested it.
- The two eviction policies can be tuned independently (board state memory vs
  engine-result memory).

`AnalysisStore` can hold both the scope/ownership records and the shared
completed-snapshot cache; the separation is conceptual and in eviction policy,
not necessarily two duplicated copies of the same lines.

### Engine and simple analysis mode (phase 1)

There is one configured engine identity for the workspace, taken from the
Analysis tab settings: engine build (`lite`, `full`, `lc0`) plus Leela network.
The coach may **not** choose a different engine or network. `LlmSettings.engine`
is removed; the LLM settings panel shows the configured analysis engine as
read-only context instead of offering a second engine configuration.

For **physical boards**, phase 1 implements one simple analysis mode only:

- At most one canonical analysis per physical board position, using the
  Analysis tab's configured engine/network and configured search parameters
  (depth, MultiPV, hash, threads).
- The Analysis tab starts/owns that analysis when it is active for the current
  position. The coach can:
  1. read the existing completed analysis;
  2. read/await the currently running analysis's results (including partial
     lines); or
  3. start an analysis with the configured Analysis-tab request only if none
     exists or is running for that position.
- The coach cannot pick a different depth, MultiPV, engine, network or other
  search parameters for a physical board, cannot create a second parallel
  analysis for the same physical position, and cannot attach an alternative
  engine analysis to a physical board. Multiple analyses per position are an
  advanced feature deferred for later.
- If the user changes Analysis-tab settings (for example a deeper depth),
  the new configured request supersedes/cancels the current analysis and
  starts the new one. Completed results remain in the analysis cache for their
  original request key.
- If the coach starts an analysis while no Analysis-tab search is running,
  the result is recorded as the physical position's analysis record and is
  displayed when the Analysis tab shows that position. Because the request is
  the same configured request, there is no parameter-precedence conflict.

For **virtual boards**, the coach uses the same configured engine/network but
may request its own finite search parameters (depth, MultiPV, hash, threads,
subject to existing caps). These analyses are stored on the virtual board and
never change or replace the physical board's analysis record. A virtual-board
analysis may reuse a completed cached analysis with the same request key.

#### Requesting a settings change

The LLM settings panel has no engine/search controls of its own. Instead it
shows the currently linked Analysis settings as read-only information and links
to the Analysis tab's settings, where the user remains the only one who can
change the engine/network/search parameters.

When the configured settings are too restrictive for what the coach needs
(for example MultiPV is 1 but the coach wants 3 lines), the coach calls a
`request_analysis_settings` tool. This never mutates settings. It records a
pending request on the conversation containing:

- the requested partial `AnalysisSettings` change;
- a short reason explaining what evidence it needs and why;
- the current settings snapshot and expected resource cost hints.

The chat renders this as an actionable card showing current versus requested
values, with actions to open the Analysis settings (preferably pre-focused on
the requested controls) and, optionally, a user-confirmed apply action. Any
suggested values are validated/snapped to allowed options and thread maxima
before display; the user decides whether to accept them considering machine
resources. The tool result tells the model that the request was shown, that the
settings are unchanged, and that it must answer with the evidence available or
explain the limitation. Pending requests expire when settings change, the
conversation resets, or the user dismisses them.

#### Why depth is not the only case

For the same engine and same request shape, a deeper/longer search is generally
at least as informed as a shallower one, and an unfinished deeper search can be
read as partial evidence. But a complete request identity also includes:

- MultiPV / number of principal variations: a depth-20, 1-line result does not
  contain the top 3 lines requested at depth 15; a higher line count needs its
  own analysis.
- Time/nodes budgets as alternatives to depth (and infinite search), which are
  not directly comparable by depth alone.
- Engine build and Leela network (explicitly out of scope for physical boards
  in phase 1).
- Hash/threads, which mainly affect speed/resource use rather than judgement,
  but are part of the cache/request key.

#### Worker scheduling

`EngineService` owns the configured worker and serializes work for now:

- A live Analysis-tab search and a coach-requested analysis for the same
  physical position/request are the same job; the coach waits on or reads it.
- A coach analysis for a virtual board while a live physical search is running
  temporarily pauses/preempts the physical search, runs the finite virtual job,
  then restores the physical search if the Analysis tab still wants it.
- If the analysis tab is not showing that position or its configured settings
  changed, stale search results are discarded using a generation counter.

### Conversations

Confirmed: one coach conversation belongs to each physical board and is part of
that board's state. Its messages, remembered positions, tool turn state and
virtual boards move with that board. Each physical board tab therefore has its
own aligned Analysis + Explanations + Search state. Switching boards switches
all three views to the new board's state. Resetting the conversation disposes
its virtual boards and cancels their pending jobs; closing the board moves the
whole board (including conversation) into the closed-board LRU cache.

### Virtual board

A **virtual board** is an explicit, named position state owned by exactly one
coach conversation. It is created and changed only through LLM tools. It has:

- an id scoped to the conversation;
- a label and optional lineage (derived from the physical board, another
  virtual board, or an edited position);
- its current FEN and an ordered list of positions/steps it has visited;
- analysis and search records attached to its positions.

Virtual boards never appear as left-pane tabs and never replace the active
physical board. The chat can still show a read-only board card inline. A tool
resolving a virtual board id only sees boards in the current conversation.

### New boards

The `+` action creates a new physical board at the standard starting position
(`START_FEN`). In the future a new board may be initialized from the active
board or an imported game; the board-creation API should accept an optional
source (`{ kind: 'start' } | { kind: 'physical', boardId } | { kind: 'pgn', ... }`)
from the start so this extension is cheap.

### Search

The Search tab searches the active physical board's focused FEN against the
position-similarity backend. The UI exposes a small surface (mode and game
count) and hides the rest behind the search settings popover. Expert mode shows
the full backend request controls, including searchable motif and steering
vector pickers with strength sliders and metadata filters.

Physical searches are recorded in `SearchStore` per board and FEN, with the
full request, response and source (`search-tab` or `coach`). A coach search of
the active physical position therefore appears in the Search tab. Virtual-board
searches stay attached to the virtual board and conversation. The search
service is an adapter behind `PositionSearchService`; the current adapter calls
the SvelteKit server proxy to `chesspos-backend`, and a direct Hugging Face
adapter can be added later behind the same interface.

## Architecture

```text
src/lib/state/
  workspace.svelte.ts         Workspace: open boards (max 5), activeBoardId,
                              create/close/reopen, closed-board LRU, shared
                              settings and services
  physical-board.svelte.ts    PhysicalBoard: tree/focus/mode/setup/preview,
                              conversation, analysis + search records
  conversation.svelte.ts      CoachConversation: Chat, history, tool budget,
                              virtual boards
  virtual-board.svelte.ts     VirtualBoard: id, label, lineage, positions, records
  analysis-store.svelte.ts    AnalysisRecord storage, shared result cache,
                              resolution and LRU
  search-store.svelte.ts      SearchRecord storage and service port
  engine-service.svelte.ts    Configured engine worker, request scheduler, jobs
  search-service.ts           Position-search port (implementation later)
src/lib/components/
  BoardTabs.svelte            Left-pane tab bar with +, x and recently closed
src/routes/+page.svelte       Thin composition/rendering only
```

### State shape (conceptual)

```ts
interface Workspace {
	boards: PhysicalBoard[]; // at most MAX_OPEN_BOARDS (5)
	activeBoardId: string;
	closedBoards: PhysicalBoard[]; // bounded LRU (default 10)
	analysisSettings: AnalysisSettings; // global engine + defaults
	llmSettings: LlmSettings; // no engine choice
	engine: EngineService;
	analyses: AnalysisStore;
	searches: SearchStore;
}

interface PhysicalBoard {
	id: string;
	title: string;
	tree: GameTree;
	focusNodeId: number;
	fen: string; // derived from focusNodeId
	mode: 'play' | 'setup';
	setupDraft: SetupPosition | null;
	preview: PreviewState | null;
	conversation: CoachConversation;
	searchState: PositionSearchState;
}

interface VirtualBoard {
	id: string;
	conversationId: string;
	label: string;
	parent: { kind: 'physical' | 'virtual'; boardId: string; fen: string } | null;
	positions: string[]; // ordered FENs visited
	currentFen: string;
}
```

`AnalysisRecord` stores `scope` (physical board or virtual board), `fen`,
`request` (including engine + network + search parameters), `status`, `source`
(`analysis-tab` or `coach`), `lines`, `raw` and timestamps. Components receive
the active board store and read records through the store; no component builds
its own engine snapshot.

### LLM tools and board references

Tools operate on board references rather than free-form FENs wherever possible:

- `virtual_board` creates a virtual board when no id is given (or evolves an
  existing one) from the current physical position, another virtual board, or a
  known position, applies moves/piece edits and returns `{ boardId, fen, ... }`.
- `analyse_position` targets `{ board: 'physical' }` or `{ boardId: virtualId }`.
  For physical boards it accepts no engine/network/search overrides in phase 1;
  for virtual boards it may accept search overrides. If a raw FEN is still
  accepted for compatibility, it is resolved to a physical tree position or a
  virtual board; unrecognised FENs are rejected.
- `get_motifs` and `render_board` take the same board/position reference.
- `search_position` targets the same references and records results on the
  target board; physical search results are read by the active board's Search
  tab. The coach has full control over the backend search request, including
  hybrid motif/piece weights, steering vectors, ANN settings and filters.
  `find_steering_vectors` discovers valid steering keys from the catalogue.
- `request_analysis_settings` records a visible settings request on the
  conversation without changing settings; the user applies changes manually
  through the linked Analysis settings.

The tool executor receives the workspace, active physical board and current
conversation from the same state objects the UI uses. It owns no engine pool.

## Invariants

1. The active physical board's focused FEN is the only reference position for
   Analysis, Search and the coach context (apart from explicitly labelled
   previews in the Analysis tab).
2. Analysis tab, Search tab and LLM context are built from the same board
   snapshot and the same analysis/search records; there is no second
   `engineSnapshot()` path.
3. Switching or closing physical boards updates all three right-pane tabs
   together.
4. The coach can only use the configured engine/network. Physical-board
   analysis is limited to the single configured request per position; only
   virtual-board analyses may override search parameters.
5. A completed analysis for a physical position is visible in the Analysis tab
   and survives tab/board switches through the cache.
6. Virtual boards are isolated to their conversation and cannot affect the
   physical board selection or tree.
7. Every job is tied to a board and position; stale results from a previous
   board, position, settings or engine are discarded.
8. Closing/resetting a conversation cancels its jobs and disposes its virtual
   boards; closing a board cancels its live work and moves state to the LRU.

## Implementation slices

Each slice starts with a Gherkin scenario in `src/features/*.feature`, a
failing unit test and, where UI or real engine behavior is involved, failing
`@e2e` steps.

1. **Workspace and physical board tabs**
   - Introduce `Workspace` and `PhysicalBoard` stores; move `GameTree`, mode,
     setup, preview and conversation ownership out of `+page.svelte`.
   - Add `BoardTabs` with `+`, `x`, active highlighting, titles, disabled `+`
     at 5 open boards, and a recently-closed menu backed by the closed-board LRU.
   - New boards start at `START_FEN`; closing the last tab keeps a fresh board.
   - Tests: create/switch/close/reopen tabs; max 5 limit; LRU eviction/reopen;
     board tree, mode, preview and conversation survive switching; right tabs
     follow the active board.

2. **Board-scoped right pane and single snapshot**
   - Make Analysis and Explanations derive from `activeBoard.fen` and the
     active board's conversation; add a single context/snapshot builder.
   - Move Analysis-tab analysis driving out of the page effect into the
     board/engine controller; implement setup/preview reference rules.
   - Tests: switching boards changes analysis context; preview does not leak
     across tabs/boards; setup disables/fences analysis; LLM context matches
     displayed analysis.

3. **EngineService, analysis records and cache**
   - Replace `EngineClient` ownership and `ToolEnginePool` with one workspace
     `EngineService` configured by Analysis settings.
   - Add `AnalysisStore` records + shared result cache (50 positions by
     default, configurable) + LRU; implement simple physical analysis mode
     (configured request only), request dedup and virtual-job
     preemption/restoration; remove engine selection from LLM tools/settings
     and link the LLM panel to Analysis settings.
   - Add `request_analysis_settings` tool, conversation request state, chat
     card and Analysis-settings handoff; the LLM never mutates settings.
   - Ensure coach analysis of a physical position records the physical record
     and appears in Analysis tab; show source/request in the tab.
   - Tests: configured-engine restriction, physical request reuse, no physical
     overrides, coach analysis appears in Analysis tab, deeper settings
     supersede, stale results dropped, cache eviction.

4. **Conversations and virtual boards**
   - Move `ExplanationChat` into `CoachConversation` owned by the physical
     board; tie position history, turn limits and virtual boards to it.
   - Add `VirtualBoard` domain and tool schemas/executor board references.
   - Allow virtual analysis with same engine + overridable search parameters;
     attach records to virtual boards; reject cross-conversation ids; dispose
     on reset/close.
   - Tests: create/evolve virtual board, virtual analysis does not change
     physical analysis/board, physical analysis still records on physical
     board, conversation isolation, reset cleanup.

5. **Position similarity search**
   - Implement the `chesspos-backend` adapter through the SvelteKit server
     proxy, the simple and expert Search tab UI, `SearchStore` records, and the
     full-coverage LLM search tools. A later adapter can query Hugging Face
     directly while keeping the same service interface.
   - Tests: search requests and errors, board/position-scoped records,
     switching boards updates the Search tab, expert concept pickers, virtual
     search stays conversation-scoped, and coach searches appear in the Search
     tab.

6. **Lifecycle, cache and cleanup**
   - Implement closed-board LRU UI/reopen flows, cancellation and disposal of
     workers/jobs/chats on close; verify no engine/worker leaks.
   - Update prompts/tool descriptions, settings migration (drop LLM engine
     settings), keyboard shortcuts and E2E coverage.
   - Run `npm run check`, `npm run lint`, `npm test`, `npm run test:e2e`.

## Decisions confirmed

- Max 5 open board tabs (configurable); closed-board LRU default 10; closed
  tabs reopenable from the UI.
- Analysis result cache default 50 positions (configurable).
- One coach conversation per physical board, part of board state.
- New boards start at the standard starting position, with a future source API
  for creating a board from another board or game.
- Phase 1 simple analysis mode: one configured engine/network and one configured
  physical analysis request per position; coach reads or starts it, never
  overrides it; virtual boards may override search parameters.
- The coach requests settings changes through `request_analysis_settings`; the
  user remains the only one who can change Analysis settings via the linked
  settings UI.
- The canonical physical position is the focused tree node; temporary display
  changes (PV preview, setup draft) never enter the game tree or change the
  physical board position.
- Search uses the server-side `chesspos-backend` proxy for now and keeps the
  service adapter boundary open for a later direct Hugging Face adapter.
- Simple search shows mode (ANN / Exact / Hybrid) and game count. Hybrid mode
  automatically selects active query motifs and enables piece reranking.
  Expert mode exposes all backend options. Clicking a result opens it in a new
  physical board. Coach searches use backend defaults for omitted fields and
  have full control over the request.
- Closing the last open tab replaces it with a fresh starting-position board.
