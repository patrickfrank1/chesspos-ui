import { describeFeature, loadFeature } from '@amiceli/vitest-cucumber';
import { cleanup, render, screen } from '@testing-library/svelte';
import { expect } from 'vitest';
import LandingPage from '../routes/+page.svelte';

const feature = await loadFeature('./landing-page.feature');

describeFeature(feature, ({ Scenario, AfterEachScenario }) => {
	AfterEachScenario(() => {
		cleanup();
	});

	Scenario('Visitor sees the welcome message', ({ Given, When, Then }) => {
		Given('a visitor opens the landing page', () => {
			render(LandingPage);
		});

		When('the page has loaded', () => {
			// Rendering the component is synchronous, so there is nothing to wait for.
		});

		Then('they see the heading {string}', (_ctx, heading: string) => {
			expect(screen.getByRole('heading', { level: 1, name: heading })).toBeTruthy();
		});
	});
});
