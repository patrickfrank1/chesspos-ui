import { isToolUIPart, type UIMessage } from 'ai';

/**
 * Only continue the tool loop when the assistant's last meaningful part is a
 * tool call waiting for its result. Once the assistant writes text after a
 * tool call, the answer is complete and sending another request would append
 * the same answer again.
 */
export function lastAssistantMessageNeedsToolResult(messages: readonly UIMessage[]): boolean {
	const message = messages.at(-1);
	if (!message || message.role !== 'assistant') return false;

	const lastStepStart = message.parts.findLastIndex((part) => part.type === 'step-start');
	const lastStepParts = message.parts.slice(lastStepStart + 1);

	let lastPart: UIMessage['parts'][number] | undefined;
	for (let index = lastStepParts.length - 1; index >= 0; index -= 1) {
		const part = lastStepParts[index];
		if (part.type === 'step-start') continue;
		lastPart = part;
		break;
	}

	if (!lastPart || !isToolUIPart(lastPart) || lastPart.providerExecuted) return false;
	return lastPart.state === 'output-available' || lastPart.state === 'output-error';
}
