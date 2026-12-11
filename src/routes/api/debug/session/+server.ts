import { dev } from '$app/env';
import { json } from '@sveltejs/kit';
import { resolve } from 'node:path';
import {
	DEBUG_SESSION_ROOT,
	startDebugSession,
	stopDebugSession
} from '#lib/debug/session-store.js';

const ROOT = resolve(process.cwd(), DEBUG_SESSION_ROOT);

function notFound(): Response {
	return new Response('Not found', { status: 404 });
}

function errorResponse(error: unknown): Response {
	return json(
		{ error: error instanceof Error ? error.message : 'The debug session request failed.' },
		{ status: 400 }
	);
}

export async function POST({ request }: { request: Request }): Promise<Response> {
	if (!dev) return notFound();

	let body: Record<string, unknown>;
	try {
		body = (await request.json()) as Record<string, unknown>;
	} catch {
		return json({ error: 'The debug session body was not valid JSON.' }, { status: 400 });
	}

	const action = body.action;
	const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
	if (!sessionId) return json({ error: 'The debug session id is missing.' }, { status: 400 });

	try {
		if (action === 'start') {
			const startedAt =
				typeof body.startedAt === 'string' ? body.startedAt : new Date().toISOString();
			const viewport =
				typeof body.viewport === 'object' && body.viewport !== null
					? (body.viewport as { width?: unknown; height?: unknown })
					: undefined;
			await startDebugSession(ROOT, {
				sessionId,
				startedAt,
				...(typeof body.url === 'string' ? { url: body.url } : {}),
				...(typeof body.userAgent === 'string' ? { userAgent: body.userAgent } : {}),
				...(viewport
					? {
							viewport: {
								width: Number(viewport.width) || 0,
								height: Number(viewport.height) || 0
							}
						}
					: {})
			});
		} else if (action === 'stop') {
			const stoppedAt =
				typeof body.stoppedAt === 'string' ? body.stoppedAt : new Date().toISOString();
			const frameCount = Number(body.frameCount);
			await stopDebugSession(ROOT, {
				sessionId,
				stoppedAt,
				...(Number.isFinite(frameCount) ? { frameCount } : {})
			});
		} else {
			return json({ error: 'Unknown debug session action.' }, { status: 400 });
		}

		return json({
			ok: true,
			sessionId,
			directory: `${DEBUG_SESSION_ROOT}/${sessionId}`
		});
	} catch (error) {
		return errorResponse(error);
	}
}
