# AGENTS.md

- This is a SvelteKit (Svelte 5) project.
- Use the `context7` MCP server to look up current documentation for any library or framework before writing code against it.
- When writing or editing Svelte components/modules, load the `svelte-code-writer` and `svelte-core-bestpractices` skills and follow them.
- Follow test-driven development, specifically behaviour-driven development: write the Gherkin scenario (Given/When/Then) as a failing test before implementing any code, then implement until it passes.

## Chess stack

- Board UI: `src/lib/components/ChessBoard.svelte`, a Svelte 5 wrapper around `cm-chessboard` (`fen` and `orientation` props).
- Position rules and validation: `chess.js`, wrapped by `isValidFen` in `src/lib/chess/fen.ts`.
- Engine: `stockfish` (Stockfish.js 19, GPL-3.0). Prefer the `lite-single` flavor in the browser; it needs no cross-origin isolation headers.
- Engine (Leela): `lczero-wasm` (lc0, GPL-3.0-or-later). Its wasm and workers come from the npm package; the networks and ONNX models are generated into `static/lc0` (gitignored), see `docs/lc0-assets.md`.
- Use these Context7 library IDs when looking up their docs:
  - `/shaack/cm-chessboard` — chessboard rendering, input, extensions
  - `/jhlywa/chess.js` — FEN validation, legal moves, game state
  - `/nmrugg/stockfish.js` — WASM engine, worker setup, UCI commands
  - `/patrickfrank1/lczero-wasm` — lc0 WebAssembly worker, ONNX Runtime Web backend, networks

## Writing tests

1. Add a scenario to a `src/**/*.feature` file using Given/When/Then. Tag features that have E2E steps with `@e2e`; untagged features run only at the unit level.
2. Add or update the unit step definitions in a `src/**/*.test.ts` file.
3. Add or update the E2E step definitions in `e2e/steps/**/*.ts` for `@e2e` features.
4. Run the step, watch it fail, then implement the behaviour.

Unit/component tests use `@amiceli/vitest-cucumber` and `@testing-library/svelte`:

```ts
import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { render, screen } from '@testing-library/svelte';
import { expect } from 'vitest';

const feature = await loadFeature('./my-feature.feature'); // relative to this test file

describeFeature(feature, ({ Scenario }) => {
	Scenario('Scenario name from the .feature file', ({ Given, When, Then }) => {
		Given('some precondition', () => {
			render(MyComponent);
		});
		When('an action happens', () => {
			// act
		});
		Then('an outcome is visible', () => {
			// `_ctx` is the Vitest context; step values follow it
			expect(screen.getByRole('button')).toBeTruthy();
		});
	});
});
```

E2E tests use `playwright-bdd` with Playwright fixtures:

```ts
import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

Given('some precondition', async ({ page }) => {
	await page.goto('/');
});
```

Commands: `npm test` (unit, single run), `npm run test:watch`, `npm run test:coverage`, `npm run test:e2e` (runs `bddgen` then Playwright). Generated tests, reports, and coverage output are git-ignored.

## Styling

- Styling uses Tailwind CSS 4 and shadcn-svelte (preset `nova`, base color `neutral`).
- Global theme variables live in `src/app.css`. The chessboard palette is exposed as `--color-board-light`, `--color-board-dark`, `--color-square-*` tokens.
- Add shadcn components with `npx shadcn-svelte@latest add <name>`; they are generated into `src/lib/components/ui/` using the `#lib` aliases from `components.json`.
- Prefer semantic classes (`bg-background`, `text-muted-foreground`, `border-border`), the `cn()` helper from `#lib/utils.js`, and existing shadcn components over custom markup. Load the `shadcn-svelte` skill when working on UI.

## Before finishing

Run the same checks as CI against any code you change:

```bash
npm run check
npm run lint
npm test
npm run test:e2e
```

If Playwright reports that Chromium is missing, install it once with `npx playwright install chromium`.
