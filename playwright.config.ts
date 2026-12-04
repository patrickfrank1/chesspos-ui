import { defineConfig } from '@playwright/test';
import { defineBddConfig } from 'playwright-bdd';

const testDir = defineBddConfig({
	features: 'src/**/*.feature',
	steps: 'e2e/steps/**/*.ts',
	tags: '@e2e'
});

export default defineConfig({
	testDir,
	use: {
		baseURL: 'http://localhost:5173'
	},
	webServer: {
		command: 'npm run dev -- --port 5173 --strictPort',
		url: 'http://localhost:5173',
		reuseExistingServer: !process.env.CI
	}
});
