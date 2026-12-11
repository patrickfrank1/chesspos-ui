import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import {
	currentTabDisplayMediaOptions,
	type CurrentTabDisplayMediaOptions
} from '../lib/debug/display-media.js';

const feature = await loadFeature('./debug-display-media.feature');

describeFeature(feature, ({ Scenario }) => {
	let options: CurrentTabDisplayMediaOptions;

	Scenario('Capture the current tab', ({ When, Then, And }) => {
		When('the debug display-media options are built', () => {
			options = currentTabDisplayMediaOptions();
		});

		Then('they prefer the current tab', () => {
			expect(options.preferCurrentTab).toBe(true);
		});

		And('they include the current browser surface', () => {
			expect(options.selfBrowserSurface).toBe('include');
			expect(options.surfaceSwitching).toBe('include');
		});

		And('they request video at {int} frames per second', (_ctx, fps: number) => {
			expect(options.video).toMatchObject({ frameRate: fps });
		});

		And('they do not request audio', () => {
			expect(options.audio).toBe(false);
		});
	});
});
