<script lang="ts">
	import { getToolName, isToolUIPart } from 'ai';
	import Markdown from '#lib/components/Markdown.svelte';
	import { textOutput, toolLabel, type ChatPart } from '#lib/llm/chat-parts.js';

	interface Props {
		part: ChatPart;
	}

	let { part }: Props = $props();
</script>

{#if part.type === 'reasoning'}
	<Markdown text={part.text} streaming={part.state === 'streaming'} />
{:else if isToolUIPart(part)}
	{#if part.state === 'output-available'}
		<Markdown text={textOutput(part.output)} />
	{:else if part.state === 'output-error'}
		<p class="text-destructive text-xs">{part.errorText ?? 'The tool failed.'}</p>
	{:else}
		<p class="text-muted-foreground text-xs">{toolLabel(getToolName(part))}…</p>
	{/if}
{/if}
