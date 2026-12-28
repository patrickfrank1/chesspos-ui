import { expect, type Page } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

const MATCH_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';

interface CapturedSearchRequest {
	query?: { fen?: string };
	hybrid?: { motif_weights?: Record<string, number> };
	steering?: { key: string; strength: number }[];
}

let lastSearchRequest: CapturedSearchRequest | null = null;

function searchResponse(fen: string) {
	return {
		dataset: { snapshot_version: 'snap-e2e', schema_version: 1 },
		query: { fen, position_hash: '0123456789abcdef', steering: [] },
		group_by: 'game',
		count: 1,
		candidate_count: 12,
		reranked: true,
		results: [
			{
				rank: 1,
				best_position: {
					game_id: 'fedcba9876543210',
					ply: 14,
					fen: MATCH_FEN,
					position_hash: 'fedcba9876543210',
					n_pieces: 32,
					white_elo: 2700,
					black_elo: 2650,
					year: 2024,
					utc_date: '2024-05-06',
					result: '1-0',
					split: 'test'
				},
				game: {
					game_id: 'fedcba9876543210',
					white: 'Carlsen, Magnus',
					black: 'Nepomniachtchi, Ian',
					white_elo: 2700,
					black_elo: 2650,
					result: '1-0',
					utc_date: '2024-05-06',
					year: 2024,
					event: 'Test Event',
					site: 'Test Site',
					round: '1',
					eco: 'C65',
					eco_id: 1,
					n_plies: 40,
					split: 'test',
					source_id: 1
				},
				match_count: 2,
				scores: { semantic: 0.9, motif: 0.5, piece: 0.4, final: 0.97 },
				explanations: { matched_motifs: ['TAC-14'], motif_scores: { 'TAC-14': 0.8 } }
			}
		],
		next_cursor: null,
		timing_ms: { total: 37.4 }
	};
}

function sse(chunks: object[]): string {
	return [
		...chunks.flatMap((chunk) => [`data: ${JSON.stringify(chunk)}`, '']),
		'data: [DONE]',
		''
	].join('\n');
}

async function mockSearchApi(page: Page) {
	lastSearchRequest = null;
	await page.route('**/api/chesspos/positions/search', async (route) => {
		const body = route.request().postDataJSON() as CapturedSearchRequest;
		lastSearchRequest = body;
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify(searchResponse(body.query?.fen ?? ''))
		});
	});
}

Given('the search API returns a game match', async ({ page }) => {
	await mockSearchApi(page);
});

Given('the steering catalogue API returns a fork vector', async ({ page }) => {
	await page.route('**/api/chesspos/steering-vectors**', async (route) => {
		await route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify({
				items: [
					{
						vector_id: 'theme:fork',
						code: 'theme:fork',
						kind: 'lichess_theme',
						name: 'Fork',
						description: 'A fork theme',
						family: 'tactics',
						representation: 'single_position'
					}
				],
				count: 1,
				limit: 200,
				next_cursor: null
			})
		});
	});
});

When('I start a position search', async ({ page }) => {
	await page.getByTestId('search-submit').click();
});

Then('the Search tab shows the match {string}', async ({ page }, player: string) => {
	await expect(page.getByTestId('search-result-1')).toBeVisible({ timeout: 15000 });
	await expect(page.getByTestId('search-result-1')).toContainText(player);
	await expect(page.getByTestId('search-result-1').locator('.cm-chessboard')).toBeVisible();
});

When('I open the result on a new board', async ({ page }) => {
	await page.getByTestId('search-result-open-1').click();
});

When('I open the search settings', async ({ page }) => {
	await page.getByTestId('search-settings').click();
});

Then('the search settings hide advanced options', async ({ page }) => {
	await expect(page.getByTestId('search-expert-mode')).toBeVisible();
	await expect(page.getByTestId('setting-candidate-limit')).toHaveCount(0);
});

When('I turn on search expert mode', async ({ page }) => {
	await page.getByTestId('search-expert-mode').click();
	await expect(page.getByTestId('setting-candidate-limit')).toBeVisible();
});

When('I search for motif {string} and select it', async ({ page }, id: string) => {
	await page.getByTestId('search-motif-search').fill(id);
	await page.getByTestId(`search-motif-option-${id}`).click();
});

When('I search for steering vector {string} and select it', async ({ page }, name: string) => {
	await page.getByTestId('search-steering-search').fill(name);
	await expect(page.getByTestId('search-steering-option-theme:fork')).toBeVisible({
		timeout: 15000
	});
	await page.getByTestId('search-steering-option-theme:fork').click();
});

When('I set the steering strength to {string}', async ({ page }, raw: string) => {
	await page.getByTestId('search-steering-strength-theme:fork').evaluate((element, value) => {
		const input = element as HTMLInputElement;
		input.value = value;
		input.dispatchEvent(new Event('input', { bubbles: true }));
	}, raw);
});

When('I apply the search settings', async ({ page }) => {
	await page.getByTestId('search-settings-apply').click();
});

Then(
	'the last search request includes motif {string} with weight {int} and steering {string} strength {string}',
	({ page }, motifId: string, weight: number, steeringKey: string, rawStrength: string) => {
		void page;
		expect(lastSearchRequest).not.toBeNull();
		const request = lastSearchRequest;
		expect(request?.hybrid?.motif_weights?.[motifId]).toBe(weight);
		expect(request?.steering).toContainEqual({
			key: steeringKey,
			strength: Number(rawStrength)
		});
	}
);

Given('the chat API returns a search tool call and then a reply', async ({ page }) => {
	let requestCount = 0;
	const toolSse = sse([
		{ type: 'start' },
		{ type: 'tool-input-start', toolCallId: 'search-call', toolName: 'search_position' },
		{
			type: 'tool-input-available',
			toolCallId: 'search-call',
			toolName: 'search_position',
			input: { limit: 3, group_by: 'game' }
		},
		{ type: 'finish', finishReason: 'tool-calls' }
	]);
	const replySse = sse([
		{ type: 'start' },
		{ type: 'text-start', id: 'search-text' },
		{
			type: 'text-delta',
			id: 'search-text',
			delta: 'The similar positions are in the Search tab.'
		},
		{ type: 'text-end', id: 'search-text' },
		{ type: 'finish' }
	]);
	await page.route('**/api/chat', async (route) => {
		requestCount += 1;
		await route.fulfill({
			status: 200,
			contentType: 'text/event-stream',
			body: requestCount === 1 ? toolSse : replySse
		});
	});
});

Then('the Search tab marks a coach search', async ({ page }) => {
	await expect(page.getByTestId('search-source-coach')).toBeVisible();
});
