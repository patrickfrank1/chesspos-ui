import { getContext, setContext } from 'svelte';
import type { ToggleVariants } from '../toggle/variants.js';

export interface ToggleGroupContext extends ToggleVariants {
	spacing?: number;
	orientation?: 'horizontal' | 'vertical';
}

const KEY = 'toggleGroup';

export function setToggleGroupCtx(props: ToggleGroupContext) {
	setContext(KEY, props);
}

export function getToggleGroupCtx() {
	return getContext<Required<ToggleGroupContext>>(KEY);
}
