import { Chat } from '@ai-sdk/svelte';
import { ResilientChatTransport } from './transport.js';

/**
 * Owns the chat instance for the Explanations tab. Keeping it outside the tab
 * content lets a conversation survive tab switches while remaining entirely
 * in memory; a reload loses it.
 */
export class ExplanationChat {
	readonly chat: Chat;
	fallbackMode = $state(false);

	constructor() {
		const transport = new ResilientChatTransport({
			onFallback: () => {
				this.fallbackMode = true;
			}
		});
		this.chat = new Chat({ transport });
	}

	reset(): void {
		this.chat.messages = [];
		this.chat.clearError();
		this.fallbackMode = false;
	}
}
