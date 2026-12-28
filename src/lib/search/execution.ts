export const DEFAULT_SEARCH_TIMEOUT_MS = 45_000;

export class SearchTimeoutError extends Error {
	readonly timeoutMs: number;

	constructor(timeoutMs: number) {
		const duration =
			timeoutMs < 1000 ? `${Math.round(timeoutMs)} ms` : `${Math.round(timeoutMs / 1000)} seconds`;
		super(
			`Position search timed out after ${duration}. Try a smaller candidate limit or nprobes, and avoid exact search.`
		);
		this.name = 'SearchTimeoutError';
		this.timeoutMs = timeoutMs;
	}
}

export function isAbortError(error: unknown): boolean {
	return (
		(error instanceof DOMException && error.name === 'AbortError') ||
		(error instanceof Error && error.name === 'AbortError')
	);
}

/**
 * Run one search request with a hard timeout and optional external
 * cancellation. The timeout always aborts the underlying request even if an
 * adapter ignores the signal.
 */
export async function runSearchRequest<T>(
	run: (signal: AbortSignal) => Promise<T>,
	options: { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<T> {
	const timeoutMs = options.timeoutMs ?? DEFAULT_SEARCH_TIMEOUT_MS;
	const controller = new AbortController();
	let timedOut = false;

	const onExternalAbort = () => controller.abort();
	if (options.signal?.aborted) controller.abort();
	else options.signal?.addEventListener('abort', onExternalAbort, { once: true });

	let rejectAborted: (error: Error) => void = () => {};
	const aborted = new Promise<never>((_resolve, reject) => {
		rejectAborted = reject;
	});
	const onAbort = () => {
		rejectAborted(
			timedOut ? new SearchTimeoutError(timeoutMs) : new DOMException('Aborted', 'AbortError')
		);
	};
	if (controller.signal.aborted) onAbort();
	else controller.signal.addEventListener('abort', onAbort, { once: true });

	const timer = setTimeout(() => {
		timedOut = true;
		controller.abort();
	}, timeoutMs);

	try {
		return await Promise.race([run(controller.signal), aborted]);
	} catch (error) {
		if (timedOut) throw new SearchTimeoutError(timeoutMs);
		throw error;
	} finally {
		clearTimeout(timer);
		options.signal?.removeEventListener('abort', onExternalAbort);
		controller.signal.removeEventListener('abort', onAbort);
	}
}
