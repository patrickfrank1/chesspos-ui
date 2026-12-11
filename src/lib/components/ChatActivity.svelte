<script lang="ts">
	import { getToolName, isToolUIPart } from 'ai';
	import ChatTraceContent from '#lib/components/ChatTraceContent.svelte';
	import { toolLabel, type ChatPart, type ChatPartEntry } from '#lib/llm/chat-parts.js';
	import { cn } from '#lib/utils.js';

	interface Props {
		entries: ChatPartEntry[];
	}

	let { entries }: Props = $props();
	let open = $state(false);

	const TOOL_PLURALS: Record<string, { one: string; many: string }> = {
		'Engine analysis': { one: 'engine analysis', many: 'engine analyses' },
		'Motif summary': { one: 'motif summary', many: 'motif summaries' },
		'Virtual board': { one: 'virtual board', many: 'virtual boards' },
		Board: { one: 'board', many: 'boards' }
	};

	function pluralFor(label: string): { one: string; many: string } {
		return TOOL_PLURALS[label] ?? { one: label.toLowerCase(), many: `${label.toLowerCase()}s` };
	}

	function traceLabel(part: ChatPart): string {
		if (part.type === 'reasoning') return 'Reasoning';
		if (isToolUIPart(part)) return toolLabel(getToolName(part));
		return 'Activity';
	}

	let single = $derived(entries.length === 1 ? entries[0] : null);
	let singleReasoning = $derived(single?.part.type === 'reasoning');
	let summary = $derived.by(() => {
		if (single) return traceLabel(single.part);

		const counts: Record<string, { one: string; many: string; count: number }> = {};
		const order: string[] = [];
		for (const entry of entries) {
			const part = entry.part;
			let labels: { one: string; many: string };
			if (part.type === 'reasoning') {
				labels = { one: 'reasoning step', many: 'reasoning steps' };
			} else if (isToolUIPart(part)) {
				labels = pluralFor(toolLabel(getToolName(part)));
			} else {
				continue;
			}

			const existing = counts[labels.one];
			if (existing) existing.count += 1;
			else {
				counts[labels.one] = { ...labels, count: 1 };
				order.push(labels.one);
			}
		}

		return order
			.map((key) => {
				const { one, many, count } = counts[key];
				return `${count} ${count === 1 ? one : many}`;
			})
			.join(', ');
	});
</script>

<details
	class={cn('rounded-md border p-2 text-xs', singleReasoning && 'text-muted-foreground')}
	bind:open
	data-testid={singleReasoning ? 'chat-reasoning' : 'chat-activity'}
>
	<summary class="text-muted-foreground cursor-pointer">{summary}</summary>
	{#if open}
		<div class="mt-2 flex flex-col gap-2">
			{#each entries as entry (entry.key)}
				<section class="border-t pt-2 first:border-t-0 first:pt-0">
					{#if entries.length > 1}
						<h4
							class="text-muted-foreground mb-1 text-[0.65rem] font-semibold uppercase tracking-wide"
						>
							{traceLabel(entry.part)}
						</h4>
					{/if}
					<ChatTraceContent part={entry.part} />
				</section>
			{/each}
		</div>
	{/if}
</details>
