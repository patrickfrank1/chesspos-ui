<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import type { EngineClient } from '#lib/engine/client.svelte.js';
	import { variantLabel } from '#lib/engine/engines.js';
	import { replayPv } from '#lib/engine/pv.js';
	import { formatScore, scoreFromWhite } from '#lib/engine/uci.js';

	interface Props {
		client: EngineClient | null;
		fen: string;
		status: string;
		finished: boolean;
	}

	let { client, fen, status, finished }: Props = $props();

	let turn = $derived<'w' | 'b'>(fen.split(' ')[1] === 'b' ? 'b' : 'w');
	let best = $derived(client && client.lines.length > 0 ? client.lines[0] : null);
	let state = $derived(
		client === null
			? 'starting'
			: client.status === 'error'
				? 'failed'
				: client.status === 'loading'
					? 'loading'
					: client.search === 'idle'
						? 'ready'
						: client.search
	);
	let canToggle = $derived(client !== null && client.status === 'ready' && !finished);
	let scoreText = $derived(best?.score ? formatScore(scoreFromWhite(best.score, turn)) : '—');
	let timeText = $derived(best?.time !== undefined ? `${(best.time / 1000).toFixed(2)}s` : '—');

	function toggle() {
		if (client?.search === 'paused') client.resume();
		else client?.pause();
	}
</script>

<section data-testid="analysis-panel" class="flex h-full min-h-0 flex-col gap-2">
	<header class="flex shrink-0 items-center justify-between gap-2 border-b pb-2">
		<p data-testid="engine-status" class="min-w-0 truncate text-sm" aria-live="polite">
			{#if client === null}
				Starting the engine…
			{:else if client.status === 'error'}
				<span class="text-destructive">Engine error: {client.error}</span>
			{:else}
				{client.engine.name} ({variantLabel(client.variant)}) · {state}
			{/if}
		</p>

		<Button
			variant="outline"
			size="sm"
			data-testid="analysis-pause"
			disabled={!canToggle}
			onclick={toggle}
		>
			{client?.search === 'paused' ? 'Resume' : 'Pause'}
		</Button>
	</header>

	{#if client === null || client.status === 'loading'}
		<p class="text-muted-foreground text-sm" data-testid="analysis-thinking">Loading the engine…</p>
	{:else if client.status === 'error'}
		<p class="text-muted-foreground text-sm">
			Analysis is unavailable while the engine is not running.
		</p>
	{:else if finished}
		<p class="text-sm" data-testid="analysis-finished">{status}</p>
	{:else if best}
		<dl class="grid shrink-0 grid-cols-3 gap-2">
			<div>
				<dt class="text-muted-foreground text-xs">Depth</dt>
				<dd class="text-sm tabular-nums" data-testid="analysis-depth">{best.depth}</dd>
			</div>
			<div>
				<dt class="text-muted-foreground text-xs">Eval</dt>
				<dd class="text-sm tabular-nums" data-testid="analysis-score">{scoreText}</dd>
			</div>
			<div>
				<dt class="text-muted-foreground text-xs">Time</dt>
				<dd class="text-sm tabular-nums" data-testid="analysis-time">{timeText}</dd>
			</div>
		</dl>

		<ol
			data-testid="analysis-lines"
			class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto text-sm"
		>
			{#each client.lines as line (line.multipv)}
				<li data-testid="analysis-line" class="flex gap-2">
					<span class="w-14 shrink-0 tabular-nums">
						{line.score ? formatScore(scoreFromWhite(line.score, turn)) : '—'}
					</span>
					<span data-testid="analysis-moves" class="min-w-0">{replayPv(client.fen, line.pv)}</span>
				</li>
			{/each}
		</ol>
	{:else}
		<p class="text-muted-foreground text-sm" data-testid="analysis-thinking">Thinking…</p>
	{/if}
</section>
