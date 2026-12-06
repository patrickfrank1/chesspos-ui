import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, Then } = createBdd();

const BOARD_FEN = '4k3/8/8/8/8/8/8/3QK3 w - - 0 1';
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function sse(chunks: object[]): string {
	return [
		...chunks.flatMap((chunk) => [`data: ${JSON.stringify(chunk)}`, '']),
		'data: [DONE]',
		''
	].join('\n');
}

const BOARD_TOOL_SSE = sse([
	{ type: 'start' },
	{ type: 'tool-input-start', toolCallId: 'call-1', toolName: 'render_board' },
	{
		type: 'tool-input-available',
		toolCallId: 'call-1',
		toolName: 'render_board',
		input: { fen: START_FEN }
	},
	{ type: 'finish', finishReason: 'tool-calls' }
]);

const MOTIF_TOOL_SSE = sse([
	{ type: 'start' },
	{ type: 'tool-input-start', toolCallId: 'call-2', toolName: 'get_motifs' },
	{
		type: 'tool-input-available',
		toolCallId: 'call-2',
		toolName: 'get_motifs',
		input: { fen: START_FEN }
	},
	{ type: 'finish', finishReason: 'tool-calls' }
]);

const ANALYSIS_TOOL_SSE = sse([
	{ type: 'start' },
	{ type: 'tool-input-start', toolCallId: 'call-3', toolName: 'analyse_position' },
	{
		type: 'tool-input-available',
		toolCallId: 'call-3',
		toolName: 'analyse_position',
		input: { fen: BOARD_FEN, depth: 8 }
	},
	{ type: 'finish', finishReason: 'tool-calls' }
]);

const RUNNING_ANALYSIS_TOOL_SSE = sse([
	{ type: 'start' },
	{ type: 'tool-input-start', toolCallId: 'call-4', toolName: 'analyse_position' },
	{
		type: 'tool-input-available',
		toolCallId: 'call-4',
		toolName: 'analyse_position',
		input: { fen: START_FEN }
	},
	{ type: 'finish', finishReason: 'tool-calls' }
]);

const BOARD_REPLY_SSE = sse([
	{ type: 'start' },
	{ type: 'text-start', id: 'text-1' },
	{
		type: 'text-delta',
		id: 'text-1',
		delta: 'Here is the board. **Key idea:** the queen controls the centre.'
	},
	{ type: 'text-end', id: 'text-1' },
	{ type: 'finish' }
]);

const MOTIF_REPLY_SSE = sse([
	{ type: 'start' },
	{ type: 'text-start', id: 'text-2' },
	{ type: 'text-delta', id: 'text-2', delta: 'The motif summary is above.' },
	{ type: 'text-end', id: 'text-2' },
	{ type: 'finish' }
]);

const ANALYSIS_REPLY_SSE = sse([
	{ type: 'start' },
	{ type: 'text-start', id: 'text-3' },
	{ type: 'text-delta', id: 'text-3', delta: 'The analysis is above.' },
	{ type: 'text-end', id: 'text-3' },
	{ type: 'finish' }
]);

const RUNNING_ANALYSIS_REPLY_SSE = sse([
	{ type: 'start' },
	{ type: 'text-start', id: 'text-4' },
	{ type: 'text-delta', id: 'text-4', delta: 'The running analysis is above.' },
	{ type: 'text-end', id: 'text-4' },
	{ type: 'finish' }
]);

let requestCount = 0;
let followUpBody = '';

Given('the chat API returns a board tool call and then a markdown reply', async ({ page }) => {
	requestCount = 0;
	followUpBody = '';
	await page.route('**/api/chat', async (route) => {
		requestCount += 1;
		if (requestCount === 1) {
			await route.fulfill({
				status: 200,
				contentType: 'text/event-stream',
				body: BOARD_TOOL_SSE
			});
			return;
		}
		followUpBody = JSON.stringify(route.request().postDataJSON());
		await route.fulfill({
			status: 200,
			contentType: 'text/event-stream',
			body: BOARD_REPLY_SSE
		});
	});
});

Given('the chat API returns a motif tool call and then a reply', async ({ page }) => {
	requestCount = 0;
	followUpBody = '';
	await page.route('**/api/chat', async (route) => {
		requestCount += 1;
		if (requestCount === 1) {
			await route.fulfill({
				status: 200,
				contentType: 'text/event-stream',
				body: MOTIF_TOOL_SSE
			});
			return;
		}
		followUpBody = JSON.stringify(route.request().postDataJSON());
		await route.fulfill({
			status: 200,
			contentType: 'text/event-stream',
			body: MOTIF_REPLY_SSE
		});
	});
});

Given('the chat API returns an analysis tool call and then a reply', async ({ page }) => {
	requestCount = 0;
	followUpBody = '';
	await page.route('**/api/chat', async (route) => {
		requestCount += 1;
		if (requestCount === 1) {
			await route.fulfill({
				status: 200,
				contentType: 'text/event-stream',
				body: ANALYSIS_TOOL_SSE
			});
			return;
		}
		followUpBody = JSON.stringify(route.request().postDataJSON());
		await route.fulfill({
			status: 200,
			contentType: 'text/event-stream',
			body: ANALYSIS_REPLY_SSE
		});
	});
});

Given('the chat API returns a running analysis tool call and then a reply', async ({ page }) => {
	requestCount = 0;
	followUpBody = '';
	await page.route('**/api/chat', async (route) => {
		requestCount += 1;
		if (requestCount === 1) {
			await route.fulfill({
				status: 200,
				contentType: 'text/event-stream',
				body: RUNNING_ANALYSIS_TOOL_SSE
			});
			return;
		}
		followUpBody = JSON.stringify(route.request().postDataJSON());
		await route.fulfill({
			status: 200,
			contentType: 'text/event-stream',
			body: RUNNING_ANALYSIS_REPLY_SSE
		});
	});
});

Given('the chat API always returns a tool call', async ({ page }) => {
	requestCount = 0;
	await page.route('**/api/chat', async (route) => {
		requestCount += 1;
		const body = sse([
			{ type: 'start' },
			{
				type: 'tool-input-start',
				toolCallId: `call-${requestCount}`,
				toolName: 'get_motifs'
			},
			{
				type: 'tool-input-available',
				toolCallId: `call-${requestCount}`,
				toolName: 'get_motifs',
				input: { fen: START_FEN }
			},
			{ type: 'finish', finishReason: 'tool-calls' }
		]);
		await route.fulfill({
			status: 200,
			contentType: 'text/event-stream',
			body
		});
	});
});

Then('the chat renders a mini board', async ({ page }) => {
	await expect(page.getByTestId('mini-board')).toBeVisible({ timeout: 30000 });
});

Then('the board shows white and black pieces', async ({ page }) => {
	const board = page.getByTestId('mini-board');
	await expect(board).toContainText('♙');
	await expect(board).toContainText('♟');
	await expect(board).toContainText('♕');
	await expect(board).toContainText('♛');
});

Then('the chat renders markdown', async ({ page }) => {
	await expect(page.locator('strong').first()).toContainText('Key idea', { timeout: 30000 });
});

Then('the follow-up chat request contains the board output', () => {
	expect(followUpBody).toContain('mini-board');
});

Then('the chat shows the tool result {string}', async ({ page }, text: string) => {
	await expect(
		page.getByTestId('chat-message-assistant').last().locator('summary').filter({ hasText: text })
	).toBeVisible({ timeout: 30000 });
});

Then('the follow-up chat request contains {string}', async ({ page }, text: string) => {
	await expect(page.getByTestId('explanation-panel')).toBeVisible();
	await expect.poll(() => followUpBody, { timeout: 10000 }).toContain(text);
});

Then('the chat shows the tool limit notice', async ({ page }) => {
	await expect(page.getByTestId('tool-limit')).toBeVisible({ timeout: 30000 });
});

Then('the chat makes at most {int} requests', async ({ page }, count: number) => {
	await expect(page.getByTestId('explanation-panel')).toBeVisible();
	expect(requestCount).toBeLessThanOrEqual(count);
});
