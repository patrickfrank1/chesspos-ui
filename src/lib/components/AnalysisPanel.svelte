<script lang="ts">
	import CopyIcon from '@lucide/svelte/icons/copy';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import EngineSettings from '#lib/components/EngineSettings.svelte';
	import type { AnalysisLine, EngineClient } from '#lib/engine/client.svelte.js';
	import { downloadPercent } from '#lib/engine/download.js';
	import {
		ENGINE_FAMILIES,
		engineFamilyId,
		findEngineFamily,
		variantLabel
	} from '#lib/engine/engines.js';
	import { findLc0Network } from '#lib/engine/lc0.js';
	import { tokenizePv, type PvMoveToken } from '#lib/engine/pv.js';
	import type { PreviewState } from '#lib/engine/preview.js';
	import type { AnalysisSettings } from '#lib/engine/settings.js';
	import { formatScore, scoreFromWhite } from '#lib/engine/uci.js';
	import type { EngineContext } from '#lib/llm/context.js';
	import type { AnalysisSource } from '#lib/state/analysis-store.svelte.js';
	import { cn } from '#lib/utils.js';

	interface Props {
		client: EngineClient | null;
		snapshot: EngineContext | null;
		source?: AnalysisSource | null;
		settingsOpen?: boolean;
		fen: string;
		preview: PreviewState | null;
		status: string;
		finished: boolean;
		settings: AnalysisSettings;
		onchange: (settings: AnalysisSettings) => void;
		onpreview: (multipv: number, index: number, pv: string[]) => void;
		oncopy: (pv: string[]) => void;
		onpause?: () => void;
		onresume?: () => void;
	}

	let {
		client,
		snapshot,
		source = null,
		settingsOpen = $bindable(false),
		fen,
		preview,
		status,
		finished,
		settings,
		onchange,
		onpreview,
		oncopy,
		onpause,
		onresume
	}: Props = $props();

	// A real space, so the variation reads as one string and copies as one.
	const TOKEN_SEPARATOR = ' ';

	function isPreviewed(multipv: number, token: PvMoveToken): boolean {
		return preview?.multipv === multipv && preview.moves[token.index] === token.uci;
	}

	function isActivePreview(multipv: number, token: PvMoveToken): boolean {
		return isPreviewed(multipv, token) && preview?.moves.length === token.index + 1;
	}

	let turn = $derived<'w' | 'b'>(fen.split(' ')[1] === 'b' ? 'b' : 'w');
	let family = $derived(engineFamilyId(settings.engine));
	let lines = $derived(snapshot?.lines ?? []);
	let raw = $derived(snapshot?.raw ?? []);
	let best = $derived(lines[0] ?? null);
	let threadsAvailable = $derived(
		client?.variant === 'multi' && client?.engine.kind === 'stockfish'
	);
	let threadsMax = $derived(client?.maxThreads ?? 1);
	let engineState = $derived(
		client === null
			? 'starting'
			: client.status === 'error'
				? 'failed'
				: client.status === 'loading'
					? 'loading'
					: client.fen !== fen && snapshot
						? 'ready (cached)'
						: client.search === 'idle'
							? 'ready'
							: client.search
	);
	let engineLabel = $derived(
		client === null
			? ''
			: `${client.engine.name}${
					client.engine.kind === 'lc0' ? ` · ${findLc0Network(settings.network).name}` : ''
				} (${variantLabel(client.variant)})`
	);
	let canToggle = $derived(
		client !== null && client.status === 'ready' && !finished && client.fen === fen
	);
	let percent = $derived.by(() => downloadPercent(client?.download ?? null));
	let rawElement: HTMLPreElement | null = $state(null);
	let followRaw = $state(true);

	$effect(() => {
		// Reading the log length keeps the scroll pinned as lines arrive.
		void raw.length;
		if (followRaw && rawElement) rawElement.scrollTop = rawElement.scrollHeight;
	});

	function followOutput() {
		if (!rawElement) return;
		followRaw = rawElement.scrollHeight - rawElement.scrollTop - rawElement.clientHeight < 8;
	}
	let scoreText = $derived(best?.score ? formatScore(scoreFromWhite(best.score, turn)) : '—');
	let timeText = $derived(best?.time !== undefined ? `${(best.time / 1000).toFixed(2)}s` : '—');

	function toggle() {
		if (client?.search === 'paused') {
			if (onresume) onresume();
			else client.resume();
		} else if (client) {
			if (onpause) onpause();
			else client.pause();
		}
	}

	function changeFamily(value: string | undefined) {
		if (value === 'lc0') {
			onchange({ ...settings, engine: 'lc0' });
		} else if (value === 'stockfish') {
			onchange({ ...settings, engine: settings.engine === 'full' ? 'full' : 'lite' });
		}
	}

	function compact(value: number | undefined): string {
		if (value === undefined) return '—';
		if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
		if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
		return String(value);
	}

	function wdlText(wdl: NonNullable<AnalysisLine['wdl']>): string {
		const total = wdl.win + wdl.draw + wdl.loss;
		if (total <= 0) return '—';

		return `${Math.round((wdl.win / total) * 100)} / ${Math.round((wdl.draw / total) * 100)} / ${Math.round((wdl.loss / total) * 100)}%`;
	}
</script>

<section data-testid="analysis-panel" class="flex h-full min-h-0 flex-col gap-2">
	<header class="flex shrink-0 flex-col gap-1 border-b pb-2">
		<div class="flex items-center gap-2">
			<Select.Root type="single" value={family} onValueChange={changeFamily}>
				<Select.Trigger
					class="min-w-0 flex-1"
					size="sm"
					data-testid="engine-select"
					aria-label="Engine"
				>
					{findEngineFamily(family).name}
				</Select.Trigger>
				<Select.Content>
					{#each ENGINE_FAMILIES as option (option.id)}
						<Select.Item
							value={option.id}
							label={option.name}
							title={`${option.description} ${option.size}`}
							data-testid={`engine-option-${option.id}`}
						>
							<span class="flex flex-col gap-0.5">
								<span>{option.name}</span>
								<span class="text-muted-foreground text-xs">{option.description}</span>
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

			<EngineSettings
				bind:open={settingsOpen}
				{settings}
				{threadsAvailable}
				{threadsMax}
				{onchange}
			/>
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
				{engineLabel} · {engineState}
				{#if source}
					<span> · <span data-testid="analysis-source">{source}</span></span>
				{/if}
			{/if}
		</p>
	</header>

	{#if client === null}
		<p class="text-muted-foreground text-sm" data-testid="analysis-thinking">
			Starting the engine…
		</p>
	{:else if client.status === 'loading'}
		{#if percent !== null}
			<div class="flex items-center gap-2" data-testid="engine-progress">
				<Progress value={percent} class="h-1.5 flex-1" />
				<span class="text-muted-foreground text-xs tabular-nums">{percent}%</span>
			</div>
			<p class="text-muted-foreground text-sm">Downloading {client.engine.name}…</p>
		{:else}
			<p class="text-muted-foreground text-sm" data-testid="analysis-thinking">
				Starting the engine…
			</p>
		{/if}
	{:else if client.status === 'error'}
		<p class="text-muted-foreground text-sm">
			Analysis is unavailable while the engine is not running.
		</p>
	{:else if finished}
		<p class="text-sm" data-testid="analysis-finished">{status}</p>
	{:else if best}
		<dl
			class="flex shrink-0 flex-wrap items-baseline gap-x-5 gap-y-1 text-sm"
			data-testid="analysis-stats"
		>
			<div class="flex items-baseline gap-1">
				<dt class="text-muted-foreground text-xs">Depth</dt>
				<dd class="tabular-nums" data-testid="analysis-depth">{best.depth}</dd>
			</div>
			<div class="flex items-baseline gap-1">
				<dt
					class="text-muted-foreground text-xs"
					title="From White's point of view: + favors White, - favors Black"
				>
					Eval (White)
				</dt>
				<dd class="tabular-nums" data-testid="analysis-score">{scoreText}</dd>
			</div>
			<div class="flex items-baseline gap-1">
				<dt class="text-muted-foreground text-xs">Time</dt>
				<dd class="tabular-nums" data-testid="analysis-time">{timeText}</dd>
			</div>
		</dl>

		{#if settings.advanced}
			<dl class="grid shrink-0 grid-cols-2 gap-x-4 gap-y-1 text-xs" data-testid="advanced-stats">
				<div class="flex items-baseline gap-1.5">
					<dt class="text-muted-foreground" title="Selective depth">Sel. depth</dt>
					<dd class="tabular-nums" data-testid="adv-seldepth">{best.seldepth ?? '—'}</dd>
				</div>
				<div class="flex items-baseline gap-1.5">
					<dt class="text-muted-foreground">Nodes</dt>
					<dd class="tabular-nums" data-testid="adv-nodes">{compact(best.nodes)}</dd>
				</div>
				<div class="flex items-baseline gap-1.5">
					<dt class="text-muted-foreground" title="Nodes per second">Speed</dt>
					<dd class="tabular-nums" data-testid="adv-nps">{compact(best.nps)} n/s</dd>
				</div>
				<div class="flex items-baseline gap-1.5">
					<dt class="text-muted-foreground" title="Transposition table usage">Hash</dt>
					<dd class="tabular-nums" data-testid="adv-hash">
						{best.hashfull !== undefined ? `${Math.round(best.hashfull / 10)}%` : '—'}
					</dd>
				</div>
				<div class="flex items-baseline gap-1.5">
					<dt class="text-muted-foreground" title="Tablebase hits">TB hits</dt>
					<dd class="tabular-nums" data-testid="adv-tbhits">{compact(best.tbhits)}</dd>
				</div>
				<div class="flex items-baseline gap-1.5">
					<dt class="text-muted-foreground" title="Win / draw / loss">W/D/L</dt>
					<dd class="tabular-nums" data-testid="adv-wdl">
						{best.wdl ? wdlText(best.wdl) : '—'}
					</dd>
				</div>
				{#if client.engine.kind === 'lc0' || best.movesleft !== undefined}
					<div class="flex items-baseline gap-1.5">
						<dt class="text-muted-foreground" title="Estimated plies left">Moves left</dt>
						<dd class="tabular-nums" data-testid="adv-movesleft">{best.movesleft ?? '—'}</dd>
					</div>
				{/if}
				{#if client.engine.kind === 'lc0' || best.eps !== undefined}
					<div class="flex items-baseline gap-1.5">
						<dt class="text-muted-foreground" title="Edge policy score">EPS</dt>
						<dd class="tabular-nums" data-testid="adv-eps">{best.eps ?? '—'}</dd>
					</div>
				{/if}
				{#if best.cpuload !== undefined}
					<div class="flex items-baseline gap-1.5">
						<dt class="text-muted-foreground">CPU</dt>
						<dd class="tabular-nums" data-testid="adv-cpuload">{best.cpuload}%</dd>
					</div>
				{/if}
			</dl>
		{/if}

		<div class="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
			<ol data-testid="analysis-lines" class="flex shrink-0 flex-col gap-2 text-sm">
				{#each lines as line (line.multipv)}
					{@const tokens = tokenizePv(fen, line.pv)}
					<li data-testid="analysis-line" class="flex items-start gap-2">
						<span class="w-14 shrink-0 tabular-nums">
							{line.score ? formatScore(scoreFromWhite(line.score, turn)) : '—'}
						</span>
						<span data-testid="analysis-moves" class="h-18 min-w-0 flex-1 overflow-y-auto">
							<!-- prettier-ignore -->
							{#each tokens as token (token.key)}{#if token.spaceBefore}{TOKEN_SEPARATOR}{/if}{#if token.kind === 'move'}{@render pvMoveButton(line, token)}{:else}<span class="text-muted-foreground align-middle">{token.text}</span>{/if}{/each}
						</span>
						<Button
							variant="ghost"
							size="icon-xs"
							class="shrink-0"
							data-testid="pv-copy"
							aria-label="Copy variation"
							title="Copy variation"
							onclick={() => oncopy(line.pv)}
						>
							<CopyIcon />
						</Button>
					</li>
				{/each}
			</ol>

			{#if settings.raw}
				<p class="text-muted-foreground shrink-0 text-xs">
					Raw UCI output — engine scores are from the side to move.
				</p>
				<pre
					bind:this={rawElement}
					onscroll={followOutput}
					data-testid="raw-log"
					class="bg-muted min-h-40 flex-1 overflow-y-auto rounded-md p-2 text-xs whitespace-pre-wrap">{raw.join(
						'\n'
					)}</pre>
			{/if}
		</div>
	{:else}
		<p class="text-muted-foreground text-sm" data-testid="analysis-thinking">Thinking…</p>
	{/if}
</section>

{#snippet pvMoveButton(line: AnalysisLine, token: PvMoveToken)}
	<Button
		variant="ghost"
		size="xs"
		class={cn(
			'h-6 align-middle px-1 font-mono',
			isPreviewed(line.multipv, token) && 'bg-muted',
			isActivePreview(line.multipv, token) &&
				'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground'
		)}
		data-testid="pv-move"
		data-from={token.from}
		data-to={token.to}
		aria-label={token.san}
		aria-current={isActivePreview(line.multipv, token) ? 'true' : undefined}
		onclick={() => onpreview(line.multipv, token.index, line.pv)}
	>
		{token.san}
	</Button>
{/snippet}
