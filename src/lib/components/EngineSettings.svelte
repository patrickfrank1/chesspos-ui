<script lang="ts">
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import {
		DEPTH_OPTIONS,
		HASH_OPTIONS,
		MULTIPV_OPTIONS,
		type AnalysisSettings
	} from '#lib/engine/settings.js';

	interface Props {
		settings: AnalysisSettings;
		threadsAvailable: boolean;
		threadsMax: number;
		onchange: (settings: AnalysisSettings) => void;
	}

	let { settings, threadsAvailable, threadsMax, onchange }: Props = $props();

	const threads = $derived(Array.from({ length: threadsMax }, (_, index) => index + 1));

	function update(patch: Partial<AnalysisSettings>) {
		onchange({ ...settings, ...patch });
	}

	function updateDepth(value: string | undefined) {
		if (!value) return;
		update({ depth: value === 'infinite' ? 'infinite' : Number(value) });
	}

	function updateLines(value: string | undefined) {
		if (value) update({ multipv: Number(value) });
	}

	function updateMemory(value: string | undefined) {
		if (value) update({ hash: Number(value) });
	}

	function updateThreads(value: string | undefined) {
		if (value) update({ threads: Number(value) });
	}
</script>

<Popover.Root>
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
				<Select.Root type="single" value={String(settings.depth)} onValueChange={updateDepth}>
					<Select.Trigger id="setting-depth" data-testid="setting-depth" size="sm">
						{settings.depth === 'infinite' ? 'Unlimited' : settings.depth}
					</Select.Trigger>
					<Select.Content>
						{#each DEPTH_OPTIONS as depth (depth)}
							<Select.Item
								value={String(depth)}
								label={String(depth)}
								data-testid={`depth-${depth}`}
							/>
						{/each}
						<Select.Item value="infinite" label="Unlimited" data-testid="depth-infinite">
							Unlimited
						</Select.Item>
					</Select.Content>
				</Select.Root>
			</Field.Field>

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="setting-lines">Lines</Field.FieldLabel>
				<Select.Root type="single" value={String(settings.multipv)} onValueChange={updateLines}>
					<Select.Trigger id="setting-lines" data-testid="setting-lines" size="sm">
						{settings.multipv}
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

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="setting-memory">Memory</Field.FieldLabel>
				<Select.Root type="single" value={String(settings.hash)} onValueChange={updateMemory}>
					<Select.Trigger id="setting-memory" data-testid="setting-memory" size="sm">
						{settings.hash} MB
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

			<Field.Field orientation="horizontal" data-disabled={!threadsAvailable}>
				<Field.FieldLabel for="setting-threads">Threads</Field.FieldLabel>
				<Select.Root
					type="single"
					disabled={!threadsAvailable}
					value={String(settings.threads)}
					onValueChange={updateThreads}
				>
					<Select.Trigger id="setting-threads" data-testid="setting-threads" size="sm">
						{settings.threads}
					</Select.Trigger>
					<Select.Content>
						{#each threads as count (count)}
							<Select.Item
								value={String(count)}
								label={String(count)}
								data-testid={`threads-${count}`}
							/>
						{/each}
					</Select.Content>
				</Select.Root>
			</Field.Field>

			{#if !threadsAvailable}
				<Field.FieldDescription>Threads need the multi-threaded engine.</Field.FieldDescription>
			{/if}

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="setting-raw">Raw engine output</Field.FieldLabel>
				<Switch
					id="setting-raw"
					data-testid="setting-raw"
					checked={settings.raw}
					onCheckedChange={(checked: boolean) => update({ raw: checked })}
				/>
			</Field.Field>

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="setting-advanced">Advanced stats</Field.FieldLabel>
				<Switch
					id="setting-advanced"
					data-testid="setting-advanced"
					checked={settings.advanced}
					onCheckedChange={(checked: boolean) => update({ advanced: checked })}
				/>
			</Field.Field>
		</Field.FieldGroup>
	</Popover.Content>
</Popover.Root>
