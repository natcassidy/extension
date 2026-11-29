// Host permissions for toll sites. Reddit's is in the manifest; any other
// site is asked for when the user adds it (and given back when removed).

/** Sites with a host permission in the manifest; others are asked for when added. */
export const BUILT_IN_SITES = ['reddit.com'];
export const originsFor = (site: string) => [`*://*.${site}/*`];

export async function askForSite(site: string): Promise<boolean> {
  if (BUILT_IN_SITES.includes(site) || typeof chrome === 'undefined' || !chrome.permissions) return true;
  try {
    return await chrome.permissions.request({ origins: originsFor(site) });
  } catch {
    return false;
  }
}

export function releaseSite(site: string): void {
  if (!BUILT_IN_SITES.includes(site) && typeof chrome !== 'undefined') void chrome.permissions?.remove({ origins: originsFor(site) });
}
