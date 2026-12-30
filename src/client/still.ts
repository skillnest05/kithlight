/** Remembers on this device whether the visitor stopped the moving pictures. */
const KEY = 'still';
const listeners = new Set<() => void>();
const read = (): boolean => {
  try {
    return localStorage.getItem(KEY) === 'yes';
  } catch {
    return document.documentElement.dataset.still === 'yes';
  }
};
const show = (still: boolean) => {
  if (still) document.documentElement.dataset.still = 'yes';
  else delete document.documentElement.dataset.still;
};
export const isStill = read;
export const setStill = (still: boolean): void => {
  try {
    localStorage.setItem(KEY, still ? 'yes' : 'no');
  } catch {
    // Without storage the choice counts for this page only.
  }
  show(still);
  for (const tell of listeners) tell();
};
export const onStill = (tell: () => void) => {
  listeners.add(tell);
  show(read());
  return () => void listeners.delete(tell);
};
