<script lang="ts">
	import { Chess, type Square } from 'chess.js';
	import { dev } from '$app/env';
	import { page } from '$app/state';
	import ChessBoard from '#lib/components/ChessBoard.svelte';
	import DebugSessionButton from '#lib/components/DebugSessionButton.svelte';
	import EvaluationBar from '#lib/components/EvaluationBar.svelte';
	import ComingSoon from '#lib/components/ComingSoon.svelte';
	import AnalysisPanel from '#lib/components/AnalysisPanel.svelte';
	import ExplanationPanel from '#lib/components/ExplanationPanel.svelte';
	import ImportWidget from '#lib/components/ImportWidget.svelte';
	import MoveHistory from '#lib/components/MoveHistory.svelte';
	import SetupPalette from '#lib/components/SetupPalette.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Resizable from '#lib/components/ui/resizable/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { GameTree } from '#lib/chess/game-tree.svelte.js';
	import { loadDefaultGame } from '#lib/chess/default-game.js';
	import { validateFenPosition } from '#lib/chess/fen.js';
	import type { PgnGame } from '#lib/chess/pgn.js';
	import { SetupPosition, START_FEN, type CastlingSelection } from '#lib/chess/setup.js';
	import { describeStatus } from '#lib/chess/status.js';
	import { scoreFromWhite, type Score } from '#lib/engine/uci.js';
	import type { BoardMove, LegalMove, SetupPiece } from '#lib/chess/types.js';
	import { EngineClient } from '#lib/engine/client.svelte.js';
	import { findEngine } from '#lib/engine/engines.js';
	import { replayPvMoves } from '#lib/engine/pv.js';
	import {
		isPreviewValid,
		previewPosition,
		startPreview,
		stepPreview,
		type PreviewState
	} from '#lib/engine/preview.js';
	import {
		DEFAULT_SETTINGS,
		loadSettings,
		saveSettings,
		type AnalysisSettings
	} from '#lib/engine/settings.js';
	import {
		DEFAULT_LLM_SETTINGS,
		clearLlmApiKey,
		loadLlmApiKey,
		loadLlmSettings,
		saveLlmApiKey,
		saveLlmSettings,
		type LlmSettings
	} from '#lib/llm/settings.js';
	import { ExplanationChat } from '#lib/llm/chat.svelte.js';
	import { AnalysisCache } from '#lib/llm/analysis-cache.js';
	import { ChessToolExecutor } from '#lib/llm/tool-executor.svelte.js';
	import { onMount } from 'svelte';

	const requestedFen = page.url.searchParams.get('fen');
	const hasRequestedFen = requestedFen !== null;
	const startFen =
		requestedFen && validateFenPosition(requestedFen).valid ? requestedFen : START_FEN;

	const tree = new GameTree(startFen);
	if (!hasRequestedFen) {
		loadDefaultGame(tree);
	}
	const analysisCache = new AnalysisCache();
	const toolExecutor = new ChessToolExecutor({
		getClient: () => engine,
		getSettings: () => llmSettings,
		getCurrentFen: () => tree.current.fen,
		cache: analysisCache
	});
	const explanationChat = new ExplanationChat(
		(name, input) => toolExecutor.execute(name, input),
		() => toolExecutor.stop()
	);
	toolExecutor.setKnownFensProvider(() => [
		tree.current.fen,
		...explanationChat.positionHistory.map((entry) => entry.fen)
	]);

	let mode = $state<'play' | 'setup'>('play');
	let tab = $state('moves');
	let rightTab = $state('analysis');
	let engine = $state<EngineClient | null>(null);
	let settings = $state<AnalysisSettings>({ ...DEFAULT_SETTINGS });
	let settingsReady = $state(false);
	let llmSettings = $state<LlmSettings>({
		...DEFAULT_LLM_SETTINGS,
		engine: { ...DEFAULT_LLM_SETTINGS.engine }
	});
	let llmSettingsReady = $state(false);
	let llmApiKey = $state('');
	// A move in an analysis line, shown on the board without touching the tree.
	let preview = $state<PreviewState | null>(null);

	onMount(() => {
		settings = loadSettings();
		settingsReady = true;
		llmSettings = loadLlmSettings();
		llmApiKey = loadLlmApiKey();
		llmSettingsReady = true;

		return () => {
			engine?.dispose();
			toolExecutor.dispose();
		};
	});

	$effect(() => {
		if (!settingsReady) return;
		saveSettings(settings);
	});

	$effect(() => {
		if (!llmSettingsReady) return;
		saveLlmSettings(llmSettings);
	});

	$effect(() => {
		if (!llmSettingsReady) return;
		saveLlmApiKey(llmApiKey);
	});

	function deleteLlmApiKey() {
		llmApiKey = '';
		clearLlmApiKey();
	}

	// A different engine means a different worker, so the client is rebuilt.
	// The guard matters because replacing the settings object re-runs this
	// effect even when the engine has not changed.
	$effect(() => {
		const engineId = settings.engine;
		const network = settings.network;
		if (engine?.engine.id === engineId && engine.network === network) return;

		engine?.dispose();
		const client = new EngineClient(findEngine(engineId), crossOriginIsolated, undefined, network);
		client.start();
		engine = client;
	});

	let fen = $derived(tree.current.fen);
	let moveList = $derived.by(() => {
		const moves: string[] = [];
		let node = tree.current;
		while (node.parent) {
			if (node.move) moves.unshift(node.move.san);
			node = node.parent;
		}
		return moves;
	});
	let lastMove = $derived(tree.current.move);
	let status = $derived(describeStatus(new Chess(tree.current.fen)));
	let finished = $derived(new Chess(tree.current.fen).isGameOver());
	// A preview belongs to the line it came from, so a new position, another
	// tab, or a changed variation makes it unavailable.
	let activePreview = $derived.by<PreviewState | null>(() => {
		if (!preview) return null;
		if (preview.base !== fen || mode !== 'play' || rightTab !== 'analysis') return null;
		if (!isPreviewValid(preview, engine?.lines ?? [])) return null;
		return preview;
	});
	let previewInfo = $derived(activePreview ? previewPosition(activePreview) : null);
	let displayFen = $derived(previewInfo?.fen ?? fen);
	let displayLastMove = $derived(previewInfo?.lastMove ?? lastMove);
	let displayStatus = $derived(previewInfo ? describeStatus(new Chess(previewInfo.fen)) : status);
	let evalScore = $derived.by<Score | null>(() => {
		const line = engine?.lines[0];
		if (!line?.score) return null;

		const turn: 'w' | 'b' = tree.current.fen.split(' ')[1] === 'b' ? 'b' : 'w';
		return scoreFromWhite(line.score, turn);
	});

	let wasAnalysing = false;
	let applied: { client: EngineClient; fen: string; key: string } | null = null;

	// The explanation panel can run its own engine settings. Clearing the
	// analysis marker makes the Analysis tab re-run when it becomes active.
	function noteLlmAnalysis() {
		applied = null;
	}

	function stopExplanation() {
		explanationChat.stop();
		if (engine?.search === 'searching') engine.pause();
	}

	// Analysis follows the current position and settings while the Analysis tab
	// is open in play mode, and pauses in setup mode or on another tab.
	$effect(() => {
		const client = engine;
		if (!client || client.status !== 'ready') return;

		// While the Explanations tab is open, the explanation panel drives the
		// shared engine so it can start or reuse an analysis for the agent.
		if (mode === 'play' && rightTab === 'explanations') {
			wasAnalysing = false;
			// Never leave an unlimited search competing with the chat/tool engines.
			if (settings.infinite && client.search === 'searching') client.pause();
			return;
		}

		const active = mode === 'play' && rightTab === 'analysis';

		if (!active) {
			wasAnalysing = false;
			if (client.search === 'searching') client.pause();
			return;
		}

		if (!wasAnalysing) {
			wasAnalysing = true;
			if (client.search === 'paused') client.resume();
		}

		const key = `${settings.infinite ? 'infinite' : settings.depth}|${settings.multipv}|${settings.hash}|${settings.threads}`;
		if (!applied || applied.client !== client || applied.fen !== fen || applied.key !== key) {
			applied = { client, fen, key };
			client.analyse(fen, {
				depth: settings.infinite ? 'infinite' : settings.depth,
				multipv: settings.multipv,
				hash: settings.hash,
				threads: settings.threads
			});
		}
	});

	function applySettings(next: AnalysisSettings) {
		settings = next;
	}

	function previewMove(multipv: number, index: number, pv: string[]) {
		if (activePreview?.multipv === multipv && activePreview.moves.length === index + 1) {
			preview = null;
			return;
		}

		preview = startPreview(fen, { multipv, pv }, index);
	}

	function copyLine(pv: string[]) {
		tree.addLine(replayPvMoves(fen, pv));
	}

	const setupPosition = new SetupPosition();
	let setupFen = $state(setupPosition.fen);
	let setupTurn = $state(setupPosition.turn);
	let setupCastling = $state<CastlingSelection>(setupPosition.castling);
	let setupError = $state('');

	function syncSetup() {
		setupFen = setupPosition.fen;
		setupTurn = setupPosition.turn;
		setupCastling = setupPosition.castling;
	}

	function enterSetup() {
		setupPosition.load(tree.current.fen);
		setupError = '';
		syncSetup();
		mode = 'setup';
		tab = 'setup';
	}

	function placePiece(piece: SetupPiece, square: string) {
		setupPosition.place(piece, square as Square);
		setupError = '';
		syncSetup();
	}

	function setupMove(move: BoardMove) {
		setupPosition.move(move.from as Square, move.to as Square);
		setupError = '';
		syncSetup();
	}

	function setupRemove(square: string) {
		setupPosition.remove(square as Square);
		setupError = '';
		syncSetup();
	}

	function changeSetupTurn(turn: 'w' | 'b') {
		setupPosition.setTurn(turn);
		setupError = '';
		syncSetup();
	}

	function changeSetupCastling(castling: CastlingSelection) {
		setupPosition.setCastling(castling);
		setupError = '';
		syncSetup();
	}

	function clearSetup() {
		setupPosition.clear();
		setupError = '';
		syncSetup();
	}

	function restoreStartingPosition() {
		setupPosition.startPosition();
		setupError = '';
		syncSetup();
	}

	function startPlaying() {
		const validation = setupPosition.validate();
		if (!validation.valid) {
			setupError = validation.error ?? 'Invalid position.';
			tab = 'setup';
			return;
		}

		setupError = '';
		tree.reset(setupPosition.fen);
		mode = 'play';
		tab = 'moves';
	}

	function changeMode(next: 'play' | 'setup') {
		if (next === mode) return;
		if (next === 'setup') enterSetup();
		else startPlaying();
	}

	function handleModeChange(value: string) {
		if (value === 'play' || value === 'setup') changeMode(value);
	}

	function legalMovesFrom(square: string): LegalMove[] {
		const chess = new Chess(tree.current.fen);
		return chess.moves({ square: square as Square, verbose: true }).map((move) => ({
			to: move.to,
			promotion: move.promotion
		}));
	}

	function playMove(move: BoardMove): boolean {
		const chess = new Chess(tree.current.fen);

		try {
			const result = chess.move({ from: move.from, to: move.to, promotion: move.promotion });
			tree.addMove({
				from: result.from,
				to: result.to,
				promotion: result.promotion,
				san: result.san,
				fen: chess.fen()
			});
			return true;
		} catch {
			return false;
		}
	}

	function importFen(fen: string) {
		mode = 'play';
		tab = 'moves';
		setupError = '';
		tree.reset(fen);
	}

	function importPgn(game: PgnGame) {
		mode = 'play';
		tab = 'moves';
		setupError = '';
		tree.reset(game.startFen);

		for (const move of game.moves) {
			tree.addMove(move);
		}
	}

	function handleKeydown(event: KeyboardEvent) {
		if (mode !== 'play') return;
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

		const target = event.target;
		if (
			target instanceof Element &&
			target.closest('input, textarea, select, [contenteditable="true"]')
		) {
			return;
		}

		event.preventDefault();

		// While a preview is showing, the arrows walk that line instead.
		if (activePreview) {
			preview = stepPreview(activePreview, event.key === 'ArrowLeft' ? -1 : 1, engine?.lines ?? []);
			return;
		}

		// The right arrow follows the first child, which is the main line.
		if (event.key === 'ArrowLeft') {
			tree.goBack();
		} else {
			tree.goForward();
		}
	}
</script>

<svelte:head>
	<title>Chess position</title>
</svelte:head>

<svelte:window onkeydown={handleKeydown} />

<main class="h-dvh w-full">
	<h1 class="sr-only">Chess position</h1>

	<Resizable.PaneGroup direction="horizontal">
		<Resizable.Pane defaultSize={50} minSize={20} class="min-w-0">
			<div data-testid="left-pane" class="flex h-full min-h-0 flex-col overflow-hidden">
				<div class="shrink-0 p-1 pb-2">
					<div class="mx-auto flex w-full max-w-[75vh] items-stretch gap-2">
						<div class="min-w-0 flex-1">
							<ChessBoard
								fen={mode === 'play' ? displayFen : setupFen}
								lastMove={mode === 'play' ? displayLastMove : null}
								interactive={activePreview === null}
								{legalMovesFrom}
								onMove={playMove}
								{mode}
								onSetupMove={setupMove}
								onSetupRemove={setupRemove}
							/>
						</div>
						{#if mode === 'play'}
							<EvaluationBar score={evalScore} />
						{/if}
					</div>

					<div
						class="mx-auto mt-0 flex w-full max-w-[75vh] flex-wrap items-center justify-between gap-2"
					>
						<div class="flex min-w-0 items-center gap-2">
							<p data-testid="game-status" class="text-muted-foreground text-sm" aria-live="polite">
								{mode === 'play' ? displayStatus : 'Editing position'}
							</p>
							{#if activePreview}
								<Button
									variant="outline"
									size="xs"
									data-testid="preview-exit"
									onclick={() => (preview = null)}
								>
									Back to game
								</Button>
							{/if}
						</div>
						<ToggleGroup.Root
							type="single"
							variant="outline"
							size="sm"
							value={mode}
							onValueChange={handleModeChange}
						>
							<ToggleGroup.Item value="play" data-testid="mode-play">Play</ToggleGroup.Item>
							<ToggleGroup.Item value="setup" data-testid="mode-setup">Setup</ToggleGroup.Item>
						</ToggleGroup.Root>
					</div>
				</div>

				<div class="min-h-0 flex-1 px-2 pb-2">
					<Tabs.Root
						bind:value={tab}
						class="mx-auto flex h-full min-h-0 w-full max-w-[75vh] flex-col gap-0"
					>
						<Tabs.List class="shrink-0">
							{#if mode === 'play'}
								<Tabs.Trigger value="moves" data-testid="tab-moves">Moves</Tabs.Trigger>
							{:else}
								<Tabs.Trigger value="setup" data-testid="tab-setup">Setup</Tabs.Trigger>
							{/if}
							<Tabs.Trigger value="import" data-testid="tab-import">Import</Tabs.Trigger>
						</Tabs.List>

						{#if mode === 'play'}
							<Tabs.Content value="moves" class="min-h-0 overflow-y-auto">
								<MoveHistory {tree} />
							</Tabs.Content>
						{:else}
							<Tabs.Content value="setup" class="min-h-0 overflow-y-auto">
								<SetupPalette
									turn={setupTurn}
									castling={setupCastling}
									error={setupError}
									onPlace={placePiece}
									onTurnChange={changeSetupTurn}
									onCastlingChange={changeSetupCastling}
									onClear={clearSetup}
									onStartPosition={restoreStartingPosition}
									onStart={startPlaying}
								/>
							</Tabs.Content>
						{/if}

						<Tabs.Content value="import" class="min-h-0 overflow-y-auto">
							<ImportWidget onImportFen={importFen} onImportPgn={importPgn} />
						</Tabs.Content>
					</Tabs.Root>
				</div>
			</div>
		</Resizable.Pane>

		<Resizable.Handle withHandle />

		<Resizable.Pane defaultSize={50} minSize={20} class="min-w-0">
			<div data-testid="right-pane" class="flex h-full min-h-0 flex-col p-2">
				<Tabs.Root bind:value={rightTab} class="flex h-full min-h-0 flex-col gap-2">
					<div class="flex w-full items-center justify-between gap-2">
						<Tabs.List class="shrink-0">
							<Tabs.Trigger value="analysis" data-testid="tab-analysis">Analysis</Tabs.Trigger>
							<Tabs.Trigger value="explanations" data-testid="tab-explanations">
								Explanations
							</Tabs.Trigger>
							<Tabs.Trigger value="search" data-testid="tab-search">Search</Tabs.Trigger>
						</Tabs.List>
						{#if dev}
							<DebugSessionButton />
						{/if}
					</div>

					<Tabs.Content value="analysis" class="min-h-0 flex-1 overflow-y-auto">
						<AnalysisPanel
							client={engine}
							{fen}
							preview={activePreview}
							{status}
							{finished}
							{settings}
							onchange={applySettings}
							onpreview={previewMove}
							oncopy={copyLine}
						/>
					</Tabs.Content>

					<Tabs.Content value="explanations" class="min-h-0 flex-1 overflow-y-auto">
						<ExplanationPanel
							client={engine}
							chat={explanationChat.chat}
							fallbackMode={explanationChat.fallbackMode}
							{fen}
							rootFen={tree.root.fen}
							moves={moveList}
							active={rightTab === 'explanations'}
							settings={llmSettings}
							apiKey={llmApiKey}
							positionHistory={explanationChat.positionHistory}
							toolLimitReached={explanationChat.toolLimitReached}
							{analysisCache}
							onchange={(next: LlmSettings, key: string) => {
								llmSettings = next;
								llmApiKey = key;
							}}
							onreset={() => explanationChat.reset()}
							ondeletekey={deleteLlmApiKey}
							onrememberposition={(positionFen: string, moveHistory: string) =>
								explanationChat.rememberPosition(positionFen, moveHistory)}
							onbeginturn={() => explanationChat.beginTurn()}
							onstop={stopExplanation}
							onanalysisrequested={noteLlmAnalysis}
						/>
					</Tabs.Content>

					<Tabs.Content value="search" class="min-h-0 flex-1 overflow-y-auto">
						<ComingSoon description="Searching similar positions will appear here." />
					</Tabs.Content>
				</Tabs.Root>
			</div>
		</Resizable.Pane>
	</Resizable.PaneGroup>
</main>
