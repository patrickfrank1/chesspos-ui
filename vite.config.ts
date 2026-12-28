import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Build a standalone Node server for the Docker image.
			adapter: adapter()
		})
	],
	// Pre-bundle the LLM SDK so a fresh dev server does not reload the page
	// while the first test is waiting for the board. The Svelte bindings use
	// runes, so they must stay outside the esbuild optimizer.
	optimizeDeps: {
		exclude: ['@ai-sdk/svelte'],
		include: [
			'ai',
			'@ai-sdk/openai',
			'@ai-sdk/deepseek',
			'@ai-sdk/moonshotai',
			'@ai-sdk/zai',
			'@ai-sdk/openai-compatible'
		]
	}
});
