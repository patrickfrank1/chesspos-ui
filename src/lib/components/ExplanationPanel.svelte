<script lang="ts">
	import { generateId, getToolName, isToolUIPart } from 'ai';
	import DownloadIcon from '@lucide/svelte/icons/download';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import ChatActivity from '#lib/components/ChatActivity.svelte';
	import ChessBoard from '#lib/components/ChessBoard.svelte';
	import Markdown from '#lib/components/Markdown.svelte';
	import LlmSettingsPanel from '#lib/components/LlmSettings.svelte';
	import type { EngineClient } from '#lib/engine/client.svelte.js';
	import { boardOutput, displayMessageSegments, toolLabel } from '#lib/llm/chat-parts.js';
	import { downloadConversationHtml } from '#lib/llm/export-html.js';
	import { formatScore, scoreFromWhite } from '#lib/engine/uci.js';
	import type { AnalysisSettings } from '#lib/engine/settings.js';
	import type { AnalysisResultCache } from '#lib/llm/analysis-cache.js';
	import {
		buildPositionContext,
		formatMoveHistory,
		formatMotifHighlights,
		formatPositionContext,
		type HistoricalPosition
	} from '#lib/llm/context.js';
	import { findLlmProvider } from '#lib/llm/providers.js';
	import type { LlmSettings } from '#lib/llm/settings.js';
	import type { AnalysisSettingsRequest } from '#lib/llm/settings-request.js';
	import { analysisRequestFor, engineContextFor } from '#lib/state/board-analysis.js';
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
		setupMode?: boolean;
		settings: LlmSettings;
		analysisSettings: AnalysisSettings;
		apiKey: string;
		positionHistory: HistoricalPosition[];
		toolLimitReached: boolean;
		analysisCache: AnalysisResultCache;
		settingsRequest?: AnalysisSettingsRequest | null;
		ondismisssettingsrequest?: () => void;
		onchange: (settings: LlmSettings, apiKey: string) => void;
		onreset: () => void;
		ondeletekey: () => void;
		onrememberposition: (fen: string, moveHistory: string) => void;
		onbeginturn: () => void;
		onstop: () => void;
		onanalysisrequested?: () => void;
		onensureanalysis?: () => void;
		onopenanalysissettings?: () => void;
	}

	let {
		client,
		chat,
		fallbackMode,
		fen,
		rootFen,
		moves,
		active,
		setupMode = false,
		settings,
		analysisSettings,
		apiKey,
		positionHistory,
		toolLimitReached,
		analysisCache,
		settingsRequest = null,
		ondismisssettingsrequest,
		onchange,
		onreset,
		ondeletekey,
		onrememberposition,
		onbeginturn,
		onstop,
		onanalysisrequested,
		onensureanalysis,
		onopenanalysissettings
	}: Props = $props();

	let input = $state('');
	let messagesEnd: HTMLDivElement | null = $state(null);

	let provider = $derived(findLlmProvider(settings.provider));
	let busy = $derived(chat.status === 'submitted' || chat.status === 'streaming');
	let request = $derived(analysisRequestFor(client, analysisSettings));
	let engineContext = $derived(engineContextFor(fen, client, request, analysisCache));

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
		return `${score} (White POV) · depth ${topLine.depth} · ${topLine.pv.slice(0, 6).join(' ')}`;
	});
	let engineStatusText = $derived.by(() => {
		if (!client) return engineContext ? 'ready (cached)' : 'starting';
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

	const SETTING_LABELS = {
		depth: 'Depth',
		multipv: 'Lines',
		hash: 'Memory (MB)',
		threads: 'Threads'
	} as const;

	let requestedChanges = $derived.by(() => {
		if (!settingsRequest) return [];
		return (
			Object.entries(settingsRequest.requested) as [
				keyof typeof SETTING_LABELS,
				number | undefined
			][]
		)
			.filter((entry): entry is [keyof typeof SETTING_LABELS, number] => entry[1] !== undefined)
			.map(([key, requested]) => ({
				key,
				label: SETTING_LABELS[key],
				current: analysisSettings[key],
				requested
			}));
	});

	/** Ask the board controller to ensure the configured analysis exists. */
	function startAnalysis(): void {
		if (setupMode) return;
		onanalysisrequested?.();
		onensureanalysis?.();
	}

	$effect(() => {
		if (!active || setupMode) return;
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
			engine: engineContext,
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
		if (!message || busy || setupMode) return;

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

	function exportConversation() {
		if (chat.messages.length === 0) return;
		downloadConversationHtml(chat.messages, {
			position: {
				fen,
				moveHistory: formatMoveHistory(rootFen, moves),
				...(topLine ? { engineSummary } : {})
			}
		});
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

	function boardTurn(fen: string): string {
		return fen.split(' ')[1] === 'b' ? 'Black to move' : 'White to move';
	}

	function errorMessage(error: unknown): string {
		if (error instanceof Error) return error.message;
		if (typeof error === 'string') return error;
		if (error && typeof error === 'object' && 'message' in error) {
			const message = (error as { message?: unknown }).message;
			if (typeof message === 'string' && message.trim()) return message;
		}
		return 'Unknown error';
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
			<LlmSettingsPanel {settings} {apiKey} {onchange} {ondeletekey} {onopenanalysissettings} />
			<Button
				variant="outline"
				size="icon-sm"
				data-testid="explanation-export"
				aria-label="Download conversation as HTML"
				title="Download conversation as self-contained, print-ready HTML"
				disabled={chat.messages.length === 0}
				onclick={exportConversation}
			>
				<DownloadIcon class="size-4" />
			</Button>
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

	{#if setupMode}
		<p
			class="text-muted-foreground shrink-0 rounded-lg border p-2 text-xs"
			data-testid="explanation-setup-message"
		>
			Finish setup to ask the coach about this position.
		</p>
	{/if}

	{#if settingsRequest}
		<div
			class="flex shrink-0 flex-col gap-1.5 rounded-lg border p-2 text-xs"
			data-testid="settings-request"
		>
			<div class="flex items-start justify-between gap-2">
				<span class="font-medium">Analysis settings requested</span>
				<Button
					variant="ghost"
					size="xs"
					data-testid="settings-request-dismiss"
					onclick={() => ondismisssettingsrequest?.()}
				>
					Dismiss
				</Button>
			</div>
			<p class="text-muted-foreground">{settingsRequest.reason}</p>
			<ul class="flex flex-col gap-0.5">
				{#each requestedChanges as change (change.key)}
					<li>
						{change.label}: {change.current} → {change.requested}
					</li>
				{/each}
			</ul>
			<div>
				<Button
					variant="outline"
					size="xs"
					data-testid="settings-request-open"
					onclick={() => onopenanalysissettings?.()}
				>
					Open Analysis settings
				</Button>
			</div>
		</div>
	{/if}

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
						<Button
							variant="outline"
							size="sm"
							disabled={setupMode}
							onclick={() => void send(suggestion)}
						>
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
						{#each displayMessageSegments(message.parts) as segment (segment.key)}
							{#if segment.kind === 'text'}
								<Markdown text={segment.part.text} streaming={segment.part.state === 'streaming'} />
							{:else if segment.kind === 'activity'}
								<svelte:boundary>
									<ChatActivity entries={segment.entries} />
									{#snippet failed(error)}
										<p class="text-destructive text-xs">
											This activity could not be rendered: {errorMessage(error)}
										</p>
									{/snippet}
								</svelte:boundary>
							{:else if segment.kind === 'board'}
								{@const part = segment.part}
								{#if isToolUIPart(part)}
									{@const name = getToolName(part)}
									{#if part.state === 'output-available'}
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
												<figcaption
													class="text-muted-foreground mt-0.5 text-[0.7rem] leading-tight"
												>
													{boardTurn(board.fen)} · <code class="break-all">{board.fen}</code>
												</figcaption>
											</figure>
										{/if}
									{:else if part.state === 'output-error'}
										<p class="text-destructive text-xs">{part.errorText}</p>
									{:else}
										<p class="text-muted-foreground text-xs">{toolLabel(name)}…</p>
									{/if}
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
			placeholder={setupMode
				? 'Finish setup to ask about this position…'
				: 'Ask about the position…'}
			bind:value={input}
			onkeydown={keydown}
			disabled={busy || setupMode}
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
			<Button
				type="submit"
				size="sm"
				data-testid="explanation-send"
				disabled={!input.trim() || setupMode}
			>
				Send
			</Button>
		{/if}
	</form>
</section>
