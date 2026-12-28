<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';

	export interface ConceptOption {
		id: string;
		label: string;
		detail: string;
	}

	export interface SelectedConcept {
		key: string;
		label: string;
		detail: string;
		strength: number;
		min: number;
		max: number;
		step: number;
	}

	interface Props {
		title: string;
		prefix: string;
		placeholder: string;
		options: ConceptOption[];
		selected: SelectedConcept[];
		onadd: (id: string) => void;
		onremove: (key: string) => void;
		onstrength: (key: string, value: number) => void;
	}

	let { title, prefix, placeholder, options, selected, onadd, onremove, onstrength }: Props =
		$props();

	let query = $state('');

	let selectedKeys = $derived(new Set(selected.map((item) => item.key)));

	let matches = $derived.by(() => {
		const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
		return options
			.filter((option) => !selectedKeys.has(option.id))
			.filter((option) => {
				if (!tokens.length) return true;
				const text = `${option.id} ${option.label} ${option.detail}`.toLowerCase();
				return tokens.every((token) => text.includes(token));
			})
			.slice(0, 24);
	});

	function choose(id: string) {
		onadd(id);
		query = '';
	}

	function strengthValue(event: Event): number {
		const value = Number((event.currentTarget as HTMLInputElement).value);
		return Number.isFinite(value) ? value : 0;
	}
</script>

<div class="flex flex-col gap-1.5" data-testid={`${prefix}-picker`}>
	<span class="text-xs font-medium">{title}</span>
	<Input
		data-testid={`${prefix}-search`}
		class="h-7 text-xs"
		{placeholder}
		value={query}
		oninput={(event: Event) => {
			query = (event.currentTarget as HTMLInputElement).value;
		}}
	/>
	{#if matches.length > 0}
		<div class="bg-popover max-h-36 overflow-y-auto rounded-md border p-1">
			{#each matches as option (option.id)}
				<button
					type="button"
					class="hover:bg-muted flex w-full flex-col items-start gap-0.5 rounded px-1.5 py-1 text-left text-xs"
					data-testid={`${prefix}-option-${option.id}`}
					onclick={() => choose(option.id)}
				>
					<span class="font-medium">{option.label}</span>
					<span class="text-muted-foreground text-[0.65rem]">{option.detail}</span>
				</button>
			{/each}
		</div>
	{/if}
	{#if selected.length > 0}
		<div class="flex flex-col gap-1">
			{#each selected as item (item.key)}
				<div
					class="flex items-center gap-2 rounded-md border px-2 py-1 text-xs"
					data-testid={`${prefix}-tag-${item.key}`}
					title={item.detail}
				>
					<span class="min-w-0 flex-1 truncate">{item.label}</span>
					<input
						type="range"
						class="w-24"
						min={item.min}
						max={item.max}
						step={item.step}
						value={String(item.strength)}
						aria-label={`${item.label} strength`}
						data-testid={`${prefix}-strength-${item.key}`}
						oninput={(event: Event) => onstrength(item.key, strengthValue(event))}
					/>
					<span class="w-10 text-right tabular-nums">{item.strength.toFixed(2)}</span>
					<Button
						type="button"
						variant="ghost"
						size="xs"
						aria-label={`Remove ${item.label}`}
						data-testid={`${prefix}-remove-${item.key}`}
						onclick={() => onremove(item.key)}
					>
						×
					</Button>
				</div>
			{/each}
		</div>
	{/if}
</div>
