<script lang="ts">
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { STOCKFISH_BUILDS, findEngine } from '#lib/engine/engines.js';
	import { LC0_NETWORK_GROUPS, findLc0Network, isLc0NetworkId } from '#lib/engine/lc0.js';
	import {
		DEFAULT_SETTINGS,
		HASH_OPTIONS,
		MULTIPV_OPTIONS,
		type AnalysisSettings
	} from '#lib/engine/settings.js';

	interface Props {
		settings: AnalysisSettings;
		threadsAvailable: boolean;
		threadsMax: number;
		open?: boolean;
		onchange: (settings: AnalysisSettings) => void;
	}

	let {
		settings,
		threadsAvailable,
		threadsMax,
		open = $bindable(false),
		onchange
	}: Props = $props();

	let draft = $state<AnalysisSettings>({ ...DEFAULT_SETTINGS });

	$effect(() => {
		if (open) draft = { ...settings };
	});

	function update(patch: Partial<AnalysisSettings>) {
		draft = { ...draft, ...patch };
	}

	function apply() {
		onchange(draft);
		open = false;
	}

	function updateDepth(value: string) {
		const depth = Number(value);
		if (!Number.isFinite(depth)) return;
		update({ depth: Math.min(30, Math.max(1, Math.round(depth))) });
	}

	function onDepthChange(event: Event) {
		updateDepth((event.currentTarget as HTMLInputElement).value);
	}

	function updateLines(value: string | undefined) {
		if (value) update({ multipv: Number(value) });
	}

	function updateMemory(value: string | undefined) {
		if (value) update({ hash: Number(value) });
	}

	function updateNetwork(value: string | undefined) {
		if (isLc0NetworkId(value)) update({ network: value });
	}

	function updateBuild(value: string | undefined) {
		if (value === 'lite' || value === 'full') update({ engine: value });
	}

	function updateThreads(event: Event) {
		const value = Number((event.currentTarget as HTMLInputElement).value);
		if (!Number.isFinite(value)) return;
		update({ threads: Math.min(threadsMax, Math.max(1, Math.round(value))) });
	}
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="outline"
				size="icon-sm"
				data-testid="analysis-settings"
				aria-label="Analysis settings"
			>
				<SettingsIcon />
			</Button>
		{/snippet}
	</Popover.Trigger>

	<Popover.Content align="end" class="w-72">
		<Popover.Header>
			<Popover.Title>Analysis settings</Popover.Title>
		</Popover.Header>

		<Field.FieldGroup class="gap-3">
			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="setting-depth">Depth</Field.FieldLabel>
				<Input
					id="setting-depth"
					data-testid="setting-depth"
					type="number"
					min="1"
					max="30"
					class="h-7 w-16 text-right"
					disabled={draft.infinite}
					value={String(draft.depth)}
					onchange={onDepthChange}
				/>
			</Field.Field>

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="setting-infinite">Infinite</Field.FieldLabel>
				<Switch
					id="setting-infinite"
					data-testid="setting-infinite"
					checked={draft.infinite}
					onCheckedChange={(checked: boolean) => update({ infinite: checked })}
				/>
			</Field.Field>

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="setting-lines">Lines</Field.FieldLabel>
				<Select.Root type="single" value={String(draft.multipv)} onValueChange={updateLines}>
					<Select.Trigger id="setting-lines" data-testid="setting-lines" size="sm">
						{draft.multipv}
					</Select.Trigger>
					<Select.Content>
						{#each MULTIPV_OPTIONS as lines (lines)}
							<Select.Item
								value={String(lines)}
								label={String(lines)}
								data-testid={`lines-${lines}`}
							/>
						{/each}
					</Select.Content>
				</Select.Root>
			</Field.Field>

			{#if draft.engine === 'lc0'}
				<Field.Field orientation="horizontal">
					<Field.FieldLabel for="setting-network">Network</Field.FieldLabel>
					<Select.Root type="single" value={draft.network} onValueChange={updateNetwork}>
						<Select.Trigger id="setting-network" data-testid="setting-network" size="sm">
							{findLc0Network(draft.network).name}
						</Select.Trigger>
						<Select.Content>
							{#each LC0_NETWORK_GROUPS as group (group.label)}
								<Select.Group>
									<Select.Label>{group.label}</Select.Label>
									{#each group.networks as network (network.id)}
										<Select.Item
											value={network.id}
											label={network.name}
											title={`${network.description} Download: ${network.size}`}
											data-testid={`network-${network.id}`}
										>
											<span class="flex flex-col gap-0.5">
												<span>{network.name}</span>
												<span class="text-muted-foreground text-xs">{network.size}</span>
											</span>
										</Select.Item>
									{/each}
								</Select.Group>
							{/each}
						</Select.Content>
					</Select.Root>
				</Field.Field>
				<Field.FieldDescription data-testid="setting-network-description">
					{findLc0Network(draft.network).description} Download:
					{findLc0Network(draft.network).size}.
				</Field.FieldDescription>
			{:else}
				<Field.Field orientation="horizontal">
					<Field.FieldLabel for="setting-build">Build</Field.FieldLabel>
					<Select.Root type="single" value={draft.engine} onValueChange={updateBuild}>
						<Select.Trigger id="setting-build" data-testid="setting-build" size="sm">
							{findEngine(draft.engine).name}
						</Select.Trigger>
						<Select.Content>
							{#each STOCKFISH_BUILDS as build (build.id)}
								<Select.Item
									value={build.id}
									label={build.name}
									title={`${build.description} Download: ${build.size}`}
									data-testid={`build-${build.id}`}
								>
									<span class="flex flex-col gap-0.5">
										<span>{build.name}</span>
										<span class="text-muted-foreground text-xs">{build.size}</span>
									</span>
								</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				</Field.Field>
				<Field.FieldDescription data-testid="setting-build-description">
					{findEngine(draft.engine).description} Download: {findEngine(draft.engine).size}.
				</Field.FieldDescription>

				<Field.Field orientation="horizontal">
					<Field.FieldLabel for="setting-memory">Memory</Field.FieldLabel>
					<Select.Root type="single" value={String(draft.hash)} onValueChange={updateMemory}>
						<Select.Trigger id="setting-memory" data-testid="setting-memory" size="sm">
							{draft.hash} MB
						</Select.Trigger>
						<Select.Content>
							{#each HASH_OPTIONS as memory (memory)}
								<Select.Item
									value={String(memory)}
									label={`${memory} MB`}
									data-testid={`memory-${memory}`}
								>
									{memory} MB
								</Select.Item>
							{/each}
						</Select.Content>
					</Select.Root>
				</Field.Field>
			{/if}

			<Field.Field orientation="horizontal" data-disabled={!threadsAvailable}>
				<Field.FieldLabel for="setting-threads">Threads</Field.FieldLabel>
				<Input
					id="setting-threads"
					data-testid="setting-threads"
					type="number"
					min="1"
					max={threadsMax}
					class="h-7 w-16 text-right"
					disabled={!threadsAvailable}
					value={String(draft.threads)}
					onchange={updateThreads}
				/>
			</Field.Field>

			{#if !threadsAvailable}
				<Field.FieldDescription>
					{draft.engine === 'lc0'
						? 'Leela chooses its ONNX Runtime threads automatically.'
						: 'Threads need the multi-threaded engine.'}
				</Field.FieldDescription>
			{/if}

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="setting-raw">Raw engine output</Field.FieldLabel>
				<Switch
					id="setting-raw"
					data-testid="setting-raw"
					checked={draft.raw}
					onCheckedChange={(checked: boolean) => update({ raw: checked })}
				/>
			</Field.Field>

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="setting-advanced">Advanced stats</Field.FieldLabel>
				<Switch
					id="setting-advanced"
					data-testid="setting-advanced"
					checked={draft.advanced}
					onCheckedChange={(checked: boolean) => update({ advanced: checked })}
				/>
			</Field.Field>
		</Field.FieldGroup>

		<div class="flex justify-end border-t pt-2">
			<Button size="sm" data-testid="settings-apply" onclick={apply}>Apply</Button>
		</div>
	</Popover.Content>
</Popover.Root>
