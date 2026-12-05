import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, render, screen } from '@testing-library/svelte';
import { fireEvent } from '@testing-library/svelte';
import { expect } from 'vitest';
import EngineSettings from '../lib/components/EngineSettings.svelte';
import { DEFAULT_SETTINGS } from '../lib/engine/settings.js';

const feature = await loadFeature('./engine-settings-panel.feature');

function renderSettings(threadsAvailable: boolean) {
	render(EngineSettings, {
		settings: DEFAULT_SETTINGS,
		threadsAvailable,
		threadsMax: 8,
		onchange: () => {}
	});
}

function threadTrigger(): HTMLButtonElement {
	return screen.getByTestId<HTMLButtonElement>('setting-threads');
}

describeFeature(feature, ({ Scenario }) => {
	Scenario('Threads are disabled on a single-threaded engine', ({ Given, When, Then, And }) => {
		Given('the analysis settings for a single-threaded engine', () => {
			cleanup();
			renderSettings(false);
		});

		When('I open the settings popover', async () => {
			await fireEvent.click(screen.getByTestId('analysis-settings'));
		});

		Then('the thread control is disabled', () => {
			expect(threadTrigger().disabled).toBe(true);
		});

		And('it explains that threads need the multi-threaded engine', () => {
			expect(screen.getByText('Threads need the multi-threaded engine.')).toBeTruthy();
		});
	});

	Scenario('Threads are available on a multi-threaded engine', ({ Given, When, Then }) => {
		Given('the analysis settings for a multi-threaded engine', () => {
			cleanup();
			renderSettings(true);
		});

		When('I open the settings popover', async () => {
			await fireEvent.click(screen.getByTestId('analysis-settings'));
		});

		Then('the thread control is enabled', () => {
			expect(threadTrigger().disabled).toBe(false);
		});
	});
});
