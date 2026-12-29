import { readonly, ref } from 'vue';

/**
 * Whether the visitor asked this site for less movement.
 *
 * The site moves by default, even where the system reports reduced motion:
 * performance-tuned copies of Windows switch its animations off without the
 * person asking for it. The button in the footer reduces them, and the choice
 * is remembered. `html[data-motion='reduced']` is what the styles read.
 */
const STORAGE_KEY = 'mint.site.motion';

function stored(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'reduced';
  } catch {
    return false;
  }
}

const reduced = ref(typeof window !== 'undefined' && stored());

function apply(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.motion = reduced.value ? 'reduced' : 'full';
}
apply();

export const reducedMotion = readonly(reduced);

export function setReducedMotion(value: boolean): void {
  reduced.value = value;
  apply();
  try {
    if (value) window.localStorage.setItem(STORAGE_KEY, 'reduced');
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the choice lasts until the page closes.
  }
}
