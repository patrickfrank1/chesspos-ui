import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
	viteConfig,
	defineConfig({
		// vitest-cucumber runs each step as its own test, so keep the DOM
		// between steps and clean up per scenario instead.
		plugins: [svelteTesting({ autoCleanup: false })],
		test: {
			environment: 'jsdom',
			include: ['src/**/*.test.ts'],
			coverage: {
				reporter: ['text', 'html']
			}
		}
	})
);
