<script lang="ts">
	import HistoryIcon from '@lucide/svelte/icons/history';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import XIcon from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import type { Workspace } from '#lib/state/workspace.svelte.js';
	import { cn } from '#lib/utils.js';

	interface Props {
		workspace: Workspace;
	}

	let { workspace }: Props = $props();
	let recentOpen = $state(false);

	function reopen(id: string) {
		workspace.reopenBoard(id);
		recentOpen = false;
	}
</script>

<div data-testid="board-tabs" class="flex min-w-0 items-center gap-1 border-b pb-1">
	<div
		role="tablist"
		aria-label="Physical boards"
		class="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
	>
		{#each workspace.boards as board (board.id)}
			{@const active = board.id === workspace.activeBoardId}
			<div
				data-testid="board-tab"
				data-title={board.title}
				data-active={active ? 'true' : 'false'}
				class={cn(
					'group flex min-w-0 items-center rounded-t-md border border-b-0 transition-colors',
					active
						? 'bg-background text-foreground shadow-sm'
						: 'bg-muted/40 text-muted-foreground hover:bg-muted'
				)}
			>
				<button
					type="button"
					role="tab"
					aria-selected={active}
					title={board.title}
					class="min-w-0 truncate px-2.5 py-1 text-xs font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					onclick={() => workspace.selectBoard(board.id)}
				>
					{board.title}
				</button>
				<Button
					variant="ghost"
					size="icon-xs"
					class="mr-0.5 size-5 rounded-sm"
					data-testid="board-tab-close"
					aria-label={`Close ${board.title}`}
					title={`Close ${board.title}`}
					onclick={() => workspace.closeBoard(board.id)}
				>
					<XIcon />
				</Button>
			</div>
		{/each}
	</div>

	<Button
		variant="ghost"
		size="icon-xs"
		data-testid="board-tab-add"
		aria-label="New board"
		title={workspace.canCreateBoard
			? 'New board'
			: `At most ${workspace.maxOpenBoards} boards can be open`}
		disabled={!workspace.canCreateBoard}
		onclick={() => workspace.createBoard()}
	>
		<PlusIcon />
	</Button>

	<Popover.Root bind:open={recentOpen}>
		<Popover.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					variant="ghost"
					size="icon-xs"
					data-testid="board-tab-recent"
					aria-label="Recently closed boards"
					title="Recently closed boards"
					disabled={workspace.closedBoards.length === 0}
				>
					<HistoryIcon />
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content align="end">
			<Popover.Header>
				<Popover.Title>Recently closed</Popover.Title>
				<Popover.Description>Reopen a closed physical board tab.</Popover.Description>
			</Popover.Header>

			<div class="flex flex-col gap-1">
				{#each workspace.closedBoards as board (board.id)}
					<div
						data-testid="closed-board"
						data-title={board.title}
						class="flex items-center justify-between gap-2"
					>
						<span class="min-w-0 truncate text-sm">{board.title}</span>
						<Button
							variant="outline"
							size="xs"
							disabled={!workspace.canReopenBoard}
							onclick={() => reopen(board.id)}
						>
							Reopen
						</Button>
					</div>
				{/each}
			</div>

			{#if !workspace.canReopenBoard && workspace.closedBoards.length > 0}
				<p class="text-muted-foreground text-xs">Close a board tab before reopening another one.</p>
			{/if}
		</Popover.Content>
	</Popover.Root>
</div>
