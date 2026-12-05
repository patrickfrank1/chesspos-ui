import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import {
	downloadPercent,
	downloadWasm,
	type DownloadDeps,
	type DownloadProgress
} from '../lib/engine/download.js';

const feature = await loadFeature('./engine-download.feature');

describeFeature(feature, ({ Scenario }) => {
	Scenario('Report the download progress', ({ Given, When, Then, And }) => {
		let response: Response;
		const progresses: DownloadProgress[] = [];
		let blob: Blob | null = null;
		let url = '';

		const deps: DownloadDeps = {
			fetch: () => Promise.resolve(response),
			createObjectURL: (value) => {
				blob = value;
				return 'blob:engine';
			}
		};

		Given('a WebAssembly file in two chunks of {int} bytes', (_ctx, bytes: number) => {
			const body = new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(new Uint8Array(bytes).fill(1));
					controller.enqueue(new Uint8Array(bytes).fill(2));
					controller.close();
				}
			});

			response = new Response(body, {
				headers: { 'content-length': String(bytes * 2) }
			});
		});

		When('the engine file is downloaded', async () => {
			url = await downloadWasm('/engine.wasm', (progress) => progresses.push(progress), deps);
		});

		Then('the download starts at {int} percent', (_ctx, percent: number) => {
			expect(downloadPercent(progresses[0])).toBe(percent);
		});

		And('the download reaches {int} percent', (_ctx, percent: number) => {
			expect(progresses.map((progress) => downloadPercent(progress))).toContain(percent);
		});

		And('the download finishes at {int} percent', (_ctx, percent: number) => {
			expect(downloadPercent(progresses[progresses.length - 1])).toBe(percent);
		});

		And('the engine file is handed over as a blob', () => {
			expect(url).toBe('blob:engine');
			expect(blob).toBeInstanceOf(Blob);
			expect(blob?.type).toBe('application/wasm');
			expect(blob?.size).toBe(100);
		});
	});

	Scenario('There is no percentage without a size', ({ Given, When, Then }) => {
		let progress: DownloadProgress;

		Given('a download with no known size', () => {
			progress = { loaded: 10, total: 0 };
		});

		When('the progress is shown', () => {
			expect(downloadPercent(progress)).toBeNull();
		});

		Then('there is no percentage', () => {
			expect(downloadPercent(progress)).toBeNull();
		});
	});
});
