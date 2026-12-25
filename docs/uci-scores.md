# UCI and conversation score conventions

## Raw UCI scores

UCI `info` lines report scores **from the side to move's point of view**:

- `score cp 34` means +0.34 pawns for the side to move.
- `score mate 3` means the side to move can force mate; a negative value means the side to move is being mated.
- `wdl win draw loss` is likewise from the side to move's perspective.

The raw UCI engine log therefore changes meaning depending on whose turn it is. Do not expose these side-to-move scores directly to the user or the LLM without converting them.

## User-facing and conversation scores

All scores shown in the UI and included in the coach's context, tool results and conversation use **White's point of view**:

- `+` (and `M`) always favors White.
- `-` (and `-M`) always favors Black.

The conversion is implemented by `scoreFromWhite` in `src/lib/engine/uci.ts` for structured scores and by `convertUciLineToWhite` for raw UCI lines. LLM context formatting labels the convention and converts raw UCI excerpts before including them. `score cp 34` in a Black-to-move position is therefore shown as `-0.34` in both formatted lines and converted raw excerpts.

Rule: any score entering the user-facing conversation or an LLM tool result/context must already be White-perspective and labelled as such.
