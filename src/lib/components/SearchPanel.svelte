<script lang="ts">
	import SearchIcon from '@lucide/svelte/icons/search';
	import ChessBoard from '#lib/components/ChessBoard.svelte';
	import SearchSettings from './SearchSettings.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { activeMotifIds } from '#lib/search/active-motifs.js';
	import {
		DEFAULT_SEARCH_TIMEOUT_MS,
		isAbortError,
		runSearchRequest
	} from '#lib/search/execution.js';
	import {
		buildSearchRequest,
		withSearchMode,
		type PositionSearchSettings
	} from '#lib/search/settings.js';
	import type { SteeringVectorMetadata } from '#lib/search/types.js';
	import {
		UNAVAILABLE_SEARCH_SERVICE,
		type PositionSearchService,
		type SearchStore
	} from '#lib/state/search-store.svelte.js';

	interface Props {
		boardId: string;
		fen: string;
		setupMode?: boolean;
		settings: PositionSearchSettings;
		store: SearchStore;
		service?: PositionSearchService | null;
		canOpenNewBoard?: boolean;
		searchTimeoutMs?: number;
		onchange: (settings: PositionSearchSettings) => void;
		onopenboard: (fen: string) => void;
	}

	let {
		boardId,
		fen,
		setupMode = false,
		settings,
		store,
		service = null,
		canOpenNewBoard = true,
		searchTimeoutMs = DEFAULT_SEARCH_TIMEOUT_MS,
		onchange,
		onopenboard
	}: Props = $props();

	let loading = $state(false);
	let error = $state('');
	let settingsOpen = $state(false);
	let steeringVectors = $state.raw<SteeringVectorMetadata[]>([]);
	let steeringLoading = $state(false);
	let steeringError = $state('');
	let catalogRequested = false;
	let abortController: AbortController | null = null;
	let generation = 0;

	let activeMotifs = $derived.by(() => {
		try {
			return activeMotifIds(fen);
		} catch {
			return [];
		}
	});
	let record = $derived(store.getPhysical(boardId, fen));
	let results = $derived(record?.response.results ?? []);

	async function loadSteeringCatalog() {
		if (catalogRequested || !service?.listAllSteeringVectors) return;
		catalogRequested = true;
		steeringLoading = true;
		steeringError = '';
		try {
			steeringVectors = await service.listAllSteeringVectors();
		} catch (caught) {
			catalogRequested = false;
			steeringError = caught instanceof Error ? caught.message : 'Steering catalogue unavailable.';
		} finally {
			steeringLoading = false;
		}
	}

	$effect(() => {
		// A different board or position invalidates an in-flight request.
		void boardId;
		void fen;
		return () => {
			generation += 1;
			abortController?.abort();
			abortController = null;
			loading = false;
			error = '';
		};
	});

	async function runSearch() {
		if (setupMode || loading) return;
		generation += 1;
		const current = generation;
		abortController?.abort();
		abortController = new AbortController();
		loading = true;
		error = '';
		const targetBoardId = boardId;
		const targetFen = fen;
		const request = buildSearchRequest(settings, targetFen, activeMotifs);
		try {
			const searchService = service ?? UNAVAILABLE_SEARCH_SERVICE;
			const response = await runSearchRequest((signal) => searchService.search(request, signal), {
				timeoutMs: searchTimeoutMs,
				signal: abortController.signal
			});
			if (current !== generation) return;
			store.recordPhysical(targetBoardId, targetFen, request, response, 'search-tab');
		} catch (caught) {
			if (current !== generation) return;
			if (isAbortError(caught)) return;
			error = caught instanceof Error ? caught.message : 'The position search failed.';
		} finally {
			if (current === generation) loading = false;
		}
	}

	function selectMode(value: string) {
		if (value === 'ann' || value === 'exact' || value === 'hybrid') {
			onchange(withSearchMode(settings, value));
		}
	}

	function updateCount(event: Event) {
		const raw = (event.currentTarget as HTMLInputElement).value.trim();
		const value = Number(raw);
		if (!Number.isFinite(value)) return;
		onchange({ ...settings, count: Math.min(100, Math.max(1, Math.round(value))) });
	}

	function resultStatus(): string {
		if (!record) return '';
		const response = record.response;
		const timing =
			typeof response.timing_ms?.total === 'number'
				? ` in ${response.timing_ms.total.toFixed(1)} ms`
				: '';
		const noun = response.count === 1 ? 'result' : 'results';
		return `${response.count} ${noun} from ${response.candidate_count} candidates${timing}`;
	}
</script>

<section data-testid="search-panel" class="flex h-full min-h-0 flex-col gap-2">
	<header class="flex shrink-0 items-start justify-between gap-2 border-b pb-2">
		<div class="min-w-0">
			<h2 class="text-sm font-medium">Search positions</h2>
			<p class="text-muted-foreground truncate text-xs" title={fen}>{fen}</p>
		</div>
		<SearchSettings
			{settings}
			{fen}
			{activeMotifs}
			{steeringVectors}
			{steeringLoading}
			{steeringError}
			bind:open={settingsOpen}
			onrequestcatalog={loadSteeringCatalog}
			{onchange}
		/>
	</header>

	{#if setupMode}
		<p
			class="text-muted-foreground shrink-0 rounded-lg border p-2 text-xs"
			data-testid="search-setup-message"
		>
			Finish setup to search this position.
		</p>
	{/if}

	<div class="flex shrink-0 flex-wrap items-end gap-2">
		<Field.Field class="w-auto">
			<Field.FieldLabel for="search-mode">Mode</Field.FieldLabel>
			<ToggleGroup.Root
				type="single"
				variant="outline"
				size="sm"
				value={settings.mode}
				onValueChange={selectMode}
				disabled={setupMode}
				data-testid="search-mode"
			>
				<ToggleGroup.Item value="ann" data-testid="search-mode-ann">ANN</ToggleGroup.Item>
				<ToggleGroup.Item value="exact" data-testid="search-mode-exact">Exact</ToggleGroup.Item>
				<ToggleGroup.Item value="hybrid" data-testid="search-mode-hybrid">Hybrid</ToggleGroup.Item>
			</ToggleGroup.Root>
		</Field.Field>
		<Field.Field class="w-24">
			<Field.FieldLabel for="search-count">
				{settings.expertMode && settings.groupBy === 'position' ? 'Positions' : 'Games'}
			</Field.FieldLabel>
			<Input
				id="search-count"
				data-testid="search-count"
				type="number"
				min="1"
				max="100"
				class="h-7 text-right"
				value={String(settings.count)}
				disabled={setupMode}
				onchange={updateCount}
			/>
		</Field.Field>
		<Button
			data-testid="search-submit"
			size="sm"
			disabled={setupMode || loading}
			onclick={() => void runSearch()}
		>
			<SearchIcon data-icon="inline-start" />
			{loading ? 'Searching…' : 'Search'}
		</Button>
	</div>

	{#if error}
		<p class="text-destructive shrink-0 text-xs" data-testid="search-error" role="alert">
			{error}
		</p>
	{/if}

	{#if record}
		<div class="flex shrink-0 items-center justify-between gap-2 text-xs">
			<span class="text-muted-foreground" data-testid="search-status">{resultStatus()}</span>
			{#if record.source === 'coach'}
				<span
					class="bg-muted rounded px-1.5 py-0.5 text-[0.65rem] font-medium"
					data-testid="search-source-coach"
				>
					Coach search
				</span>
			{/if}
		</div>
		{#if results.length === 0}
			<div
				class="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-1 rounded-lg border p-4 text-center text-xs"
				data-testid="search-empty"
			>
				<p class="text-foreground text-sm font-medium">No matches found</p>
				<p>No search results for this position with these settings.</p>
			</div>
		{:else}
			<div
				class="grid min-h-0 flex-1 auto-rows-max content-start gap-3 overflow-y-auto [grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr))]"
				data-testid="search-results"
			>
				{#each results as result (`${result.rank}-${result.game.game_id}-${result.position?.ply ?? result.best_position?.ply ?? 0}`)}
					{@const position = result.position ?? result.best_position}
					{#if position}
						<article
							class="flex flex-col gap-2 rounded-lg border p-2"
							data-testid={`search-result-${result.rank}`}
						>
							<div class="w-full" data-testid="search-result-board">
								<ChessBoard fen={position.fen} interactive={false} />
							</div>
							<div class="flex min-w-0 flex-col gap-1">
								<div class="flex items-start justify-between gap-2 text-xs">
									<div class="min-w-0">
										<span class="font-medium">#{result.rank}</span>
										<span class="text-muted-foreground"> · ply {position.ply}</span>
									</div>
									<span class="font-mono tabular-nums">{result.scores.final.toFixed(3)}</span>
								</div>
								<p class="truncate text-sm font-medium">
									{result.game.white || 'White'} vs {result.game.black || 'Black'}
								</p>
								<p class="text-muted-foreground text-xs">
									{result.game.result || '?'} · {result.game.utc_date || result.game.year || '?'} · {result
										.game.event || '?'} · ECO {result.game.eco || '?'} · Elo {result.game
										.white_elo ?? '?'}/{result.game.black_elo ?? '?'}
								</p>
								<p class="text-muted-foreground flex flex-wrap gap-x-2 gap-y-0.5 text-[0.7rem]">
									<span>semantic {result.scores.semantic.toFixed(3)}</span>
									<span>motif {result.scores.motif.toFixed(3)}</span>
									<span>piece {result.scores.piece.toFixed(3)}</span>
									{#if result.match_count && result.match_count > 1}
										<span>{result.match_count} matches</span>
									{/if}
								</p>
								<div>
									<Button
										variant="outline"
										size="xs"
										data-testid={`search-result-open-${result.rank}`}
										disabled={!canOpenNewBoard}
										onclick={() => onopenboard(position.fen)}
									>
										Open in new board
									</Button>
								</div>
							</div>
						</article>
					{/if}
				{/each}
			</div>
		{/if}
	{:else if !loading}
		<div
			class="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-1 rounded-lg border p-4 text-center text-xs"
			data-testid="search-empty"
		>
			<p class="text-foreground text-sm font-medium">Find similar positions</p>
			<p>
				No search results for this position yet. Search the current board position to see similar
				historical games and motifs.
			</p>
		</div>
	{/if}
</section>
