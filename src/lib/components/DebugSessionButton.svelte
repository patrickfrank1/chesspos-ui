<script lang="ts">
	import BugPlayIcon from '@lucide/svelte/icons/bug-play';
	import BugStopIcon from '@lucide/svelte/icons/bug-stop';
	import { Button } from '#lib/components/ui/button/index.js';
	import { currentTabDisplayMediaOptions } from '#lib/debug/display-media.js';

	let recording = $state(false);
	let starting = $state(false);
	let error = $state('');
	let saved = $state('');
	let frameCount = $state(0);

	let stream: MediaStream | null = null;
	let video: HTMLVideoElement | null = null;
	let canvas: HTMLCanvasElement | null = null;
	let timer: ReturnType<typeof setInterval> | null = null;
	let sessionId = '';
	let frameIndex = 0;
	let capturePromise: Promise<void> | null = null;
	let stopping = false;

	function createSessionId(): string {
		const stamp = new Date().toISOString().replace(/[:.]/g, '-');
		return `debug-${stamp}-${Math.random().toString(36).slice(2, 8)}`;
	}

	function cleanupCapture(): void {
		recording = false;
		if (timer) {
			clearInterval(timer);
			timer = null;
		}
		if (stream) {
			for (const track of stream.getTracks()) track.stop();
			stream = null;
		}
		video?.remove();
		video = null;
		canvas = null;
	}

	function scheduleCapture(): void {
		if (!recording || capturePromise) return;
		capturePromise = captureFrame()
			.catch((caught) => {
				error = caught instanceof Error ? caught.message : 'A debug frame could not be saved.';
			})
			.finally(() => {
				capturePromise = null;
			});
	}

	async function captureFrame(): Promise<void> {
		if (!recording || !video || !sessionId) return;
		const width = video.videoWidth;
		const height = video.videoHeight;
		if (!width || !height) return;

		if (!canvas) canvas = document.createElement('canvas');
		canvas.width = width;
		canvas.height = height;
		const context = canvas.getContext('2d');
		if (!context) throw new Error('The debug recorder could not create a canvas.');
		context.drawImage(video, 0, 0, width, height);

		const blob = await new Promise<Blob | null>((resolve) => {
			canvas?.toBlob(resolve, 'image/png');
		});
		if (!blob) throw new Error('The debug recorder could not encode a screenshot.');

		const index = frameIndex;
		const form = new FormData();
		form.set('sessionId', sessionId);
		form.set('index', String(index));
		form.set('timestamp', new Date().toISOString());
		form.set('image', blob, `frame-${index}.png`);

		const response = await fetch('/api/debug/frame', { method: 'POST', body: form });
		if (!response.ok) {
			const detail = await response.text();
			throw new Error(detail || 'The debug frame could not be saved.');
		}

		frameIndex += 1;
		frameCount = frameIndex;
	}

	async function start(): Promise<void> {
		if (recording || starting) return;
		starting = true;
		error = '';
		saved = '';

		try {
			if (!navigator.mediaDevices?.getDisplayMedia) {
				throw new Error('Screen capture is not available in this browser.');
			}

			const media = await navigator.mediaDevices.getDisplayMedia(currentTabDisplayMediaOptions());
			stream = media;

			const element = document.createElement('video');
			element.srcObject = media;
			element.muted = true;
			element.playsInline = true;
			element.style.position = 'fixed';
			element.style.width = '1px';
			element.style.height = '1px';
			element.style.opacity = '0';
			element.style.pointerEvents = 'none';
			document.body.appendChild(element);
			video = element;
			await element.play();

			sessionId = createSessionId();
			frameIndex = 0;
			frameCount = 0;

			const response = await fetch('/api/debug/session', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					action: 'start',
					sessionId,
					startedAt: new Date().toISOString(),
					url: location.href,
					userAgent: navigator.userAgent,
					viewport: { width: window.innerWidth, height: window.innerHeight }
				})
			});
			if (!response.ok) {
				const detail = await response.text();
				throw new Error(detail || 'The debug session could not be started.');
			}

			media.getVideoTracks()[0]?.addEventListener(
				'ended',
				() => {
					void stop();
				},
				{ once: true }
			);

			recording = true;
			timer = setInterval(scheduleCapture, 500);
			scheduleCapture();
		} catch (caught) {
			error = caught instanceof Error ? caught.message : 'The debug session could not start.';
			cleanupCapture();
		} finally {
			starting = false;
		}
	}

	async function stop(): Promise<void> {
		if (!recording || stopping) return;
		stopping = true;
		recording = false;

		if (timer) {
			clearInterval(timer);
			timer = null;
		}
		if (stream) {
			for (const track of stream.getTracks()) track.stop();
			stream = null;
		}
		if (capturePromise) await capturePromise.catch(() => undefined);
		video?.remove();
		video = null;
		canvas = null;

		try {
			const response = await fetch('/api/debug/session', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					action: 'stop',
					sessionId,
					stoppedAt: new Date().toISOString(),
					frameCount
				})
			});
			if (!response.ok) {
				const detail = await response.text();
				throw new Error(detail || 'The debug session could not be stopped.');
			}
			saved = `Saved ${frameCount} frame${frameCount === 1 ? '' : 's'} to .debug/sessions/${sessionId}`;
		} catch (caught) {
			error = caught instanceof Error ? caught.message : 'The debug session could not be stopped.';
		} finally {
			stopping = false;
		}
	}

	$effect(() => {
		return () => {
			void stop();
		};
	});
</script>

<div class="flex flex-col items-end gap-1">
	<Button
		variant={recording ? 'destructive' : 'outline'}
		size="icon-sm"
		data-testid="debug-session"
		aria-label={recording ? 'Stop debug session' : 'Start debug session'}
		title={recording
			? 'Stop the debug session'
			: 'Record this tab every 500 ms for the coding agent (choose “This Tab” if asked)'}
		disabled={starting}
		onclick={() => (recording ? void stop() : void start())}
	>
		{#if recording}
			<BugStopIcon class="size-4" />
		{:else}
			<BugPlayIcon class="size-4" />
		{/if}
	</Button>

	{#if recording}
		<span class="text-muted-foreground text-[0.65rem]" data-testid="debug-recording">
			REC · {frameCount}
		</span>
	{:else if saved}
		<span
			class="text-muted-foreground max-w-56 text-right text-[0.65rem]"
			data-testid="debug-saved"
		>
			{saved}
		</span>
	{/if}
	{#if error}
		<span class="text-destructive max-w-56 text-right text-[0.65rem]" data-testid="debug-error">
			{error}
		</span>
	{/if}
</div>
