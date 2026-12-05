<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { cn } from '#lib/utils.js';
	import { tokenizeMoveList } from '#lib/chess/notation.js';
	import type { GameNode, GameTree } from '#lib/chess/game-tree.svelte.js';

	interface Props {
		tree: GameTree;
	}

	let { tree }: Props = $props();

	let list = $state<HTMLDivElement | null>(null);

	$effect(() => {
		void tree.current.id;
		const current = list?.querySelector<HTMLElement>('[aria-current="true"]');
		if (current && typeof current.scrollIntoView === 'function') {
			current.scrollIntoView({ block: 'nearest' });
		}
	});

	// A real space, so the history reads as one string and copies as one.
	const TOKEN_SEPARATOR = ' ';
</script>

<section data-testid="move-history" class="flex flex-col gap-2 rounded-lg border p-3">
	<header class="flex items-center justify-between gap-2">
		<h2 class="text-sm font-medium">Moves</h2>

		<div class="flex items-center gap-0.5">
			<Button
				variant="ghost"
				size="icon-xs"
				aria-label="First position"
				disabled={!tree.canGoBack}
				onclick={() => tree.goToStart()}
			>
				<span aria-hidden="true">«</span>
			</Button>
			<Button
				variant="ghost"
				size="icon-xs"
				aria-label="Previous move"
				disabled={!tree.canGoBack}
				onclick={() => tree.goBack()}
			>
				<span aria-hidden="true">‹</span>
			</Button>
			<Button
				variant="ghost"
				size="icon-xs"
				aria-label="Next move"
				disabled={!tree.canGoForward}
				onclick={() => tree.goForward()}
			>
				<span aria-hidden="true">›</span>
			</Button>
			<Button
				variant="ghost"
				size="icon-xs"
				aria-label="Last move"
				disabled={!tree.canGoForward}
				onclick={() => tree.goToEnd()}
			>
				<span aria-hidden="true">»</span>
			</Button>
		</div>
	</header>

	{#if tree.root.children.length === 0}
		<p class="text-muted-foreground text-sm">No moves yet.</p>
	{:else}
		{@const tokens = tokenizeMoveList(tree.root.children)}
		<!-- prettier-ignore -->
		<div bind:this={list} data-testid="move-list" class="text-sm leading-7">{#each tokens as token (token.key)}{#if token.spaceBefore}{TOKEN_SEPARATOR}{/if}{#if token.kind === 'move'}{@render moveButton(token.node)}{:else}<span class="text-muted-foreground align-middle">{token.text}</span>{/if}{/each}</div>
	{/if}
</section>

<!-- prettier-ignore -->
{#snippet moveButton(node: GameNode)}<Button variant="ghost" size="xs" class={cn('h-6 align-middle px-1.5 font-mono', tree.current.id === node.id && 'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground')} aria-label={node.move?.san} aria-current={tree.current.id === node.id ? 'true' : undefined} onclick={() => tree.goTo(node)}>{node.move?.san}</Button>{/snippet}
