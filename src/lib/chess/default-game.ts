import type { GameNode, GameTree } from './game-tree.svelte.js';
import { parsePgn, type PgnGame } from './pgn.js';

/** Kasparov–Topalov, Wijk aan Zee 1999. */
export const DEFAULT_GAME_PGN = `[Event "Tournament in Wijk aan Zee (annotated by G. Kasparov)"]
[Site "http://gameknot.com/"]
[Date "1999.01.20"]
[Round "-"]
[White "Kasparov, G."]
[Black "Topalov, V."]
[Result "1-0"]
[WhiteElo "2812"]
[BlackElo "2700"]
[Variant "Standard"]
[ECO "B07"]
[Opening "Pirc Defense"]
[StudyName "Kasparov vs Topalov 1999 annotated"]
[ChapterName "Kasparov, G. - Topalov, V."]
[ChapterURL "https://lichess.org/study/2dSemwq2/V5j7jbIj"]
[Annotator "https://lichess.org/@/Tatanpower"]
[Orientation "white"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`;

/** Zero-based ply index of 23...Qd6. */
export const DEFAULT_GAME_TARGET_PLY = 45;

export function defaultGame(): PgnGame | null {
	const parsed = parsePgn(DEFAULT_GAME_PGN);
	return parsed.ok ? parsed.game : null;
}

/**
 * Resets the tree to the annotated game and selects 23...Qd6. The return value
 * is the selected node, or null if the PGN could not be parsed.
 */
export function loadDefaultGame(tree: GameTree): GameNode | null {
	const game = defaultGame();
	if (!game) return null;

	tree.reset(game.startFen);
	let target: GameNode | null = null;

	for (let index = 0; index < game.moves.length; index += 1) {
		const node = tree.addMove(game.moves[index]);
		if (index === DEFAULT_GAME_TARGET_PLY) target = node;
	}

	if (target) tree.goTo(target);
	return target;
}
