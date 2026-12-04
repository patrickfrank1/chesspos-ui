declare module 'cm-chessboard/src/Chessboard.js' {
	export const COLOR: {
		white: 'w';
		black: 'b';
	};

	export const INPUT_EVENT_TYPE: {
		moveInputStarted: 'moveInputStarted';
		movingOverSquare: 'movingOverSquare';
		validateMoveInput: 'validateMoveInput';
		moveInputCanceled: 'moveInputCanceled';
		moveInputFinished: 'moveInputFinished';
	};

	export interface MarkerType {
		class: string;
		slice: string;
		position?: string;
	}

	export interface ChessboardStyle {
		cssClass?: string;
		showCoordinates?: boolean;
		animationDuration?: number;
		pieces?: {
			file?: string;
			tileSize?: number;
		};
	}

	export interface MoveInputEvent {
		type: string;
		chessboard: Chessboard;
		square?: string;
		squareFrom?: string;
		squareTo?: string | null;
		piece?: string | null;
		legalMove?: boolean;
		reason?: string;
		moveInputCallbackResult?: unknown;
	}

	export type MoveInputHandler = (event: MoveInputEvent) => boolean | void;

	export interface PromotionResult {
		type: string;
		piece?: string;
		square?: string;
	}

	export interface ChessboardOptions {
		position?: string;
		orientation?: string;
		responsive?: boolean;
		assetsUrl?: string;
		assetsCache?: boolean;
		style?: ChessboardStyle;
		extensions?: Array<{
			class: new (chessboard: Chessboard, props?: Record<string, unknown>) => unknown;
			props?: Record<string, unknown>;
		}>;
	}

	export class Chessboard {
		constructor(element: HTMLElement, options?: ChessboardOptions);
		setPosition(fen: string, animated?: boolean): Promise<void>;
		setOrientation(orientation: string, animated?: boolean): Promise<void>;
		enableMoveInput(handler: MoveInputHandler, color?: string): void;
		disableMoveInput(): void;
		isMoveInputEnabled(): boolean;
		addMarker?(type: MarkerType, square: string): void;
		removeMarkers?(type?: MarkerType, square?: string): void;
		addLegalMovesMarkers?(moves: Array<{ to: string; promotion?: string }>): void;
		removeLegalMovesMarkers?(): void;
		showPromotionDialog?(
			square: string,
			color: string,
			callback: (result: PromotionResult) => void
		): void;
		cancelMoveInput(): void;
		state: {
			moveInputProcess?: Promise<unknown>;
		};
		destroy(): void;
	}
}

declare module 'cm-chessboard/src/extensions/markers/Markers.js' {
	import type { Chessboard, MarkerType } from 'cm-chessboard/src/Chessboard.js';

	export const MARKER_TYPE: {
		frame: MarkerType;
		framePrimary: MarkerType;
		frameDanger: MarkerType;
		circle: MarkerType;
		circlePrimary: MarkerType;
		circleDanger: MarkerType;
		circleDangerFilled: MarkerType;
		square: MarkerType;
		dot: MarkerType;
		bevel: MarkerType;
	};

	export class Markers {
		constructor(chessboard: Chessboard, props?: Record<string, unknown>);
	}
}

declare module 'cm-chessboard/src/extensions/promotion-dialog/PromotionDialog.js' {
	export const PROMOTION_DIALOG_RESULT_TYPE: {
		pieceSelected: 'pieceSelected';
		canceled: 'canceled';
	};

	export class PromotionDialog {
		constructor(chessboard: unknown, props?: Record<string, unknown>);
	}
}
