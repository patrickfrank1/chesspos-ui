# Chess board: implementation plan

## Goal

The first vertical slice of the app: a playable chess board on the left half of the screen, with position setup, FEN and PGN import, and a move history that tracks sub-variations. The right half stays empty.

## Scope, itemized

| #   | Feature                | What it involves                                                                                                                      |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Layout                 | Board fills the left half; the right half stays empty; the left column holds the widgets below the board.                             |
| 2   | Resizing               | A draggable divider between the halves; the board fills the left pane's width.                                                        |
| 3   | Legal move play        | Click and drag moves for both sides, legal moves only, promotion, castling, en passant, check, checkmate and draw detection.          |
| 4   | Setup by drag and drop | Piece palette, placing pieces, removing pieces by dragging off the board, clearing, starting position, side to move, castling rights. |
| 5   | FEN import             | Paste a FEN, validate it, and start a new game from it.                                                                               |
| 6   | PGN import             | Paste a game, load its main line, and start from its last position.                                                                   |
| 7   | Import widget          | The UI for 5 and 6, plus the Play / Setup switch, below the board.                                                                    |
| 8   | Move history           | The moves of the current line, including sub-variations, with the current move highlighted.                                           |

Out of scope: engine analysis with Stockfish, anything in the right half, persistence, user accounts, multi-game PGN files.

## What the dependencies already cover

Verified against the installed sources (cm-chessboard 8.15.8, chess.js 1.4.0), not just the docs.

| Need                         | Covered by                                                                                                                                         | Gaps                                                                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Chess rules                  | chess.js: `moves()`, `move()`, `undo()`, check, mate and draw detection, castling, en passant                                                      | None                                                                                                                                            |
| FEN                          | chess.js: `load()`, `validateFen()` (returns an error message), `put()`, `remove()`, `setTurn()`, `setCastlingRights()`, `clear()`, `fen()`        | None                                                                                                                                            |
| Moving pieces on the board   | cm-chessboard: `enableMoveInput(handler, color)`; click-click and drag, mouse and touch; validation callback; both colours when no colour is given | None                                                                                                                                            |
| Promotion                    | cm-chessboard: `PromotionDialog` extension, with keyboard support and screen reader announcements                                                  | None                                                                                                                                            |
| Highlighting                 | cm-chessboard: `Markers` extension with `addLegalMovesMarkers()`, `addMarker()`, automatic markers for the moved piece                             | None                                                                                                                                            |
| Resizing                     | cm-chessboard: follows the width of its container through a `ResizeObserver`                                                                       | We must supply the resizable container.                                                                                                         |
| PGN, main line               | chess.js: `loadPgn()` reads headers, a `FEN` tag and comments; tolerant of non-standard notation                                                   | It reads only the first continuation of each move, and `pgn()` never writes variations.                                                         |
| Setup by drag and drop       | cm-chessboard: `setPiece()`, `getPiece()`, `getPosition()`                                                                                         | No palette, no dragging a piece onto the board from outside, no side-to-move or castling controls, no way to remove a piece by dragging it off. |
| Move history with variations | Nothing                                                                                                                                            | chess.js keeps a flat list and has no game tree.                                                                                                |

Stockfish is not involved in this feature.

### Consequences for the design

- **Own move tree.** chess.js cannot hold variations, so `GameTree` is our own module. Each node stores the move, the resulting FEN and its children. chess.js still decides legality and generates SAN.
- **PGN variations are not imported.** Only the main line is read, which is why a custom PGN tokenizer is not needed.
- **Setup mode is mostly ours.** cm-chessboard handles moving pieces already on the board. The palette, dragging off the board, and the position metadata form are custom code.

## Decisions

Confirmed with the user:

- Resizing by dragging a divider between the left and right halves; the board fills the left pane.
- Both sides are played by the user, alternately; no engine.
- Sub-variations are created only by stepping back and playing a different move. Variations from imported PGNs are not shown.
- A PGN with several games loads only the first game.
- One import box auto-detects whether the input is a FEN or a PGN.
- Setup mode includes the palette, deleting by dragging off the board, clear and starting position, and side to move and castling rights.
- Navigation: first, previous, next and last buttons, plus clicking a move in the list.
- The screen lives on the home route and replaces the current welcome message.

Defaults, not separately confirmed:

- Order below the board: import widget first, then history; the left column scrolls.
- Play / Setup switch sits in the import widget.
- Leaving setup requires a position chess.js accepts, which means exactly one king per side.
- Importing a FEN or PGN, or confirming a setup position, starts a new tree and discards the current one.

## Architecture

| Piece                                    | Responsibility                                                                                                                                                            |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/components/ChessBoard.svelte`   | Thin cm-chessboard wrapper. Extends its `fen` and `orientation` props with a move callback and mode (play or setup). Owns the `Markers` and `PromotionDialog` extensions. |
| `src/lib/chess/game-tree.ts`             | The move tree: root position, current node, children per move, stepping, and adding a move as a child or sibling. No DOM.                                                 |
| `src/lib/chess/fen.ts`                   | FEN validation. Replaces the current try/catch wrapper with `validateFen()` so the error message can be shown.                                                            |
| `src/lib/chess/pgn.ts`                   | PGN import for the main line, using chess.js.                                                                                                                             |
| `src/lib/chess/import.ts`                | Detects whether input is a FEN or a PGN and returns the result or an error.                                                                                               |
| `src/lib/components/ImportWidget.svelte` | One paste box, import button, error message, Play / Setup switch.                                                                                                         |
| `src/lib/components/MoveHistory.svelte`  | Nested move list, current move highlighted, navigation buttons.                                                                                                           |
| `src/lib/components/SetupPalette.svelte` | Piece palette and position controls.                                                                                                                                      |
| `src/routes/+page.svelte`                | Split pane layout and the state that ties the board and widgets together.                                                                                                 |

State lives in the page component and is passed down as props; no store is needed for this slice. The board remains a dumb view of the current FEN.

## Slices

Each slice begins with its Gherkin scenario, which must fail before implementation. Logic is covered by unit tests; board interactions are covered end to end, because the test DOM has no layout.

### 1. Layout

Deliver the split pane, the empty right half, the scrollable left column, and the empty slots for the widgets.

Draft scenario (`@e2e`):

```gherkin
Scenario: The board fills the left half
  Given the home page is open
  When the layout has rendered
  Then the board is on the left half
  And the right half is empty
```

### 2. Playable board

Add the move callback, both colours of input, legal-target markers, the last-move marker, promotion and game status. One chess.js instance, owned by the page, validates every move and supplies the new FEN.

Draft scenarios (`@e2e`):

```gherkin
Scenario: Play a legal move
  Given the home page is open in play mode
  When I move the piece from e2 to e4
  Then the board shows a white pawn on e4
  And the move history shows "e4"

Scenario: An illegal move is rejected
  Given the home page is open in play mode
  When I move the piece from e2 to e5
  Then the board still shows a white pawn on e2

Scenario: Promote a pawn
  Given the board shows a position with a white pawn on b7
  When I move the pawn from b7 to b8
  Then I can choose a queen
  And the board shows a white queen on b8
```

Also confirm here that Playwright can drive cm-chessboard's mouse handling, before later slices depend on it.

### 3. Move tree and history

Implement `GameTree` with unit tests, then the history widget with nesting, highlight and navigation. Playing a move from an earlier node adds a variation.

Draft scenarios (unit):

```gherkin
Scenario: Add a variation by stepping back
  Given a game with the moves "e4 e5"
  When I step back to the position after "e4"
  And I play "c5"
  Then the tree has two continuations after "e4"
  And the history shows "e5" and "c5" as variations

Scenario: Step through the main line
  Given a game with the moves "e4 e5 Nf3"
  When I step to the first move
  Then the current move is "e4"
```

Draft scenario (`@e2e`): navigating with the buttons and clicking a move updates the board.

### 4. FEN import

Replace `isValidFen()` with a helper that returns the chess.js error message. Wire the import box and detection. Use `validateFen()` for the message and start a new tree from the position.

Draft scenarios:

```gherkin
Scenario: Import a valid FEN
  Given the import box contains the starting FEN
  When I import it
  Then the board shows the starting position
  And a new move history starts

Scenario: Reject an invalid FEN
  Given the import box contains "not-a-fen"
  When I import it
  Then I see an error explaining what is wrong
```

Detection itself is unit tested with a table of FEN and PGN samples.

### 5. Setup mode

Palette drag (pointer events, so it stays testable), placement with `setPiece()`, deletion when a drag leaves the board, clear, starting position, side to move and castling rights. Confirming builds a FEN and starts a new game.

Draft scenarios:

```gherkin
Scenario: Place a piece from the palette
  Given setup mode is open on an empty board
  When I drag a black knight onto d5
  Then the board shows a black knight on d5

Scenario: Remove a piece by dragging it off the board
  Given setup mode shows a white rook on a1
  When I drag the rook off the board
  Then a1 is empty

Scenario: Start from the set-up position
  Given setup mode shows a legal position with black to move
  When I start playing
  Then the board shows that position
  And it is black's turn
```

Confirm the drag-off cancel reason early in this slice; it is read from the source but not yet run.

### 6. PGN import

Load the main line with chess.js, take the first game, and start the tree at the final position.

Draft scenarios:

```gherkin
Scenario: Import a game
  Given the import box contains a PGN with the moves "e4 e5 Nf3"
  When I import it
  Then the board shows the position after "Nf3"
  And the history lists "e4", "e5" and "Nf3"

Scenario: Import a file with several games
  Given the import box contains a PGN with two games
  When I import it
  Then only the first game is loaded
```

The second scenario settles the open question about how chess.js treats a second game in the text.

## Verification

Before finishing each slice, run the CI checks:

```bash
npm run check
npm run lint
npm test
npm run test:e2e
```

## Open risks

- **Multiple games in one PGN:** chess.js may throw or silently take the first game. The slice 6 scenario will settle it; if it throws, we split on the next game's headers before calling `loadPgn()`.
- **End-to-end dragging:** not yet tried with Playwright against cm-chessboard. Confirmed at the start of slice 2.
- **Drag-off deletion:** relies on the `movedOutOfBoard` cancel reason. Confirmed at the start of slice 5.
