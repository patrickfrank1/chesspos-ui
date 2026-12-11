import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export const DEBUG_SESSION_ROOT = '.debug/sessions';
export const MAX_FRAME_BYTES = 12 * 1024 * 1024;

const SESSION_ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export interface DebugViewport {
	width: number;
	height: number;
}

export interface DebugSessionStart {
	sessionId: string;
	startedAt: string;
	url?: string;
	userAgent?: string;
	viewport?: DebugViewport;
}

export interface DebugSessionManifest extends DebugSessionStart {
	stoppedAt?: string;
	frameCount: number;
}

export interface DebugFrameInput {
	sessionId: string;
	index: number;
	timestamp: string;
	image: Uint8Array;
}

export interface DebugFrameRecord {
	index: number;
	timestamp: string;
	file: string;
}

export function isValidSessionId(sessionId: string): boolean {
	return SESSION_ID.test(sessionId);
}

export function sessionDirectory(root: string, sessionId: string): string {
	if (!isValidSessionId(sessionId)) throw new Error('Invalid debug session id.');
	return resolve(root, sessionId);
}

export async function startDebugSession(
	root: string,
	input: DebugSessionStart
): Promise<DebugSessionManifest> {
	const directory = sessionDirectory(root, input.sessionId);
	await mkdir(directory, { recursive: true });
	const manifest: DebugSessionManifest = { ...input, frameCount: 0 };
	await writeFile(join(directory, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
	return manifest;
}

export async function saveDebugFrame(root: string, input: DebugFrameInput): Promise<string> {
	if (!Number.isInteger(input.index) || input.index < 0) {
		throw new Error('Invalid debug frame index.');
	}
	if (input.image.byteLength === 0 || input.image.byteLength > MAX_FRAME_BYTES) {
		throw new Error('The debug frame is empty or too large.');
	}

	const directory = sessionDirectory(root, input.sessionId);
	await mkdir(directory, { recursive: true });
	const file = `frame-${String(input.index).padStart(4, '0')}.png`;
	await writeFile(join(directory, file), input.image);

	const record: DebugFrameRecord = {
		index: input.index,
		timestamp: input.timestamp,
		file
	};
	await appendFile(join(directory, 'frames.jsonl'), `${JSON.stringify(record)}\n`, 'utf8');
	return file;
}

export async function stopDebugSession(
	root: string,
	input: { sessionId: string; stoppedAt: string; frameCount?: number }
): Promise<DebugSessionManifest> {
	const directory = sessionDirectory(root, input.sessionId);
	const raw = await readFile(join(directory, 'manifest.json'), 'utf8');
	const manifest = JSON.parse(raw) as DebugSessionManifest;
	manifest.stoppedAt = input.stoppedAt;
	if (typeof input.frameCount === 'number') manifest.frameCount = input.frameCount;
	await writeFile(join(directory, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
	return manifest;
}
