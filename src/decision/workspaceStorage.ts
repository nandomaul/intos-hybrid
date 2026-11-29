const params = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
const language = params.get('lang');

// The lifetime is chosen at page entry. Labs only keeps data in this page's
// memory, so restoring a closed tab or reloading cannot restore demo data.
export const isDemoSession = params.get('demo') === '1';
export const demoLanguage = language === 'id' || language === 'en' ? language : undefined;

const fallback = new Map<string, string>();
const tabMemory: Storage = {
  get length() { return fallback.size; },
  clear() { fallback.clear(); },
  getItem(key) { return fallback.get(key) ?? null; },
  key(index) { return [...fallback.keys()][index] ?? null; },
  removeItem(key) { fallback.delete(key); },
  setItem(key, value) { fallback.set(key, value); },
};

export function workspaceStorage(): Storage {
  if (isDemoSession) return tabMemory;
  try {
    return window.localStorage;
  } catch {
    // Browsers can forbid storage access (for example, in a partitioned frame).
    return tabMemory;
  }
}
