<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import EngineSettings from '#lib/components/EngineSettings.svelte';
	import type { EngineClient } from '#lib/engine/client.svelte.js';
	import { ENGINES, findEngine, variantLabel } from '#lib/engine/engines.js';
	import { replayPv } from '#lib/engine/pv.js';
	import type { AnalysisSettings } from '#lib/engine/settings.js';
	import { formatScore, scoreFromWhite } from '#lib/engine/uci.js';

	interface Props {
		client: EngineClient | null;
		fen: string;
		status: string;
		finished: boolean;
		settings: AnalysisSettings;
		threadsMax: number;
		onchange: (settings: AnalysisSettings) => void;
	}

	let { client, fen, status, finished, settings, threadsMax, onchange }: Props = $props();

	let turn = $derived<'w' | 'b'>(fen.split(' ')[1] === 'b' ? 'b' : 'w');
	let best = $derived(client && client.lines.length > 0 ? client.lines[0] : null);
	let threadsAvailable = $derived(client?.variant === 'multi');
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

	function changeEngine(value: string | undefined) {
		if (value !== 'lite' && value !== 'full') return;
		onchange({ ...settings, engine: value });
	}

	function compact(value: number | undefined): string {
		if (value === undefined) return '—';
		if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
		if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
		return String(value);
	}
</script>

<section data-testid="analysis-panel" class="flex h-full min-h-0 flex-col gap-2">
	<header class="flex shrink-0 flex-col gap-1 border-b pb-2">
		<div class="flex items-center gap-2">
			<Select.Root type="single" value={settings.engine} onValueChange={changeEngine}>
				<Select.Trigger
					class="min-w-0 flex-1"
					size="sm"
					data-testid="engine-select"
					aria-label="Engine"
				>
					{findEngine(settings.engine).name}
				</Select.Trigger>
				<Select.Content>
					{#each ENGINES as option (option.id)}
						<Select.Item
							value={option.id}
							label={option.name}
							data-testid={`engine-option-${option.id}`}
						>
							<span class="flex flex-col gap-0.5">
								<span>{option.name}</span>
								<span class="text-muted-foreground text-xs">{option.size}</span>
							</span>
						</Select.Item>
					{/each}
				</Select.Content>
			</Select.Root>

			<Button
				variant="outline"
				size="sm"
				data-testid="analysis-pause"
				disabled={!canToggle}
				onclick={toggle}
			>
				{client?.search === 'paused' ? 'Resume' : 'Pause'}
			</Button>

			<EngineSettings {settings} {threadsAvailable} {threadsMax} {onchange} />
		</div>

		<p
			data-testid="engine-status"
			class="truncate text-xs text-muted-foreground"
			aria-live="polite"
		>
			{#if client === null}
				Starting the engine…
			{:else if client.status === 'error'}
				<span class="text-destructive">Engine error: {client.error}</span>
			{:else}
				{client.engine.name} ({variantLabel(client.variant)}) · {state}
			{/if}
		</p>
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

		{#if settings.advanced}
			<p class="text-muted-foreground text-xs tabular-nums" data-testid="advanced-stats">
				Nodes {compact(best.nodes)} · Speed {compact(best.nps)} n/s · Sel. depth {best.seldepth ??
					'—'} · Hash {best.hashfull !== undefined ? `${Math.round(best.hashfull / 10)}%` : '—'}
			</p>
		{/if}

		<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
			<ol data-testid="analysis-lines" class="flex shrink-0 flex-col gap-2 text-sm">
				{#each client.lines as line (line.multipv)}
					<li data-testid="analysis-line" class="flex gap-2">
						<span class="w-14 shrink-0 tabular-nums">
							{line.score ? formatScore(scoreFromWhite(line.score, turn)) : '—'}
						</span>
						<span data-testid="analysis-moves" class="min-w-0">
							{replayPv(client.fen, line.pv)}
						</span>
					</li>
				{/each}
			</ol>

			{#if settings.raw}
				<pre
					data-testid="raw-log"
					class="bg-muted shrink-0 rounded-md p-2 text-xs whitespace-pre-wrap">{client.raw.join(
						'\n'
					)}</pre>
			{/if}
		</div>
	{:else}
		<p class="text-muted-foreground text-sm" data-testid="analysis-thinking">Thinking…</p>
	{/if}
</section>
