<script lang="ts">
	import InfoIcon from '@lucide/svelte/icons/info';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { findLlmProvider, isLlmProviderId, LLM_PROVIDERS } from '#lib/llm/providers.js';
	import { DEFAULT_LLM_SETTINGS, type LlmSettings } from '#lib/llm/settings.js';

	interface Props {
		settings: LlmSettings;
		apiKey: string;
		onchange: (settings: LlmSettings, apiKey: string) => void;
		ondeletekey: () => void;
		onopenanalysissettings?: () => void;
	}

	let { settings, apiKey, onchange, ondeletekey, onopenanalysissettings }: Props = $props();

	let open = $state(false);
	let draft = $state<LlmSettings>({ ...DEFAULT_LLM_SETTINGS });
	let draftKey = $state('');

	function copySettings(value: LlmSettings): LlmSettings {
		return { ...value };
	}

	$effect(() => {
		if (open) {
			draft = copySettings(settings);
			draftKey = apiKey;
		}
	});

	function update(patch: Partial<LlmSettings>) {
		draft = { ...draft, ...patch };
	}

	function updateProvider(value: string | undefined) {
		if (!isLlmProviderId(value) || value === draft.provider) return;
		const previous = findLlmProvider(draft.provider);
		const next = findLlmProvider(value);
		const keepModel = draft.model.trim().length > 0 && draft.model !== previous.defaultModel;
		draft = {
			...draft,
			provider: value,
			model: keepModel ? draft.model : next.defaultModel,
			baseUrl: ''
		};
	}

	function inputValue(event: Event): string {
		const target = event.currentTarget;
		return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
			? target.value
			: '';
	}

	function apply() {
		onchange(copySettings(draft), draftKey);
		open = false;
	}

	function deleteKey() {
		ondeletekey();
		draftKey = '';
	}

	let providerInfo = $derived(findLlmProvider(draft.provider));
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="outline"
				size="icon-sm"
				data-testid="llm-settings"
				aria-label="LLM settings"
			>
				<SettingsIcon />
			</Button>
		{/snippet}
	</Popover.Trigger>

	<Popover.Content align="end" class="max-h-[85vh] w-[26rem] overflow-y-auto">
		<Popover.Header>
			<Popover.Title>LLM settings</Popover.Title>
			<Popover.Description>
				Chats are ephemeral. The API key is kept in memory for this session only.
			</Popover.Description>
		</Popover.Header>

		<Field.FieldGroup class="gap-3">
			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="llm-provider">Provider</Field.FieldLabel>
				<Select.Root type="single" value={draft.provider} onValueChange={updateProvider}>
					<Select.Trigger id="llm-provider" data-testid="llm-provider" size="sm">
						{providerInfo.label}
					</Select.Trigger>
					<Select.Content>
						{#each LLM_PROVIDERS as provider (provider.id)}
							<Select.Item
								value={provider.id}
								label={provider.label}
								title={provider.description}
								data-testid={`llm-provider-${provider.id}`}
							>
								<span class="flex flex-col gap-0.5">
									<span>{provider.label}</span>
									<span class="text-muted-foreground text-xs">{provider.description}</span>
								</span>
							</Select.Item>
						{/each}
					</Select.Content>
				</Select.Root>
			</Field.Field>

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="llm-model">Model</Field.FieldLabel>
				<Input
					id="llm-model"
					data-testid="llm-model"
					class="h-7 w-52"
					value={draft.model}
					placeholder={providerInfo.defaultModel || 'model name'}
					oninput={(event: Event) => update({ model: inputValue(event) })}
				/>
			</Field.Field>

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="llm-base-url">Base URL</Field.FieldLabel>
				<Input
					id="llm-base-url"
					data-testid="llm-base-url"
					class="h-7 w-52"
					value={draft.baseUrl}
					placeholder={providerInfo.defaultBaseUrl || 'https://example.com/v1'}
					oninput={(event: Event) => update({ baseUrl: inputValue(event) })}
				/>
			</Field.Field>
			<Field.FieldDescription>
				Leave blank to use {providerInfo.defaultBaseUrl || 'the provider default'}.
				{providerInfo.id === 'custom' ? ' A base URL is required for the custom provider.' : ''}
			</Field.FieldDescription>

			<Field.Field orientation="horizontal">
				<Field.FieldLabel for="llm-api-key">API key</Field.FieldLabel>
				<div class="flex items-center gap-1">
					<Input
						id="llm-api-key"
						data-testid="llm-api-key"
						type="password"
						autocomplete="off"
						class="h-7 w-40"
						value={draftKey}
						placeholder="Use server environment key"
						oninput={(event: Event) => {
							draftKey = inputValue(event);
						}}
					/>
					<Button
						type="button"
						variant="outline"
						size="sm"
						data-testid="llm-delete-key"
						disabled={!draftKey && !apiKey}
						onclick={deleteKey}
					>
						Delete
					</Button>
				</div>
			</Field.Field>
			<Field.FieldDescription class="flex items-start gap-1" data-testid="llm-api-key-info">
				<InfoIcon class="mt-0.5 size-3 shrink-0" aria-hidden="true" />
				<span>
					The API key is stored locally in this browser. Use Delete to remove it from localStorage.
				</span>
			</Field.FieldDescription>

			<Field.Separator />

			<Field.Field>
				<Field.FieldLabel>Engine analysis</Field.FieldLabel>
				<Field.FieldDescription>
					The coach uses the engine and search settings configured in the Analysis tab.
				</Field.FieldDescription>
				<Button
					type="button"
					variant="outline"
					size="sm"
					data-testid="llm-open-analysis-settings"
					onclick={() => {
						open = false;
						onopenanalysissettings?.();
					}}
				>
					Open Analysis settings
				</Button>
			</Field.Field>

			<Field.Separator />

			<Field.Field>
				<Field.FieldLabel for="llm-system-prompt">System prompt</Field.FieldLabel>
				<Textarea
					id="llm-system-prompt"
					data-testid="llm-system-prompt"
					class="min-h-32 text-xs"
					value={draft.systemPrompt}
					oninput={(event: Event) => update({ systemPrompt: inputValue(event) })}
				/>
			</Field.Field>
			<Field.FieldDescription>
				The position, engine output and motif features are appended automatically.
			</Field.FieldDescription>
		</Field.FieldGroup>

		<div class="flex justify-end border-t pt-2">
			<Button size="sm" data-testid="llm-apply" onclick={apply}>Apply</Button>
		</div>
	</Popover.Content>
</Popover.Root>
