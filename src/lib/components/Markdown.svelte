<script lang="ts">
	import DOMPurify from 'dompurify';
	import { marked } from 'marked';

	interface Props {
		text: string;
		class?: string;
	}

	let { text, class: className = '' }: Props = $props();
	let html = $derived.by(() => {
		if (typeof window === 'undefined') return '';
		const raw = marked.parse(text, { async: false, gfm: true, breaks: true });
		return DOMPurify.sanitize(raw, { USE_PROFILES: { html: true } });
	});
</script>

<div
	class={[
		'text-sm leading-relaxed',
		'[&_p]:mb-2 [&_p:last-child]:mb-0',
		'[&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5',
		'[&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5',
		'[&_li]:mb-0.5',
		'[&_h1]:mb-2 [&_h1]:text-base [&_h1]:font-semibold',
		'[&_h2]:mb-1.5 [&_h2]:text-sm [&_h2]:font-semibold',
		'[&_h3]:mb-1 [&_h3]:font-semibold',
		'[&_code]:bg-muted [&_code]:rounded [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.8em]',
		'[&_pre]:bg-muted [&_pre]:mb-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:p-2',
		'[&_blockquote]:text-muted-foreground [&_blockquote]:border-l-2 [&_blockquote]:pl-2',
		'[&_a]:underline',
		'[&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_td]:border [&_td]:px-2 [&_td]:py-1',
		className
	]}
>
	{@html html}
</div>
