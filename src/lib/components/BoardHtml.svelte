<script lang="ts">
	import DOMPurify from 'dompurify';

	interface Props {
		html: string;
	}

	let { html }: Props = $props();
	let safe = $derived.by(() => {
		if (typeof window === 'undefined') return '';
		return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });
	});
</script>

<div class="max-w-full" data-testid="board-html">
	{@html safe}
</div>
