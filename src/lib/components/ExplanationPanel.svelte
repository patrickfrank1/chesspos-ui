<script lang="ts">
	import { generateId, getToolName, isToolUIPart } from 'ai';
	import { untrack } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import ChessBoard from '#lib/components/ChessBoard.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import LlmSettingsPanel from '#lib/components/LlmSettings.svelte';
	import type { EngineClient } from '#lib/engine/client.svelte.js';
	import { formatScore, scoreFromWhite } from '#lib/engine/uci.js';
	import { DEFAULT_LC0_NETWORK } from '#lib/engine/lc0.js';
	import type { AnalysisCache, AnalysisRequest } from '#lib/llm/analysis-cache.js';
	import {
		buildPositionContext,
		formatMoveHistory,
		formatMotifHighlights,
		formatPositionContext,
		type EngineContext,
		type HistoricalPosition
	} from '#lib/llm/context.js';
	import { findLlmProvider } from '#lib/llm/providers.js';
	import type { LlmSettings } from '#lib/llm/settings.js';
	import { extractMotifRecord, type MotifRecord } from '#lib/motifs/index.js';
	import { cn } from '#lib/utils.js';
	import type { Chat } from '@ai-sdk/svelte';

	interface Props {
		client: EngineClient | null;
		chat: Chat;
		fallbackMode: boolean;
		fen: string;
		rootFen: string;
		moves: string[];
		active: boolean;
		settings: LlmSettings;
		apiKey: string;
		positionHistory: HistoricalPosition[];
		toolLimitReached: boolean;
		analysisCache: AnalysisCache;
		onchange: (settings: LlmSettings, apiKey: string) => void;
		onreset: () => void;
		ondeletekey: () => void;
		onrememberposition: (fen: string, moveHistory: string) => void;
		onbeginturn: () => void;
		onstop: () => void;
		onanalysisrequested?: () => void;
	}

	let {
		client,
		chat,
		fallbackMode,
		fen,
		rootFen,
		moves,
		active,
		settings,
		apiKey,
		positionHistory,
		toolLimitReached,
		analysisCache,
		onchange,
		onreset,
		ondeletekey,
		onrememberposition,
		onbeginturn,
		onstop,
		onanalysisrequested
	}: Props = $props();

	let input = $state('');
	let messagesEnd: HTMLDivElement | null = $state(null);
	let lastEngineRequest = $state('');

	let provider = $derived(findLlmProvider(settings.provider));
	let busy = $derived(chat.status === 'submitted' || chat.status === 'streaming');

	function engineSnapshot(): EngineContext | null {
		if (client && client.fen === fen && client.lines.length > 0) {
			return {
				name: client.name || client.engine.name,
				status:
					client.search === 'searching'
						? 'searching'
						: client.search === 'paused'
							? 'paused'
							: 'idle',
				lines: client.lines,
				raw: client.raw
			};
		}
		return analysisCache.get(fen, analysisRequest());
	}

	function analysisRequest(): AnalysisRequest {
		return {
			engine: client?.engine.id ?? 'lite',
			network: client?.network ?? DEFAULT_LC0_NETWORK,
			...settings.engine
		};
	}

	let engineContext = $derived(engineSnapshot());

	// Keep completed analyses so a follow-up about the same position does not
	// start the engine again.
	$effect(() => {
		const current = client;
		if (!current || current.fen !== fen) return;
		if (current.search === 'searching' || current.lines.length === 0) return;
		const request = analysisRequest();
		const snapshot: EngineContext = {
			name: current.name || current.engine.name,
			status: current.search === 'paused' ? 'paused' : 'idle',
			lines: [...current.lines],
			raw: [...current.raw]
		};
		untrack(() => analysisCache.set(fen, request, snapshot));
	});

	let motifState = $derived.by<{ record: MotifRecord | null; error?: string }>(() => {
		try {
			return { record: extractMotifRecord(fen) };
		} catch (error) {
			return {
				record: null,
				error: error instanceof Error ? error.message : 'The motif features could not be extracted.'
			};
		}
	});

	let highlights = $derived(formatMotifHighlights(motifState.record));
	let topLine = $derived(engineContext?.lines[0] ?? null);
	let engineSummary = $derived.by(() => {
		if (!topLine) return 'Waiting for an engine line…';
		const turn: 'w' | 'b' = fen.split(' ')[1] === 'b' ? 'b' : 'w';
		const score = topLine.score ? formatScore(scoreFromWhite(topLine.score, turn)) : 'no score';
		return `${score} · depth ${topLine.depth} · ${topLine.pv.slice(0, 6).join(' ')}`;
	});
	let engineStatusText = $derived.by(() => {
		if (!client) return analysisCache.get(fen, analysisRequest()) ? 'ready (cached)' : 'starting';
		if (client.status === 'error') return 'unavailable';
		if (client.status === 'loading') return 'loading';
		if (client.fen !== fen || client.lines.length === 0) {
			if (engineContext) return 'ready (cached)';
			return client.search === 'searching' ? 'analysing' : 'pending';
		}
		return client.search === 'searching' ? 'analysing (partial)' : 'ready';
	});

	const suggestions = [
		'Explain this position.',
		'What are the imbalances?',
		'What is the best plan for the side to move?'
	];

	function engineRequestKey(): string {
		if (!client) return '';
		return `${client.engine.id}|${client.network}|${fen}|${settings.engine.depth}|${settings.engine.multipv}|${settings.engine.hash}|${settings.engine.threads}`;
	}

	/** Kick off an analysis if one is not already running or available. */
	function startAnalysis(): void {
		const current = client;
		if (!current || current.status !== 'ready') return;
		if (current.fen === fen && (current.lines.length > 0 || current.search === 'searching')) {
			return;
		}
		// A completed analysis from an earlier question is still valid for this
		// position and the same engine settings.
		if (analysisCache.get(fen, analysisRequest())) return;

		const requestKey = engineRequestKey();
		if (lastEngineRequest === requestKey) return;
		lastEngineRequest = requestKey;

		onanalysisrequested?.();
		current.analyse(fen, {
			depth: settings.engine.depth,
			multipv: settings.engine.multipv,
			hash: settings.engine.hash,
			threads: settings.engine.threads
		});
	}

	$effect(() => {
		if (!active) return;
		startAnalysis();
	});

	$effect(() => {
		void chat.messages.length;
		if (messagesEnd && typeof messagesEnd.scrollIntoView === 'function') {
			messagesEnd.scrollIntoView({ block: 'end' });
		}
	});

	function requestBody() {
		const snapshot = buildPositionContext({
			fen,
			rootFen,
			moves,
			engine: engineSnapshot(),
			history: positionHistory,
			motifs: motifState.record,
			motifError: motifState.error
		});
		return {
			config: {
				provider: settings.provider,
				model: settings.model,
				baseUrl: settings.baseUrl || undefined
			},
			apiKey: apiKey || undefined,
			system: `${settings.systemPrompt}\n\n${formatPositionContext(snapshot)}`
		};
	}

	async function send(text = input.trim()) {
		const message = text.trim();
		if (!message || busy) return;

		const messageId = generateId();
		chat.messages = [
			...chat.messages,
			{
				id: messageId,
				role: 'user',
				parts: [{ type: 'text', text: message }]
			}
		];

		input = '';
		onrememberposition(fen, formatMoveHistory(rootFen, moves));
		onbeginturn();
		// Start the engine immediately; the model can call analyse_position,
		// which waits for this running analysis to finish.
		startAnalysis();

		try {
			await chat.sendMessage({ text: message, messageId }, { body: requestBody() });
		} catch {
			// The Chat instance exposes the error through `chat.error`.
		}
	}

	function reset() {
		onreset();
		input = '';
	}

	function stop() {
		onstop();
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		void send();
	}

	function keydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			void send();
		}
	}

	function toolLabel(name: string): string {
		switch (name) {
			case 'analyse_position':
				return 'Engine analysis';
			case 'get_motifs':
				return 'Motif summary';
			case 'render_board':
				return 'Board';
			default:
				return name;
		}
	}

	function textOutput(output: unknown): string {
		if (typeof output === 'string') return output;
		if (output === null || output === undefined) return '';
		try {
			return JSON.stringify(output, null, 2) ?? '';
		} catch {
			return 'Tool output unavailable.';
		}
	}

	function boardOutput(output: unknown): {
		fen: string;
		orientation: 'white' | 'black';
		highlights: string[];
		arrows: { from: string; to: string }[];
		caption?: string;
	} | null {
		if (typeof output !== 'object' || output === null || !('fen' in output)) return null;
		const value = output as Record<string, unknown>;
		if (typeof value.fen !== 'string') return null;
		const highlights = Array.isArray(value.highlights)
			? value.highlights.filter((square): square is string => typeof square === 'string')
			: [];
		const arrows = Array.isArray(value.arrows)
			? value.arrows.flatMap((arrow) => {
					if (typeof arrow !== 'object' || arrow === null) return [];
					const candidate = arrow as { from?: unknown; to?: unknown };
					return typeof candidate.from === 'string' && typeof candidate.to === 'string'
						? [{ from: candidate.from, to: candidate.to }]
						: [];
				})
			: [];
		return {
			fen: value.fen,
			orientation: value.orientation === 'black' ? 'black' : 'white',
			highlights,
			arrows,
			...(typeof value.caption === 'string' ? { caption: value.caption } : {})
		};
	}

	function boardTurn(fen: string): string {
		return fen.split(' ')[1] === 'b' ? 'Black to move' : 'White to move';
	}
</script>

<section data-testid="explanation-panel" class="flex h-full min-h-0 flex-col gap-2">
	<header class="flex shrink-0 items-center justify-between gap-2 border-b pb-2">
		<div class="min-w-0">
			<h2 class="text-sm font-medium">Explanations</h2>
			<p class="text-muted-foreground truncate text-xs" data-testid="llm-status">
				{provider.label} · {settings.model}{fallbackMode ? ' · browser fallback' : ''}
			</p>
		</div>

		<div class="flex shrink-0 items-center gap-1">
			<LlmSettingsPanel
				{settings}
				{apiKey}
				threadsAvailable={client !== null &&
					client.variant === 'multi' &&
					client.engine.kind === 'stockfish'}
				threadsMax={client?.maxThreads ?? 1}
				{onchange}
				{ondeletekey}
			/>
			<Button
				variant="outline"
				size="icon-sm"
				data-testid="explanation-reset"
				aria-label="Reset chat"
				onclick={reset}
			>
				↺
			</Button>
		</div>
	</header>

	<div class="shrink-0 rounded-lg border p-2 text-xs" data-testid="explanation-context">
		<div class="flex items-center justify-between gap-2">
			<span class="font-medium">Engine context</span>
			<span class="text-muted-foreground" data-testid="explanation-engine-status">
				{engineStatusText}
			</span>
		</div>
		<p class="text-muted-foreground mt-1 line-clamp-2">{engineSummary}</p>
		<details class="mt-1">
			<summary class="text-muted-foreground cursor-pointer">Motif summary</summary>
			<ul class="text-muted-foreground mt-1 space-y-0.5">
				{#each highlights as highlight (highlight)}
					<li>{highlight}</li>
				{/each}
			</ul>
		</details>
	</div>

	<div class="min-h-0 flex-1 overflow-y-auto" data-testid="explanation-messages">
		{#if chat.messages.length === 0}
			<div
				class="text-muted-foreground flex h-full flex-col items-center justify-center gap-2 p-4 text-center"
			>
				<p class="text-foreground text-sm font-medium">Ask about this position</p>
				<p class="max-w-sm text-xs">
					The coach can see the engine evaluation and the extracted motif features. Chats are
					ephemeral and are not saved.
				</p>
				<div class="mt-1 flex flex-wrap justify-center gap-1">
					{#each suggestions as suggestion (suggestion)}
						<Button variant="outline" size="sm" onclick={() => void send(suggestion)}>
							{suggestion}
						</Button>
					{/each}
				</div>
			</div>
		{:else}
			<div class="flex flex-col gap-2 pb-2">
				{#each chat.messages as message (message.id)}
					<div
						class={cn(
							'flex flex-col gap-1 rounded-lg border p-2',
							message.role === 'user' ? 'bg-muted/40' : 'bg-background'
						)}
						data-testid={`chat-message-${message.role}`}
					>
						<span class="text-muted-foreground text-[0.65rem] font-medium uppercase tracking-wide">
							{message.role === 'user' ? 'You' : 'Coach'}
						</span>
						{#each message.parts as part, index (index)}
							{#if part.type === 'text'}
								<Markdown text={part.text} />
							{:else if part.type === 'reasoning'}
								<details class="text-muted-foreground text-xs">
									<summary class="cursor-pointer">Reasoning</summary>
									<Markdown class="mt-1" text={part.text} />
								</details>
							{:else if isToolUIPart(part)}
								{@const name = getToolName(part)}
								{#if part.state === 'output-available' && name === 'render_board'}
									{@const board = boardOutput(part.output)}
									{#if board}
										<figure
											class="my-1 max-w-[260px]"
											data-testid="chat-board"
											data-fen={board.fen}
										>
											<ChessBoard
												fen={board.fen}
												orientation={board.orientation}
												interactive={false}
												highlightSquares={board.highlights}
												arrows={board.arrows}
											/>
											{#if board.caption}
												<figcaption class="text-muted-foreground mt-1 text-xs">
													{board.caption}
												</figcaption>
											{/if}
											<figcaption class="text-muted-foreground mt-0.5 text-[0.7rem] leading-tight">
												{boardTurn(board.fen)} · <code class="break-all">{board.fen}</code>
											</figcaption>
										</figure>
									{/if}
								{:else if part.state === 'output-available'}
									<details class="rounded-md border p-2 text-xs">
										<summary class="text-muted-foreground cursor-pointer">
											{toolLabel(name)}
										</summary>
										<Markdown class="mt-1" text={textOutput(part.output)} />
									</details>
								{:else if part.state === 'output-error'}
									<p class="text-destructive text-xs">{part.errorText}</p>
								{:else}
									<p class="text-muted-foreground text-xs">{toolLabel(name)}…</p>
								{/if}
							{/if}
						{/each}
					</div>
				{/each}
				<div bind:this={messagesEnd}></div>
			</div>
		{/if}
	</div>

	{#if toolLimitReached}
		<p class="text-muted-foreground shrink-0 text-xs" data-testid="tool-limit">
			Tool limit reached for this message. Send a follow-up to continue.
		</p>
	{/if}

	{#if chat.error}
		<p class="text-destructive shrink-0 text-xs" data-testid="explanation-error">
			{chat.error.message}
		</p>
	{/if}

	<form class="flex shrink-0 items-end gap-1 border-t pt-2" onsubmit={submit}>
		<Textarea
			data-testid="explanation-input"
			class="max-h-40 min-h-16 flex-1 text-sm"
			placeholder="Ask about the position…"
			bind:value={input}
			onkeydown={keydown}
			disabled={busy}
		/>
		{#if busy}
			<Button
				type="button"
				variant="outline"
				size="sm"
				data-testid="explanation-stop"
				onclick={stop}
			>
				Stop
			</Button>
		{:else}
			<Button type="submit" size="sm" data-testid="explanation-send" disabled={!input.trim()}>
				Send
			</Button>
		{/if}
	</form>
</section>
