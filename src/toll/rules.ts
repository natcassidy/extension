// The toll's declarativeNetRequest rules. Kept free of content imports so the
// background worker stays tiny. Pure builders plus thin chrome.* wrappers.
//
// Dynamic rules (persist): one redirect per listed site, main frame only,
// to toll.html#<original url>. Session rules (cleared on browser restart):
// a higher-priority "allow" per site while a pass is running.

export const REDIRECT_BASE = 1;
export const PASS_BASE = 1000;
export const PASS_ALARM = 'toll-pass-end';
export const PASS_KEY = 'tollPass';

type Rule = chrome.declarativeNetRequest.Rule;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Matches the site and its subdomains, http or https, any path. */
export function siteRegex(site: string): string {
  return `^https?://([a-z0-9-]+\\.)*${escape(site)}(:[0-9]+)?(/.*)?$`;
}

export function redirectRules(sites: readonly string[], tollUrl: string): Rule[] {
  return sites.map((site, i) => ({
    id: REDIRECT_BASE + i,
    priority: 1,
    action: { type: 'redirect' as chrome.declarativeNetRequest.RuleActionType, redirect: { regexSubstitution: `${tollUrl}#\\0` } },
    condition: { regexFilter: siteRegex(site), resourceTypes: ['main_frame' as chrome.declarativeNetRequest.ResourceType] },
  }));
}

export function passRules(sites: readonly string[]): Rule[] {
  return sites.map((site, i) => ({
    id: PASS_BASE + i,
    priority: 2,
    action: { type: 'allow' as chrome.declarativeNetRequest.RuleActionType },
    condition: { requestDomains: [site], resourceTypes: ['main_frame' as chrome.declarativeNetRequest.ResourceType] },
  }));
}

/** The listed site a URL belongs to, or null. */
export function siteOf(url: string, sites: readonly string[]): string | null {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return sites.find((s) => host === s || host.endsWith(`.${s}`)) ?? null;
  } catch {
    return null;
  }
}

const dnr = () => (typeof chrome !== 'undefined' ? chrome.declarativeNetRequest : undefined);

/** Installs (or removes) the redirect rules to match the settings. */
export async function syncRedirects(enabled: boolean, sites: readonly string[]): Promise<void> {
  const api = dnr();
  if (!api) return;
  const existing = await api.getDynamicRules();
  await api.updateDynamicRules({
    removeRuleIds: existing.map((r) => r.id),
    addRules: enabled ? redirectRules(sites, chrome.runtime.getURL('toll.html')) : [],
  });
}

/** Opens the listed sites for `minutes`. The worker's alarm closes them again. */
export async function grantPass(sites: readonly string[], minutes: number): Promise<void> {
  const api = dnr();
  if (!api) return;
  const existing = await api.getSessionRules();
  await api.updateSessionRules({ removeRuleIds: existing.map((r) => r.id), addRules: passRules(sites) });
  const until = Date.now() + minutes * 60_000;
  await chrome.storage.local.set({ [PASS_KEY]: { until } });
  await chrome.alarms?.create(PASS_ALARM, { when: until });
}

/** Ends any pass: the next visit to a listed site shows the toll again. */
export async function endPass(): Promise<void> {
  const api = dnr();
  if (!api) return;
  const existing = await api.getSessionRules();
  await api.updateSessionRules({ removeRuleIds: existing.map((r) => r.id) });
  await chrome.storage.local.remove(PASS_KEY);
}
