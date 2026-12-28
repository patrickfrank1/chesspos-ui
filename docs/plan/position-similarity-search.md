# Position similarity search

## Status

Implemented against `chesspos-backend` through a server-side proxy. A direct
Hugging Face search adapter is deferred to a later phase; the service interface
keeps that option open.

## Decisions

- The query position is the active physical board's canonical focused FEN.
- Search is disabled in setup mode and ignores PV previews.
- The primary Search tab surface has the search mode (`ann`, `exact`, `hybrid`)
  and the number of games.
- Default grouping is by game. Simple Hybrid mode automatically selects active
  query motifs and enables piece reranking (`motif_strength: 1`,
  `piece_strength: 1`).
- All other backend options live in the Search settings popover behind Expert
  mode: grouping, candidate limit, ANN parameters, exact retrieval, motif and
  piece strengths, motif weights, steering vectors, square and piece-type
  weights, and all position/game filters.
- Expert mode has searchable motif and steering vector pickers with strength
  sliders. Active query motifs are seeded into the hybrid motif weights.
- Clicking a result opens its position in a new physical board tab.
- Search settings persist in localStorage.
- Results are stored per physical board and FEN with the full request,
  response and source. Coach searches of a physical position appear in the
  Search tab; virtual-board searches stay in the conversation.
- The SvelteKit server proxy at `/api/chesspos/[...path]` injects the bearer
  key from `CHESSPOS_API_URL` / `CHESSPOS_API_KEY`, enforces a path/method
  allowlist and forwards cancellation. No backend key is exposed to the browser.

## LLM tools

- `search_position` accepts the full backend search request shape. Omitted
  fields use backend defaults, independent of the Search tab's simple
  settings. It records results on the physical or virtual target board and
  returns ranked positions/games, scores, explanations, game metadata, timings
  and the next cursor.
- `find_steering_vectors` searches the steering catalogue so the coach can
  discover valid keys before steering a request.
- Motif weights are relative weights from 0 to 4 (below 1 downweights, 0
  disables); negative weighting is only available through steering vectors.

## Direct Hugging Face phase

The UI and coach depend on `PositionSearchService`, not on HTTP details. A
future adapter can implement the same method with data from Hugging Face.

True direct browser access is constrained by LanceDB's native/Node bindings,
query embedding generation (the model must run somewhere), credentials for
private repositories, CORS and the cost of vector search over a full dataset.
A later spike should choose between:

1. a server/worker adapter that reads Hugging Face data and searches LanceDB;
2. a browser-loadable exported index plus ONNX Runtime Web/WebGPU query
   embedding generation; or
3. a hosted inference/search endpoint.

The API adapter remains the working implementation until that spike confirms
the best direct-access path.
