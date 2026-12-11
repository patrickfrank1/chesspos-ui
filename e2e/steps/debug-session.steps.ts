import { readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect } from '@playwright/test';
import { createBdd } from 'playwright-bdd';

const { Given, When, Then } = createBdd();

let sessionId = '';

Given('the debug recorder uses a synthetic screen', async ({ page }) => {
	await page.evaluate(() => {
		const mediaDevices = navigator.mediaDevices ?? {};
		Object.defineProperty(navigator, 'mediaDevices', {
			configurable: true,
			value: mediaDevices
		});
		Object.defineProperty(mediaDevices, 'getDisplayMedia', {
			configurable: true,
			value: () => {
				const canvas = document.createElement('canvas');
				canvas.width = 320;
				canvas.height = 240;
				const context = canvas.getContext('2d');
				if (!context) throw new Error('No canvas context for the synthetic debug screen.');
				let tick = 0;
				setInterval(() => {
					context.fillStyle = tick++ % 2 === 0 ? '#00ff00' : '#ff0000';
					context.fillRect(0, 0, canvas.width, canvas.height);
				}, 100);
				return canvas.captureStream(4);
			}
		});
	});
});

When('I start the debug session', async ({ page }) => {
	await page.getByTestId('debug-session').click();
	await expect(page.getByTestId('debug-recording')).toBeVisible({ timeout: 10000 });
});

When('the debug recorder captures at least {int} frames', async ({ page }, count: number) => {
	await expect
		.poll(
			async () => {
				const text = await page.getByTestId('debug-recording').textContent();
				return Number(text?.match(/(\d+)\s*$/)?.[1] ?? 0);
			},
			{ timeout: 15000 }
		)
		.toBeGreaterThanOrEqual(count);
});

When('I stop the debug session', async ({ page }) => {
	await page.getByTestId('debug-session').click();
	await expect(page.getByTestId('debug-saved')).toBeVisible({ timeout: 10000 });
});

Then('the debug session saved at least {int} screenshots', async ({ page }, count: number) => {
	const saved = (await page.getByTestId('debug-saved').textContent()) ?? '';
	sessionId = saved.match(/\.debug\/sessions\/([^\s]+)/)?.[1] ?? '';
	expect(sessionId, `session id not found in "${saved}"`).not.toBe('');

	const directory = join(process.cwd(), '.debug', 'sessions', sessionId);
	try {
		const files = await readdir(directory);
		const frames = files.filter((file) => /^frame-\d+\.png$/.test(file));
		expect(frames.length).toBeGreaterThanOrEqual(count);

		const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8')) as {
			frameCount: number;
			stoppedAt?: string;
		};
		expect(manifest.frameCount).toBeGreaterThanOrEqual(count);
		expect(manifest.stoppedAt).toBeTruthy();
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});
