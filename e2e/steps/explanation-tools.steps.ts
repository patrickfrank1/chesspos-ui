import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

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
	{ type: 'reasoning-start', id: 'reasoning-1' },
	{
		type: 'reasoning-delta',
		id: 'reasoning-1',
		delta: 'I should show the key position after Qd6.'
	},
	{ type: 'reasoning-end', id: 'reasoning-1' },
	{ type: 'tool-input-start', toolCallId: 'call-1', toolName: 'render_board' },
	{
		type: 'tool-input-available',
		toolCallId: 'call-1',
		toolName: 'render_board',
		input: {
			fen: BOARD_FEN,
			highlights: ['d1'],
			arrows: [{ from: 'd1', to: 'd8' }],
			caption: 'Queen ready to invade'
		}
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
		input: { fen: BOARD_FEN }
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
		delta:
			'The board below, after ...Qd6, shows the queen ready to invade. **Key idea:** the queen controls the centre.'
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

Given(
	'the chat API returns a motif tool call, then a board tool call, then a markdown reply',
	async ({ page }) => {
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
			if (requestCount === 2) {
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
	}
);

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
	followUpBody = '';
	await page.route('**/api/chat', async (route) => {
		requestCount += 1;
		if (requestCount > 1) followUpBody = JSON.stringify(route.request().postDataJSON());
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
	await expect(page.getByTestId('chat-board')).toBeVisible({ timeout: 30000 });
});

Then('the board uses the shared piece set', async ({ page }) => {
	const board = page.getByTestId('chat-board');
	await expect(board.locator('[data-piece="wq"]').first()).toBeVisible();
	await expect(board.locator('[data-piece="bk"]').first()).toBeVisible();
});

Then('the board highlights {string}', async ({ page }, square: string) => {
	const board = page.getByTestId('chat-board');
	await expect(board.locator(`g[data-square="${square}"] .marker-square`)).toBeVisible();
});

Then('the board draws an arrow', async ({ page }) => {
	await expect(page.getByTestId('chat-board').getByTestId('board-arrows')).toBeVisible();
});

Then('the chat renders markdown that references the board', async ({ page }) => {
	await expect(page.getByText(/board below/i).first()).toBeVisible({ timeout: 30000 });
	await expect(page.locator('strong').first()).toContainText('Key idea', { timeout: 30000 });
});

Then('the activity is framed like a tool call', async ({ page }) => {
	const activity = page.getByTestId('chat-activity').last();
	await expect(activity).toBeVisible({ timeout: 30000 });
	await expect(activity).toHaveClass(/rounded-md/);
	await expect(activity).toHaveClass(/border/);
	await expect(activity.locator('summary')).toContainText('reasoning step');
});

When('I open the activity group', async ({ page }) => {
	await page.getByTestId('chat-activity').last().locator('summary').click();
});

Then('the activity group shows the reasoning trace', async ({ page }) => {
	await expect(page.getByText('I should show the key position after Qd6.')).toBeVisible({
		timeout: 30000
	});
});

Then('the board appears after the reply text', async ({ page }) => {
	const message = page.getByTestId('chat-message-assistant').last();
	const text = message.getByText(/board below/i).last();
	const board = message.getByTestId('chat-board').last();

	await expect(text).toBeVisible({ timeout: 30000 });
	await expect(board).toBeVisible({ timeout: 30000 });
	const textBox = await text.boundingBox();
	const boardBox = await board.boundingBox();
	expect(textBox).not.toBeNull();
	expect(boardBox).not.toBeNull();
	expect(textBox!.y).toBeLessThan(boardBox!.y);
});

Then('the reply text appears once', async ({ page }) => {
	await expect(page.getByText(/board below/i)).toHaveCount(1);
});

Then('the follow-up chat request contains the board FEN', () => {
	expect(followUpBody).toContain(BOARD_FEN);
	expect(followUpBody).toContain('"rendered":true');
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
