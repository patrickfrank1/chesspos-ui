<script lang="ts">
	interface Props {
		title?: string;
		description: string;
	}

	let { title = 'Not available yet', description }: Props = $props();
</script>

<div class="flex h-full flex-col items-center justify-center gap-1 p-6 text-center">
	<p class="text-sm font-medium">{title}</p>
	<p class="text-muted-foreground max-w-xs text-sm">{description}</p>
</div>
