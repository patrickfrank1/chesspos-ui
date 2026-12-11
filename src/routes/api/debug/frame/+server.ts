import { dev } from '$app/env';
import { json } from '@sveltejs/kit';
import { resolve } from 'node:path';
import { DEBUG_SESSION_ROOT, MAX_FRAME_BYTES, saveDebugFrame } from '#lib/debug/session-store.js';

const ROOT = resolve(process.cwd(), DEBUG_SESSION_ROOT);

function errorResponse(error: unknown): Response {
	return json(
		{ error: error instanceof Error ? error.message : 'The debug frame could not be saved.' },
		{ status: 400 }
	);
}

function textField(form: FormData, name: string): string {
	const value = form.get(name);
	return typeof value === 'string' ? value : '';
}

export async function POST({ request }: { request: Request }): Promise<Response> {
	if (!dev) return new Response('Not found', { status: 404 });

	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		return json({ error: 'The debug frame body was not valid form data.' }, { status: 400 });
	}

	const sessionId = textField(form, 'sessionId');
	const index = Number(textField(form, 'index'));
	const timestamp = textField(form, 'timestamp') || new Date().toISOString();
	const image = form.get('image');

	if (!sessionId) return json({ error: 'The debug session id is missing.' }, { status: 400 });
	if (!Number.isInteger(index) || index < 0) {
		return json({ error: 'The debug frame index is invalid.' }, { status: 400 });
	}
	if (!(image instanceof Blob) || image.size === 0) {
		return json({ error: 'The debug frame image is missing.' }, { status: 400 });
	}
	if (image.size > MAX_FRAME_BYTES) {
		return json({ error: 'The debug frame image is too large.' }, { status: 413 });
	}

	try {
		const file = await saveDebugFrame(ROOT, {
			sessionId,
			index,
			timestamp,
			image: new Uint8Array(await image.arrayBuffer())
		});
		return json({ ok: true, file });
	} catch (error) {
		return errorResponse(error);
	}
}
