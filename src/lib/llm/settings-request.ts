import type { AnalysisSettings } from '../engine/settings.js';

export type RequestedAnalysisSettings = Partial<
	Pick<AnalysisSettings, 'depth' | 'multipv' | 'hash' | 'threads'>
>;

export interface AnalysisSettingsRequest {
	id: string;
	reason: string;
	requested: RequestedAnalysisSettings;
	createdAt: number;
}
