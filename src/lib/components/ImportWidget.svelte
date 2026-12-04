<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { validateFenPosition } from '#lib/chess/fen.js';
	import { detectImport } from '#lib/chess/import.js';
	import { parsePgn, type PgnGame } from '#lib/chess/pgn.js';

	interface Props {
		onImportFen: (fen: string) => void;
		onImportPgn: (game: PgnGame) => void;
	}

	let { onImportFen, onImportPgn }: Props = $props();

	let text = $state('');
	let error = $state('');

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();

		const value = text.trim();
		if (!value) {
			error = 'Paste a FEN to import a position.';
			return;
		}

		if (detectImport(value) === 'pgn') {
			const parsed = parsePgn(value);
			if (!parsed.ok) {
				error = parsed.error;
				return;
			}

			error = '';
			text = '';
			onImportPgn(parsed.game);
			return;
		}

		const fen = value.split(/\s+/).join(' ');
		const validation = validateFenPosition(fen);

		if (!validation.valid) {
			error = validation.error ?? 'Invalid FEN.';
			return;
		}

		error = '';
		text = '';
		onImportFen(fen);
	}
</script>

<section data-testid="import-widget" class="flex flex-col gap-3 rounded-lg border p-3">
	<form class="flex flex-col gap-3" onsubmit={handleSubmit}>
		<Field.Field data-invalid={Boolean(error)}>
			<Field.Label for="import-text">Import a position</Field.Label>
			<Field.Description>Paste a FEN or PGN to load a position or game.</Field.Description>
			<Textarea
				id="import-text"
				data-testid="import-input"
				bind:value={text}
				rows={3}
				placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
				aria-invalid={Boolean(error)}
				oninput={() => (error = '')}
			/>
			{#if error}
				<Field.Error data-testid="import-error">{error}</Field.Error>
			{/if}
		</Field.Field>

		<div class="flex justify-end">
			<Button type="submit" data-testid="import-button" size="sm" disabled={!text.trim()}>
				Import
			</Button>
		</div>
	</form>
</section>
