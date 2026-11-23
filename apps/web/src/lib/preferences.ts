export const motionStorageKey = 'langplot.reduce-motion';
export function applyMotionPreference(reduce: boolean) {
  document.documentElement.dataset.reducedMotion = String(reduce);
  try {
    localStorage.setItem(motionStorageKey, String(reduce));
  } catch {
    /* Private browsing can disable storage. */
  }
  window.dispatchEvent(new Event('langplot:motion'));
}
export function reducedMotion() {
  return (
    document.documentElement.dataset.reducedMotion === 'true' ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
