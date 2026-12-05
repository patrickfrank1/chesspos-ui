<script lang="ts">
	import ComingSoon from '#lib/components/ComingSoon.svelte';
	import type { EngineClient } from '#lib/engine/client.svelte.js';
	import { variantLabel } from '#lib/engine/engines.js';

	interface Props {
		client: EngineClient | null;
	}

	let { client }: Props = $props();
</script>

<section data-testid="analysis-panel" class="flex h-full min-h-0 flex-col">
	<div class="flex shrink-0 items-center border-b pb-2">
		<p data-testid="engine-status" class="text-sm" aria-live="polite">
			{#if client === null}
				Starting the engine…
			{:else if client.status === 'error'}
				<span class="text-destructive">Engine error: {client.error}</span>
			{:else if client.status === 'ready'}
				{client.engine.name} ({variantLabel(client.variant)}), ready
			{:else}
				Loading {client.engine.name}…
			{/if}
		</p>
	</div>

	<div class="min-h-0 flex-1">
		<ComingSoon
			title="Analysis"
			description="The engine is connected. The analysis view comes next."
		/>
	</div>
</section>
