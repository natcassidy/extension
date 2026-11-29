// The fallback search box. Searches go through chrome.search, which uses the
// user's default search engine; things that look like URLs are opened directly.

export function looksLikeUrl(input: string): string | null {
  const text = input.trim();
  if (!text || /\s/.test(text)) return null;
  if (/^https?:\/\//i.test(text)) return text;
  if (/^(localhost|(\d{1,3}\.){3}\d{1,3})(:\d+)?(\/.*)?$/i.test(text)) return `http://${text}`;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(text)) return `https://${text}`;
  return null;
}

export function searchOrGo(input: string): void {
  const text = input.trim();
  if (!text) return;
  const url = looksLikeUrl(text);
  if (url) {
    location.href = url;
    return;
  }
  if (typeof chrome !== 'undefined' && chrome.search?.query) {
    void chrome.search.query({ text, disposition: 'CURRENT_TAB' });
  }
}
