<script lang="ts">
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import { untrack } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { MOTIFS } from '#lib/motifs/index.js';
	import { normalizeSearchSettings, type PositionSearchSettings } from '#lib/search/settings.js';
	import type {
		GameFilterInput,
		PositionFilterInput,
		SteeringVectorMetadata
	} from '#lib/search/types.js';
	import SearchConceptPicker, {
		type ConceptOption,
		type SelectedConcept
	} from './SearchConceptPicker.svelte';

	interface Props {
		settings: PositionSearchSettings;
		fen: string;
		activeMotifs: string[];
		steeringVectors: SteeringVectorMetadata[];
		steeringLoading?: boolean;
		steeringError?: string;
		open?: boolean;
		onrequestcatalog?: () => void;
		onchange: (settings: PositionSearchSettings) => void;
	}

	let {
		settings,
		fen,
		activeMotifs,
		steeringVectors,
		steeringLoading = false,
		steeringError = '',
		open = $bindable(false),
		onrequestcatalog,
		onchange
	}: Props = $props();

	const MOTIF_BY_ID = new Map(MOTIFS.map((motif) => [motif.id, motif]));
	const PIECE_TYPE_KEYS = [
		'white_pawn',
		'white_knight',
		'white_bishop',
		'white_rook',
		'white_queen',
		'white_king',
		'black_pawn',
		'black_knight',
		'black_bishop',
		'black_rook',
		'black_queen',
		'black_king'
	];
	const POSITION_FILTERS: { key: keyof PositionFilterInput; label: string; type: string }[] = [
		{ key: 'min_elo', label: 'Min Elo', type: 'number' },
		{ key: 'max_elo', label: 'Max Elo', type: 'number' },
		{ key: 'min_year', label: 'Min year', type: 'number' },
		{ key: 'max_year', label: 'Max year', type: 'number' },
		{ key: 'min_date', label: 'Min date', type: 'date' },
		{ key: 'max_date', label: 'Max date', type: 'date' },
		{ key: 'result', label: 'Result', type: 'text' },
		{ key: 'split', label: 'Split', type: 'text' },
		{ key: 'min_ply', label: 'Min ply', type: 'number' },
		{ key: 'max_ply', label: 'Max ply', type: 'number' },
		{ key: 'min_pieces', label: 'Min pieces', type: 'number' },
		{ key: 'max_pieces', label: 'Max pieces', type: 'number' },
		{ key: 'exclude_game_id', label: 'Exclude game id', type: 'text' }
	];
	const GAME_FILTERS: { key: keyof GameFilterInput; label: string; type: string }[] = [
		{ key: 'game_ids', label: 'Game ids', type: 'ids' },
		{ key: 'header_ids', label: 'Header ids', type: 'ids' },
		{ key: 'white', label: 'White', type: 'text' },
		{ key: 'black', label: 'Black', type: 'text' },
		{ key: 'player', label: 'Player', type: 'text' },
		{ key: 'min_elo', label: 'Min Elo', type: 'number' },
		{ key: 'max_elo', label: 'Max Elo', type: 'number' },
		{ key: 'min_white_elo', label: 'Min white Elo', type: 'number' },
		{ key: 'max_white_elo', label: 'Max white Elo', type: 'number' },
		{ key: 'min_black_elo', label: 'Min black Elo', type: 'number' },
		{ key: 'max_black_elo', label: 'Max black Elo', type: 'number' },
		{ key: 'min_year', label: 'Min year', type: 'number' },
		{ key: 'max_year', label: 'Max year', type: 'number' },
		{ key: 'min_date', label: 'Min date', type: 'date' },
		{ key: 'max_date', label: 'Max date', type: 'date' },
		{ key: 'result', label: 'Result', type: 'text' },
		{ key: 'split', label: 'Split', type: 'text' },
		{ key: 'eco', label: 'ECO', type: 'text' },
		{ key: 'event', label: 'Event', type: 'text' },
		{ key: 'site', label: 'Site', type: 'text' },
		{ key: 'round', label: 'Round', type: 'text' },
		{ key: 'source_id', label: 'Source id', type: 'number' },
		{ key: 'min_plies', label: 'Min plies', type: 'number' },
		{ key: 'max_plies', label: 'Max plies', type: 'number' },
		{ key: 'min_moves', label: 'Min moves', type: 'number' },
		{ key: 'max_moves', label: 'Max moves', type: 'number' }
	];

	let draft = $state<PositionSearchSettings>(untrack(() => normalizeSearchSettings(settings)));
	let squareWeightsText = $state('');

	$effect(() => {
		if (!open) return;
		const next = normalizeSearchSettings(settings);
		if (next.mode === 'hybrid') {
			for (const id of activeMotifs) {
				if (next.motifWeights[id] === undefined) next.motifWeights[id] = 1;
			}
		}
		draft = next;
		squareWeightsText = next.squareWeights.join(', ');
	});

	$effect(() => {
		if (open && draft.expertMode) {
			untrack(() => onrequestcatalog?.());
		}
	});

	let motifOptions: ConceptOption[] = $derived(
		MOTIFS.map((motif) => ({
			id: motif.id,
			label: `${motif.id} ${motif.name}`,
			detail: `${motif.id.split('-')[0]} · ${motif.kind} · ${motif.tier}`
		}))
	);
	let steeringOptions: ConceptOption[] = $derived(
		steeringVectors.map((vector) => ({
			id: vector.vector_id,
			label: vector.name || vector.vector_id,
			detail: [vector.code, vector.kind, vector.family, vector.representation]
				.filter(Boolean)
				.join(' · ')
		}))
	);
	let selectedMotifs: SelectedConcept[] = $derived(
		Object.entries(draft.motifWeights)
			.filter(([, strength]) => strength > 0)
			.map(([id, strength]) => {
				const motif = MOTIF_BY_ID.get(id);
				return {
					key: id,
					label: motif ? `${motif.id} ${motif.name}` : id,
					detail: motif?.description ?? id,
					strength,
					min: 0,
					max: 4,
					step: 0.25
				};
			})
	);
	let selectedSteering: SelectedConcept[] = $derived(
		draft.steering.map((term) => {
			const vector = steeringVectors.find((item) => item.vector_id === term.key);
			return {
				key: term.key,
				label: vector?.name || term.key,
				detail: vector?.description ?? term.key,
				strength: term.strength,
				min: -8,
				max: 8,
				step: 0.25
			};
		})
	);

	function update(patch: Partial<PositionSearchSettings>) {
		draft = { ...draft, ...patch };
	}

	function updateAnn(patch: Partial<PositionSearchSettings['ann']>) {
		draft = { ...draft, ann: { ...draft.ann, ...patch } };
	}

	function numberValue(event: Event): number | null {
		const raw = (event.currentTarget as HTMLInputElement).value.trim();
		if (raw === '') return null;
		const value = Number(raw);
		return Number.isFinite(value) ? value : null;
	}

	function onRefineFactor(event: Event) {
		const value = numberValue(event);
		updateAnn({ refineFactor: value === null ? null : Math.max(1, Math.round(value)) });
	}

	function parseSquareWeights(raw: string): number[] {
		const trimmed = raw.trim();
		if (!trimmed) return [];
		const values = trimmed
			.split(/[\s,]+/)
			.filter(Boolean)
			.map((item) => Number(item))
			.filter((item) => Number.isFinite(item) && item >= 0);
		return values.length === 64 ? values : [];
	}

	function onSquareWeights(event: Event) {
		squareWeightsText = (event.currentTarget as HTMLInputElement).value;
		const values = parseSquareWeights(squareWeightsText);
		if (squareWeightsText.trim() === '' || values.length === 64) {
			update({ squareWeights: values });
		}
	}

	function addMotif(id: string) {
		draft = {
			...draft,
			motifStrength: draft.motifStrength > 0 ? draft.motifStrength : 1,
			motifWeights: { ...draft.motifWeights, [id]: 1 }
		};
	}

	function removeMotif(key: string) {
		if (activeMotifs.includes(key)) {
			update({ motifWeights: { ...draft.motifWeights, [key]: 0 } });
			return;
		}
		const next = { ...draft.motifWeights };
		delete next[key];
		update({ motifWeights: next });
	}

	function setMotifStrength(key: string, value: number) {
		update({ motifWeights: { ...draft.motifWeights, [key]: value } });
	}

	function addSteering(key: string) {
		if (draft.steering.some((term) => term.key === key)) return;
		update({ steering: [...draft.steering, { key, strength: 1 }] });
	}

	function setSteeringStrength(key: string, value: number) {
		update({
			steering: draft.steering.map((term) =>
				term.key === key ? { ...term, strength: value } : term
			)
		});
	}

	function removeSteering(key: string) {
		update({ steering: draft.steering.filter((term) => term.key !== key) });
	}

	function setFilterValue(group: 'position' | 'game', key: string, value: string, type: string) {
		let next: unknown = value.trim();
		if (type === 'number') {
			if (next === '') next = undefined;
			else {
				const number = Number(next);
				next = Number.isFinite(number) ? Math.max(0, Math.round(number)) : undefined;
			}
		} else if (type === 'ids') {
			const values = String(next)
				.split(/[\s,]+/)
				.filter(Boolean);
			next = values.length ? values : undefined;
		} else if (next === '') {
			next = undefined;
		}
		if (group === 'position') {
			const position = { ...draft.filters.position } as Record<string, unknown>;
			if (next === undefined) delete position[key];
			else position[key] = next;
			update({
				filters: { ...draft.filters, position }
			});
		} else {
			const game = { ...draft.filters.game } as Record<string, unknown>;
			if (next === undefined) delete game[key];
			else game[key] = next;
			update({ filters: { ...draft.filters, game } });
		}
	}

	function filterValue(group: 'position' | 'game', key: string): string {
		const value =
			group === 'position'
				? (draft.filters.position as Record<string, unknown>)[key]
				: (draft.filters.game as Record<string, unknown>)[key];
		if (Array.isArray(value)) return value.join(', ');
		if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
			return String(value);
		}
		return '';
	}

	function setGroupBy(value: string | undefined) {
		if (value === 'position' || value === 'game') {
			update({ groupBy: value });
		}
	}

	function setNameMatch(value: string | undefined) {
		const game = { ...draft.filters.game };
		if (!value || value === 'default') delete game.name_match;
		else if (value === 'exact' || value === 'prefix' || value === 'contains') {
			game.name_match = value;
		}
		update({ filters: { ...draft.filters, game } });
	}

	function setPieceTypeWeight(key: string, event: Event) {
		const value = numberValue(event);
		const next = { ...draft.pieceTypeWeights };
		if (value === null || value < 0) delete next[key];
		else next[key] = value;
		update({ pieceTypeWeights: next });
	}

	function apply() {
		const next = normalizeSearchSettings({
			...draft,
			squareWeights: parseSquareWeights(squareWeightsText)
		});
		onchange(next);
		open = false;
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="outline"
				size="icon-sm"
				data-testid="search-settings"
				aria-label="Search settings"
			>
				<SettingsIcon />
			</Button>
		{/snippet}
	</Popover.Trigger>

	<Popover.Content align="end" class="max-h-[85vh] w-[32rem] max-w-[95vw] overflow-y-auto">
		<Popover.Header>
			<Popover.Title>Search settings</Popover.Title>
			<Popover.Description>
				The Search tab keeps the common controls small. Expert mode shows every backend option.
			</Popover.Description>
		</Popover.Header>

		<Field.FieldGroup class="gap-3">
			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="search-expert-mode">Expert mode</Field.FieldLabel>
				<Switch
					id="search-expert-mode"
					data-testid="search-expert-mode"
					checked={draft.expertMode}
					onCheckedChange={(checked: boolean) => update({ expertMode: checked })}
				/>
			</Field.Field>

			{#if !draft.expertMode}
				<Field.FieldDescription>
					The simple controls use game grouping, 500 candidates, hybrid active-motif reranking and
					piece reranking. Turn on Expert mode to change grouping, retrieval, concepts, weights and
					filters.
				</Field.FieldDescription>
			{:else}
				<details open>
					<summary class="cursor-pointer text-xs font-medium">
						Retrieval and result grouping
					</summary>
					<div class="mt-2 grid grid-cols-2 gap-2">
						<Field.Field>
							<Field.FieldLabel for="setting-group-by">Group by</Field.FieldLabel>
							<Select.Root type="single" value={draft.groupBy} onValueChange={setGroupBy}>
								<Select.Trigger id="setting-group-by" data-testid="setting-group-by" size="sm">
									{draft.groupBy === 'game' ? 'Game' : 'Position'}
								</Select.Trigger>
								<Select.Content>
									<Select.Group>
										<Select.Item value="game" label="Game" data-testid="group-by-game" />
										<Select.Item
											value="position"
											label="Position"
											data-testid="group-by-position"
										/>
									</Select.Group>
								</Select.Content>
							</Select.Root>
						</Field.Field>
						<Field.Field>
							<Field.FieldLabel for="setting-candidate-limit">Candidate limit</Field.FieldLabel>
							<Input
								id="setting-candidate-limit"
								data-testid="setting-candidate-limit"
								type="number"
								min="1"
								max="5000"
								class="h-7"
								value={String(draft.candidateLimit)}
								oninput={(event: Event) => {
									const value = numberValue(event);
									if (value !== null) update({ candidateLimit: Math.round(value) });
								}}
							/>
						</Field.Field>
						<Field.Field>
							<Field.FieldLabel for="setting-nprobes">nprobes</Field.FieldLabel>
							<Input
								id="setting-nprobes"
								data-testid="setting-nprobes"
								type="number"
								min="1"
								class="h-7"
								value={String(draft.ann.nprobes)}
								oninput={(event: Event) => {
									const value = numberValue(event);
									if (value !== null) updateAnn({ nprobes: Math.round(value) });
								}}
							/>
						</Field.Field>
						<Field.Field>
							<Field.FieldLabel for="setting-refine-factor">Refine factor</Field.FieldLabel>
							<Input
								id="setting-refine-factor"
								data-testid="setting-refine-factor"
								type="number"
								min="1"
								class="h-7"
								placeholder="Off"
								value={draft.ann.refineFactor === null ? '' : String(draft.ann.refineFactor)}
								oninput={onRefineFactor}
							/>
						</Field.Field>
						<Field.Field orientation="horizontal">
							<Field.FieldLabel for="setting-exact">Exact vector search</Field.FieldLabel>
							<Switch
								id="setting-exact"
								data-testid="setting-exact"
								checked={draft.ann.exact}
								onCheckedChange={(checked: boolean) => updateAnn({ exact: checked })}
							/>
						</Field.Field>
					</div>
				</details>

				<details open>
					<summary class="cursor-pointer text-xs font-medium">Hybrid reranking</summary>
					<div class="mt-2 grid grid-cols-2 gap-2">
						<Field.Field>
							<Field.FieldLabel for="setting-motif-strength">Motif strength</Field.FieldLabel>
							<Input
								id="setting-motif-strength"
								data-testid="setting-motif-strength"
								type="number"
								min="0"
								max="4"
								step="0.25"
								class="h-7"
								value={String(draft.motifStrength)}
								oninput={(event: Event) => {
									const value = numberValue(event);
									if (value !== null) update({ motifStrength: value });
								}}
							/>
						</Field.Field>
						<Field.Field>
							<Field.FieldLabel for="setting-piece-strength">Piece strength</Field.FieldLabel>
							<Input
								id="setting-piece-strength"
								data-testid="setting-piece-strength"
								type="number"
								min="0"
								max="4"
								step="0.25"
								class="h-7"
								value={String(draft.pieceStrength)}
								oninput={(event: Event) => {
									const value = numberValue(event);
									if (value !== null) update({ pieceStrength: value });
								}}
							/>
						</Field.Field>
					</div>
					<Field.Field>
						<Field.FieldLabel for="setting-square-weights">
							Square weights (64 values)
						</Field.FieldLabel>
						<Input
							id="setting-square-weights"
							data-testid="setting-square-weights"
							class="h-7 text-xs"
							placeholder="Empty uses 1 for every square (a1..h1, ..., a8..h8)"
							value={squareWeightsText}
							oninput={onSquareWeights}
						/>
					</Field.Field>
					<details>
						<summary class="cursor-pointer text-xs">Piece type weights</summary>
						<div class="mt-1 grid grid-cols-2 gap-1">
							{#each PIECE_TYPE_KEYS as key (key)}
								<div class="flex items-center gap-1 text-[0.65rem]">
									<span class="min-w-0 flex-1 truncate">{key}</span>
									<Input
										type="number"
										min="0"
										step="0.25"
										class="h-6 w-16 text-right text-xs"
										data-testid={`setting-piece-weight-${key}`}
										value={String(draft.pieceTypeWeights[key] ?? 1)}
										oninput={(event: Event) => setPieceTypeWeight(key, event)}
									/>
								</div>
							{/each}
						</div>
					</details>
				</details>

				<details open>
					<summary class="cursor-pointer text-xs font-medium">Motifs and steering vectors</summary>
					<div class="mt-2 flex flex-col gap-2">
						<SearchConceptPicker
							title="Motifs"
							prefix="search-motif"
							placeholder="Search motifs by id, name or family…"
							options={motifOptions}
							selected={selectedMotifs}
							onadd={addMotif}
							onremove={removeMotif}
							onstrength={setMotifStrength}
						/>
						<SearchConceptPicker
							title="Steering vectors"
							prefix="search-steering"
							placeholder="Search steering vectors by name, code or family…"
							options={steeringOptions}
							selected={selectedSteering}
							onadd={addSteering}
							onremove={removeSteering}
							onstrength={setSteeringStrength}
						/>
						{#if steeringLoading}
							<p class="text-muted-foreground text-xs">Loading steering vectors…</p>
						{:else if steeringError}
							<p class="text-destructive text-xs">{steeringError}</p>
						{/if}
					</div>
				</details>

				<details open>
					<summary class="cursor-pointer text-xs font-medium">Position filters</summary>
					<div class="mt-2 grid grid-cols-2 gap-2">
						{#each POSITION_FILTERS as filter (filter.key)}
							<Field.Field>
								<Field.FieldLabel for={`search-filter-position-${filter.key}`}>
									{filter.label}
								</Field.FieldLabel>
								<Input
									id={`search-filter-position-${filter.key}`}
									data-testid={`search-filter-position-${filter.key.replaceAll('_', '-')}`}
									type={filter.type}
									class="h-7 text-xs"
									value={filterValue('position', filter.key)}
									oninput={(event: Event) =>
										setFilterValue(
											'position',
											filter.key,
											(event.currentTarget as HTMLInputElement).value,
											filter.type
										)}
								/>
							</Field.Field>
						{/each}
					</div>
				</details>

				<details open>
					<summary class="cursor-pointer text-xs font-medium">Game filters</summary>
					<div class="mt-2 grid grid-cols-2 gap-2">
						{#each GAME_FILTERS as filter (filter.key)}
							<Field.Field>
								<Field.FieldLabel for={`search-filter-game-${filter.key}`}>
									{filter.label}
								</Field.FieldLabel>
								<Input
									id={`search-filter-game-${filter.key}`}
									data-testid={`search-filter-game-${filter.key.replaceAll('_', '-')}`}
									type={filter.type === 'ids' ? 'text' : filter.type}
									class="h-7 text-xs"
									placeholder={filter.type === 'ids' ? 'Comma separated' : undefined}
									value={filterValue('game', filter.key)}
									oninput={(event: Event) =>
										setFilterValue(
											'game',
											filter.key,
											(event.currentTarget as HTMLInputElement).value,
											filter.type
										)}
								/>
							</Field.Field>
						{/each}
						<Field.Field>
							<Field.FieldLabel for="search-filter-game-name-match">Name match</Field.FieldLabel>
							<Select.Root
								type="single"
								value={draft.filters.game.name_match ?? 'default'}
								onValueChange={setNameMatch}
							>
								<Select.Trigger
									id="search-filter-game-name-match"
									data-testid="search-filter-game-name-match"
									size="sm"
								>
									{draft.filters.game.name_match ?? 'Default'}
								</Select.Trigger>
								<Select.Content>
									<Select.Group>
										<Select.Item value="default" label="Default (prefix)" />
										<Select.Item value="exact" label="Exact" />
										<Select.Item value="prefix" label="Prefix" />
										<Select.Item value="contains" label="Contains" />
									</Select.Group>
								</Select.Content>
							</Select.Root>
						</Field.Field>
					</div>
				</details>
			{/if}

			<div class="flex items-center justify-between gap-2 border-t pt-2">
				<span class="text-muted-foreground truncate text-[0.65rem]" title={fen}>{fen}</span>
				<Button size="sm" data-testid="search-settings-apply" onclick={apply}>Apply</Button>
			</div>
		</Field.FieldGroup>
	</Popover.Content>
</Popover.Root>
