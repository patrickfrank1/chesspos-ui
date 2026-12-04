<script lang="ts">
	import type { PieceSymbol } from 'chess.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.js';
	import type { CastlingSelection } from '#lib/chess/setup.js';
	import type { SetupPiece } from '#lib/chess/types.js';

	interface Props {
		turn: 'w' | 'b';
		castling: CastlingSelection;
		error: string;
		onPlace: (piece: SetupPiece, square: string) => void;
		onTurnChange: (turn: 'w' | 'b') => void;
		onCastlingChange: (castling: CastlingSelection) => void;
		onClear: () => void;
		onStartPosition: () => void;
		onStart: () => void;
	}

	let {
		turn,
		castling,
		error,
		onPlace,
		onTurnChange,
		onCastlingChange,
		onClear,
		onStartPosition,
		onStart
	}: Props = $props();

	const PIECES: Array<{ type: PieceSymbol; name: string; white: string; black: string }> = [
		{ type: 'k', name: 'king', white: '♔', black: '♚' },
		{ type: 'q', name: 'queen', white: '♕', black: '♛' },
		{ type: 'r', name: 'rook', white: '♖', black: '♜' },
		{ type: 'b', name: 'bishop', white: '♗', black: '♝' },
		{ type: 'n', name: 'knight', white: '♘', black: '♞' },
		{ type: 'p', name: 'pawn', white: '♙', black: '♟' }
	];

	const COLORS: Array<'w' | 'b'> = ['w', 'b'];

	const CASTLING: Array<{ key: keyof CastlingSelection; label: string }> = [
		{ key: 'K', label: 'White kingside' },
		{ key: 'Q', label: 'White queenside' },
		{ key: 'k', label: 'Black kingside' },
		{ key: 'q', label: 'Black queenside' }
	];

	let drag = $state<{ piece: SetupPiece; x: number; y: number } | null>(null);

	function glyphFor(piece: SetupPiece): string {
		const entry = PIECES.find((item) => item.type === piece.type);
		return (piece.color === 'w' ? entry?.white : entry?.black) ?? '';
	}

	function startDrag(event: PointerEvent, piece: SetupPiece) {
		event.preventDefault();
		drag = { piece, x: event.clientX, y: event.clientY };
	}

	function handlePointerMove(event: PointerEvent) {
		if (!drag) return;
		drag = { ...drag, x: event.clientX, y: event.clientY };
	}

	function handlePointerUp(event: PointerEvent) {
		const current = drag;
		if (!current) return;
		drag = null;

		const element = document.elementFromPoint(event.clientX, event.clientY);
		const square = element?.closest('[data-square]')?.getAttribute('data-square');
		if (square) onPlace(current.piece, square);
	}

	function handlePointerCancel() {
		drag = null;
	}

	function handleTurnChange(value: string) {
		if (value === 'w' || value === 'b') onTurnChange(value);
	}
</script>

<section data-testid="setup-palette" class="flex flex-col gap-3 rounded-lg border p-3">
	<div class="flex flex-col gap-1">
		<h2 class="text-sm font-medium">Set up position</h2>
		<p class="text-muted-foreground text-sm">
			Drag a piece onto the board, or drag a piece off the board to remove it.
		</p>
	</div>

	<div class="flex flex-col gap-2">
		{#each COLORS as color (color)}
			<div class="flex flex-col gap-1">
				<span class="text-muted-foreground text-xs">
					{color === 'w' ? 'White' : 'Black'}
				</span>
				<div class="flex flex-wrap gap-1">
					{#each PIECES as piece (piece.type)}
						<Button
							variant="outline"
							size="icon"
							class="touch-none text-lg"
							aria-label={`${color === 'w' ? 'White' : 'Black'} ${piece.name}`}
							data-testid={`palette-${color}${piece.type}`}
							onpointerdown={(event: PointerEvent) => startDrag(event, { type: piece.type, color })}
						>
							{color === 'w' ? piece.white : piece.black}
						</Button>
					{/each}
				</div>
			</div>
		{/each}
	</div>

	<Field.Set>
		<Field.Legend>Side to move</Field.Legend>
		<ToggleGroup.Root
			type="single"
			variant="outline"
			size="sm"
			value={turn}
			onValueChange={handleTurnChange}
		>
			<ToggleGroup.Item value="w" data-testid="setup-turn-white">White</ToggleGroup.Item>
			<ToggleGroup.Item value="b" data-testid="setup-turn-black">Black</ToggleGroup.Item>
		</ToggleGroup.Root>
	</Field.Set>

	<Field.Set>
		<Field.Legend>Castling rights</Field.Legend>
		<div class="grid grid-cols-2 gap-2">
			{#each CASTLING as right (right.key)}
				<Field.Field orientation="horizontal">
					<Checkbox
						id={`castling-${right.key}`}
						data-testid={`setup-castling-${right.key}`}
						checked={castling[right.key]}
						onCheckedChange={(checked: boolean) =>
							onCastlingChange({ ...castling, [right.key]: checked })}
					/>
					<Field.Label for={`castling-${right.key}`} class="font-normal">
						{right.label}
					</Field.Label>
				</Field.Field>
			{/each}
		</div>
	</Field.Set>

	<div class="flex flex-wrap gap-2">
		<Button variant="outline" size="sm" data-testid="setup-clear" onclick={onClear}>
			Clear board
		</Button>
		<Button
			variant="outline"
			size="sm"
			data-testid="setup-start-position"
			onclick={onStartPosition}
		>
			Starting position
		</Button>
		<Button size="sm" data-testid="setup-start" onclick={onStart}>Start playing</Button>
	</div>

	{#if error}
		<p data-testid="setup-error" class="text-destructive text-sm">{error}</p>
	{/if}

	{#if drag}
		<div
			class="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 text-3xl"
			style:left={`${drag.x}px`}
			style:top={`${drag.y}px`}
			data-testid="palette-ghost"
			aria-hidden="true"
		>
			{glyphFor(drag.piece)}
		</div>
	{/if}
</section>

<svelte:window
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onpointercancel={handlePointerCancel}
/>
