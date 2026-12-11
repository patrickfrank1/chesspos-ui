export interface CurrentTabDisplayMediaOptions extends DisplayMediaStreamOptions {
	/** Chrome: preselect the tab that called getDisplayMedia. */
	preferCurrentTab?: boolean;
	/** Chrome: include the calling tab in the picker at all. */
	selfBrowserSurface?: 'include' | 'exclude';
	surfaceSwitching?: 'include' | 'exclude';
}

/**
 * Ask the browser to capture this tab rather than another tab/window. The
 * non-standard options are ignored by browsers that do not support them; those
 * browsers still show their normal picker.
 */
export function currentTabDisplayMediaOptions(): CurrentTabDisplayMediaOptions {
	return {
		video: { frameRate: 4 },
		audio: false,
		preferCurrentTab: true,
		selfBrowserSurface: 'include',
		surfaceSwitching: 'include'
	};
}
