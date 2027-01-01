/**
 * Sends a Google Analytics 4 event once Analytics has loaded. `components/Consent.tsx` loads it only where consent
 * allows, so before that (and on the server) this does nothing. Parameters never carry coordinates, place names or
 * anything the visitor typed.
 */
export function track(name: string, params: Record<string, string | number>): void {
  if (typeof window === 'undefined') return;
  const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag === 'function') gtag('event', name, params);
}
