export const MAX_TOOL_CALLS_PER_TURN = 10;
const WARNING_THRESHOLD = MAX_TOOL_CALLS_PER_TURN - 2;

/**
 * Warn the model while it still has room to act on the warning. The hard limit
 * is enforced separately; this only adds a note to the tool result.
 */
export function toolBudgetWarning(callsUsed: number): string | null {
	if (callsUsed < WARNING_THRESHOLD || callsUsed > MAX_TOOL_CALLS_PER_TURN) return null;
	const remaining = MAX_TOOL_CALLS_PER_TURN - callsUsed;
	return `Tool budget: ${remaining} tool call${remaining === 1 ? '' : 's'} left this turn. Prefer to answer now with the evidence you already have; call another tool only if it is essential.`;
}

export function applyToolBudgetWarning(output: unknown, callsUsed: number): unknown {
	const warning = toolBudgetWarning(callsUsed);
	if (!warning) return output;
	if (typeof output === 'string') return `${output}\n\n[${warning}]`;
	if (typeof output === 'object' && output !== null) return { ...output, warning };
	return output;
}
