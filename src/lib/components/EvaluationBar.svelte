<script lang="ts">
	import { whiteShare, type Score } from '#lib/engine/uci.js';

	interface Props {
		score: Score | null;
	}

	let { score }: Props = $props();

	let share = $derived(whiteShare(score));
</script>

<div
	data-testid="eval-bar"
	class="bg-black relative w-3 shrink-0 overflow-hidden rounded-sm border border-border"
	role="img"
	aria-label="Evaluation bar"
>
	<div
		data-testid="eval-fill"
		class="absolute inset-x-0 bottom-0 bg-white transition-[height] duration-300"
		style="height: {(share * 100).toFixed(1)}%"
	></div>
	<!-- Marking the equal position. -->
	<div
		data-testid="eval-mid"
		class="absolute inset-x-0 top-1/2 z-10 h-0.5 -translate-y-1/2 bg-red-500"
	></div>
</div>
