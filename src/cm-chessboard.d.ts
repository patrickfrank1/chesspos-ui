declare module 'cm-chessboard/src/Chessboard.js' {
	export const COLOR: {
		white: string;
		black: string;
	};

	export interface ChessboardStyle {
		cssClass?: string;
		showCoordinates?: boolean;
		animationDuration?: number;
		pieces?: {
			file?: string;
			tileSize?: number;
		};
	}

	export interface ChessboardOptions {
		position?: string;
		orientation?: string;
		responsive?: boolean;
		assetsUrl?: string;
		assetsCache?: boolean;
		style?: ChessboardStyle;
	}

	export class Chessboard {
		constructor(element: HTMLElement, options?: ChessboardOptions);
		setPosition(fen: string, animated?: boolean): Promise<void>;
		setOrientation(orientation: string, animated?: boolean): Promise<void>;
		destroy(): void;
	}
}
