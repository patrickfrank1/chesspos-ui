import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { readFile, readdir, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect } from 'vitest';
import { saveDebugFrame, startDebugSession, stopDebugSession } from '../lib/debug/session-store.js';

const feature = await loadFeature('./debug-session-store.feature');
const ROOT = join(tmpdir(), 'chesspos-debug-session-test');

afterAll(async () => {
	await rm(ROOT, { recursive: true, force: true });
});

describeFeature(feature, ({ Scenario }) => {
	let error: unknown;

	Scenario('Record a debug session', ({ Given, When, Then, And }) => {
		Given('a clean debug session directory', async () => {
			await rm(ROOT, { recursive: true, force: true });
			await mkdir(ROOT, { recursive: true });
			error = undefined;
		});

		When('a debug session starts with id {string}', async (_ctx, sessionId: string) => {
			await startDebugSession(ROOT, {
				sessionId,
				startedAt: '2026-01-01T00:00:00.000Z'
			});
		});

		And('a debug frame is saved at index {int}', async (_ctx, index: number) => {
			await saveDebugFrame(ROOT, {
				sessionId: 'session-1',
				index,
				timestamp: '2026-01-01T00:00:00.500Z',
				image: new Uint8Array([1, 2, 3])
			});
		});

		And('the debug session stops with {int} frame', async (_ctx, frameCount: number) => {
			await stopDebugSession(ROOT, {
				sessionId: 'session-1',
				stoppedAt: '2026-01-01T00:00:02.000Z',
				frameCount
			});
		});

		Then('the session manifest has {int} frame', async (_ctx, frameCount: number) => {
			const manifest = JSON.parse(
				await readFile(join(ROOT, 'session-1', 'manifest.json'), 'utf8')
			) as { frameCount: number };
			expect(manifest.frameCount).toBe(frameCount);
		});

		And('the session directory contains {string}', async (_ctx, file: string) => {
			expect(await readdir(join(ROOT, 'session-1'))).toContain(file);
		});

		And('the frames log records frame {int}', async (_ctx, index: number) => {
			const log = await readFile(join(ROOT, 'session-1', 'frames.jsonl'), 'utf8');
			expect(JSON.parse(log.trim())).toMatchObject({ index, file: 'frame-0001.png' });
		});
	});

	Scenario('Reject an invalid session id', ({ Given, When, Then }) => {
		Given('a clean debug session directory', async () => {
			await rm(ROOT, { recursive: true, force: true });
			await mkdir(ROOT, { recursive: true });
			error = undefined;
		});

		When('a debug session starts with id {string}', async (_ctx, sessionId: string) => {
			try {
				await startDebugSession(ROOT, {
					sessionId,
					startedAt: '2026-01-01T00:00:00.000Z'
				});
			} catch (caught) {
				error = caught;
			}
		});

		Then('the debug session fails with {string}', (_ctx, text: string) => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toContain(text);
		});
	});

	Scenario('Reject an empty debug frame', ({ Given, When, Then, And }) => {
		Given('a clean debug session directory', async () => {
			await rm(ROOT, { recursive: true, force: true });
			await mkdir(ROOT, { recursive: true });
			error = undefined;
		});

		When('a debug session starts with id {string}', async (_ctx, sessionId: string) => {
			await startDebugSession(ROOT, {
				sessionId,
				startedAt: '2026-01-01T00:00:00.000Z'
			});
		});

		And('an empty debug frame is saved', async () => {
			try {
				await saveDebugFrame(ROOT, {
					sessionId: 'session-2',
					index: 0,
					timestamp: '2026-01-01T00:00:00.500Z',
					image: new Uint8Array()
				});
			} catch (caught) {
				error = caught;
			}
		});

		Then('the debug session fails with {string}', (_ctx, text: string) => {
			expect(error).toBeInstanceOf(Error);
			expect((error as Error).message).toContain(text);
		});
	});
});
