export interface BoardMove {
	from: string;
	to: string;
	promotion?: string;
}

export interface LegalMove {
	to: string;
	promotion?: string;
}
