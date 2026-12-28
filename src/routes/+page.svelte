<script lang="ts">
	import { Chess } from 'chess.js';
	import { dev } from '$app/env';
	import { page } from '$app/state';
	import ChessBoard from '#lib/components/ChessBoard.svelte';
	import DebugSessionButton from '#lib/components/DebugSessionButton.svelte';
	import EvaluationBar from '#lib/components/EvaluationBar.svelte';
	import AnalysisPanel from '#lib/components/AnalysisPanel.svelte';
	import SearchPanel from '#lib/components/SearchPanel.svelte';
	import BoardTabs from '#lib/components/BoardTabs.svelte';
	import ExplanationPanel from '#lib/components/ExplanationPanel.svelte';
	import ImportWidget from '#lib/components/ImportWidget.svelte';
	import MoveHistory from '#lib/components/MoveHistory.svelte';
	import SetupPalette from '#lib/components/SetupPalette.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Resizable from '#lib/components/ui/resizable/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import { validateFenPosition } from '#lib/chess/fen.js';
	import type { PgnGame } from '#lib/chess/pgn.js';
	import { START_FEN, type CastlingSelection } from '#lib/chess/setup.js';
	import { describeStatus } from '#lib/chess/status.js';
	import { scoreFromWhite, type Score } from '#lib/engine/uci.js';
	import type { BoardMove, LegalMove, SetupPiece } from '#lib/chess/types.js';
	import { EngineService } from '#lib/engine/engine-service.svelte.js';
	import {
		previewPosition,
		startPreview,
		stepPreview,
		type PreviewState
	} from '#lib/engine/preview.js';
	import { AnalysisController } from '#lib/state/analysis-controller.svelte.js';
	import {
		activePreviewFor,
		analysisRequestFor,
		engineContextFor,
		engineSnapshotFromClient
	} from '#lib/state/board-analysis.js';
	import { AnalysisStore } from '#lib/state/analysis-store.svelte.js';
	import { SearchStore } from '#lib/state/search-store.svelte.js';
	import { ChessposClient } from '#lib/search/client.js';
	import {
		DEFAULT_SEARCH_SETTINGS,
		loadSearchSettings,
		saveSearchSettings,
		type PositionSearchSettings
	} from '#lib/search/settings.js';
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
	import { CoachConversation } from '#lib/state/coach-conversation.svelte.js';
	import { ChessToolExecutor } from '#lib/llm/tool-executor.svelte.js';
	import type { PhysicalBoard } from '#lib/state/physical-board.svelte.js';
	import { Workspace } from '#lib/state/workspace.svelte.js';
	import { onMount, untrack } from 'svelte';

	const requestedFen = page.url.searchParams.get('fen');
	const hasRequestedFen = requestedFen !== null;
	const startFen =
		requestedFen && validateFenPosition(requestedFen).valid ? requestedFen : START_FEN;
	const initialSource = hasRequestedFen
		? ({ kind: 'fen', fen: startFen } as const)
		: ({ kind: 'default-game' } as const);

	const analysisStore = new AnalysisStore();
	const searchStore = new SearchStore();
	const searchService = new ChessposClient();

	let engineService = $state.raw<EngineService | null>(null);
	let engine = $derived(engineService?.client ?? null);
	let settings = $state<AnalysisSettings>({ ...DEFAULT_SETTINGS });
	let settingsReady = $state(false);
	let llmSettings = $state<LlmSettings>({ ...DEFAULT_LLM_SETTINGS });
	let llmSettingsReady = $state(false);
	let llmApiKey = $state('');
	let searchSettings = $state<PositionSearchSettings>({ ...DEFAULT_SEARCH_SETTINGS });
	let searchSettingsReady = $state(false);
	let rightTab = $state('analysis');
	let analysisSettingsOpen = $state(false);

	function createBoardConversation(board: PhysicalBoard) {
		let chat: ExplanationChat;
		let conversation: CoachConversation;
		const toolExecutor = new ChessToolExecutor({
			getEngine: () => engineService,
			getAnalysisSettings: () => settings,
			getConversation: () => conversation,
			getCurrentFen: () => board.fen,
			getPhysicalFens: () => board.allFens,
			getBoardId: () => board.id,
			getSearchService: () => searchService,
			searchStore,
			cache: analysisStore,
			onSettingsRequest: (request) => chat.requestAnalysisSettings(request)
		});
		chat = new ExplanationChat(
			(name, input) => toolExecutor.execute(name, input),
			() => toolExecutor.stop()
		);
		conversation = new CoachConversation(chat);
		toolExecutor.setKnownFensProvider(() => [
			board.fen,
			...chat.positionHistory.map((entry) => entry.fen)
		]);
		return {
			conversation,
			dispose: () => toolExecutor.dispose()
		};
	}

	const workspace = new Workspace({
		initial: initialSource,
		conversationFactory: createBoardConversation
	});
	const analysisController = new AnalysisController({
		getEngine: () => engineService,
		getBoard: () => workspace.activeBoard,
		getRightTab: () => rightTab,
		getSettings: () => settings,
		cache: analysisStore
	});
	let activeBoard = $derived(workspace.activeBoard);

	onMount(() => {
		settings = loadSettings();
		settingsReady = true;
		llmSettings = loadLlmSettings();
		llmApiKey = loadLlmApiKey();
		llmSettingsReady = true;
		searchSettings = loadSearchSettings();
		searchSettingsReady = true;

		const service = new EngineService({
			engine: settings.engine,
			network: settings.network,
			isolated: typeof crossOriginIsolated !== 'undefined' ? crossOriginIsolated : false
		});
		engineService = service;

		return () => {
			service.dispose();
			workspace.dispose();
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

	$effect(() => {
		if (!searchSettingsReady) return;
		saveSearchSettings(searchSettings);
	});

	function deleteLlmApiKey() {
		llmApiKey = '';
		clearLlmApiKey();
	}

	function openSearchResultBoard(searchFen: string) {
		workspace.createBoard({ kind: 'fen', fen: searchFen });
	}

	// A different engine build/network means a different worker.
	$effect(() => {
		if (!settingsReady || !engineService) return;
		engineService.configure(settings.engine, settings.network);
	});

	let fen = $derived(activeBoard.fen);
	let moveList = $derived(activeBoard.moveList);
	let lastMove = $derived(activeBoard.lastMove);
	let status = $derived(activeBoard.status);
	let finished = $derived(activeBoard.finished);
	let mode = $derived(activeBoard.mode);
	// A preview belongs to the line it came from, so a new position, another
	// tab, or a changed variation makes it unavailable.
	let activePreview = $derived.by<PreviewState | null>(() =>
		activePreviewFor(activeBoard, rightTab, engine?.lines ?? [])
	);
	let previewInfo = $derived(activePreview ? previewPosition(activePreview) : null);
	let displayFen = $derived(previewInfo?.fen ?? fen);
	let displayLastMove = $derived(previewInfo?.lastMove ?? lastMove);
	let displayStatus = $derived(previewInfo ? describeStatus(new Chess(previewInfo.fen)) : status);
	let evalScore = $derived.by<Score | null>(() => {
		const line = engine?.lines[0];
		if (!line?.score) return null;

		const turn: 'w' | 'b' = fen.split(' ')[1] === 'b' ? 'b' : 'w';
		return scoreFromWhite(line.score, turn);
	});
	let currentRequest = $derived(analysisRequestFor(engine, settings));
	let analysisSnapshot = $derived(engineContextFor(fen, engine, currentRequest, analysisStore));
	let analysisRecord = $derived(analysisStore.getPhysical(activeBoard.id, fen, currentRequest));

	function noteLlmAnalysis() {
		analysisController.noteLlmAnalysis();
	}

	function ensureAnalysis() {
		analysisController.ensureAnalysis();
	}

	function stopExplanation() {
		activeBoard.conversation.stop();
		engineService?.pause();
	}

	// Analysis follows the active physical board and the current right-pane tab.
	$effect(() => {
		analysisController.sync();
	});

	// Completed live analyses become cached physical-board records too. Use the
	// request that actually produced the engine output, never newer settings.
	$effect(() => {
		const client = engine;
		const board = activeBoard;
		if (!client || client.fen !== board.fen || client.lines.length === 0) return;
		if (client.search === 'searching') return;
		const activeRequest = engineService?.getActiveRequest();
		if (!activeRequest || activeRequest.fen !== board.fen) return;
		const snapshot = engineSnapshotFromClient(board.fen, client);
		if (!snapshot) return;
		untrack(() =>
			analysisStore.recordPhysical(
				board.id,
				board.fen,
				activeRequest.request,
				snapshot,
				rightTab === 'analysis' ? 'analysis-tab' : 'coach'
			)
		);
	});

	// A preview never survives a change of focused tree node.
	let lastFocus = { boardId: '', nodeId: -1 };
	$effect(() => {
		const board = activeBoard;
		const nodeId = board.tree.current.id;
		if (lastFocus.boardId === board.id && lastFocus.nodeId !== nodeId) board.clearPreview();
		lastFocus = { boardId: board.id, nodeId };
	});

	function applySettings(next: AnalysisSettings) {
		activeBoard.clearPreview();
		activeBoard.conversation.dismissSettingsRequest();
		settings = next;
	}

	function handleRightTabChange(value: string) {
		rightTab = value;
		if (value !== 'analysis') activeBoard.clearPreview();
	}

	function openAnalysisSettings() {
		handleRightTabChange('analysis');
		analysisSettingsOpen = true;
	}

	function previewMove(multipv: number, index: number, pv: string[]) {
		const current = activeBoard.preview;
		if (current && current.multipv === multipv && current.moves.length === index + 1) {
			activeBoard.clearPreview();
			return;
		}

		activeBoard.setPreview(startPreview(fen, { multipv, pv }, index));
	}

	function copyLine(pv: string[]) {
		activeBoard.copyLine(pv);
	}

	function placePiece(piece: SetupPiece, square: string) {
		activeBoard.placePiece(piece, square);
	}

	function setupMove(move: BoardMove) {
		activeBoard.setupMove(move);
	}

	function setupRemove(square: string) {
		activeBoard.setupRemove(square);
	}

	function changeSetupTurn(turn: 'w' | 'b') {
		activeBoard.setSetupTurn(turn);
	}

	function changeSetupCastling(castling: CastlingSelection) {
		activeBoard.setSetupCastling(castling);
	}

	function clearSetup() {
		activeBoard.clearSetup();
	}

	function restoreStartingPosition() {
		activeBoard.restoreStartingPosition();
	}

	function startPlaying() {
		activeBoard.startPlaying();
	}

	function changeMode(next: 'play' | 'setup') {
		activeBoard.changeMode(next);
	}

	function handleModeChange(value: string) {
		if (value === 'play' || value === 'setup') changeMode(value);
	}

	function legalMovesFrom(square: string): LegalMove[] {
		return activeBoard.legalMovesFrom(square);
	}

	function playMove(move: BoardMove): boolean {
		return activeBoard.playMove(move);
	}

	function importFen(fen: string) {
		activeBoard.importFen(fen);
	}

	function importPgn(game: PgnGame) {
		activeBoard.importPgn(game);
	}

	function handleKeydown(event: KeyboardEvent) {
		if (activeBoard.mode !== 'play') return;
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
			activeBoard.setPreview(
				stepPreview(activePreview, event.key === 'ArrowLeft' ? -1 : 1, engine?.lines ?? [])
			);
			return;
		}

		// The right arrow follows the first child, which is the main line.
		if (event.key === 'ArrowLeft') {
			activeBoard.tree.goBack();
		} else {
			activeBoard.tree.goForward();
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
				<div class="shrink-0 px-2 pt-2">
					<div class="mx-auto w-full max-w-[71vh]">
						<BoardTabs {workspace} />
					</div>
				</div>

				<div class="shrink-0 p-1 pb-2">
					<div class="mx-auto flex w-full max-w-[71vh] items-stretch gap-2">
						<div class="min-w-0 flex-1">
							<ChessBoard
								fen={mode === 'play' ? displayFen : activeBoard.setupFen}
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
						class="mx-auto mt-0 flex w-full max-w-[71vh] flex-wrap items-center justify-between gap-2"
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
									onclick={() => activeBoard.clearPreview()}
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
						bind:value={activeBoard.tab}
						class="mx-auto flex h-full min-h-0 w-full max-w-[71vh] flex-col gap-0"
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
								<MoveHistory tree={activeBoard.tree} />
							</Tabs.Content>
						{:else}
							<Tabs.Content value="setup" class="min-h-0 overflow-y-auto">
								<SetupPalette
									turn={activeBoard.setupTurn}
									castling={activeBoard.setupCastling}
									error={activeBoard.setupError}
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
				<Tabs.Root
					value={rightTab}
					onValueChange={handleRightTabChange}
					class="flex h-full min-h-0 flex-col gap-2"
				>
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
						{#if mode === 'play'}
							<AnalysisPanel
								client={engine}
								snapshot={analysisSnapshot}
								source={analysisRecord?.source === 'coach' ? 'coach' : null}
								bind:settingsOpen={analysisSettingsOpen}
								{fen}
								preview={activePreview}
								{status}
								{finished}
								{settings}
								onchange={applySettings}
								onpreview={previewMove}
								oncopy={copyLine}
								onpause={() => engineService?.pause()}
								onresume={() => engineService?.resume()}
							/>
						{:else}
							<p class="text-muted-foreground text-sm" data-testid="analysis-setup-message">
								Finish setup to analyse this position.
							</p>
						{/if}
					</Tabs.Content>

					<Tabs.Content value="explanations" class="min-h-0 flex-1 overflow-y-auto">
						<ExplanationPanel
							client={engine}
							chat={activeBoard.conversation.chat}
							fallbackMode={activeBoard.conversation.fallbackMode}
							{fen}
							rootFen={activeBoard.tree.root.fen}
							moves={moveList}
							active={rightTab === 'explanations'}
							setupMode={mode === 'setup'}
							settings={llmSettings}
							analysisSettings={settings}
							apiKey={llmApiKey}
							positionHistory={activeBoard.conversation.positionHistory}
							toolLimitReached={activeBoard.conversation.toolLimitReached}
							analysisCache={analysisStore}
							onchange={(next: LlmSettings, key: string) => {
								llmSettings = next;
								llmApiKey = key;
							}}
							onreset={() => activeBoard.conversation.reset()}
							ondeletekey={deleteLlmApiKey}
							onrememberposition={(positionFen: string, moveHistory: string) =>
								activeBoard.conversation.rememberPosition(positionFen, moveHistory)}
							onbeginturn={() => activeBoard.conversation.beginTurn()}
							onstop={stopExplanation}
							settingsRequest={activeBoard.conversation.settingsRequest}
							ondismisssettingsrequest={() => activeBoard.conversation.dismissSettingsRequest()}
							onanalysisrequested={noteLlmAnalysis}
							onensureanalysis={ensureAnalysis}
							onopenanalysissettings={openAnalysisSettings}
						/>
					</Tabs.Content>

					<Tabs.Content value="search" class="min-h-0 flex-1 overflow-y-auto">
						<SearchPanel
							boardId={activeBoard.id}
							{fen}
							setupMode={mode === 'setup'}
							settings={searchSettings}
							store={searchStore}
							service={searchService}
							canOpenNewBoard={workspace.canCreateBoard}
							onchange={(next: PositionSearchSettings) => {
								searchSettings = next;
							}}
							onopenboard={openSearchResultBoard}
						/>
					</Tabs.Content>
				</Tabs.Root>
			</div>
		</Resizable.Pane>
	</Resizable.PaneGroup>
</main>
