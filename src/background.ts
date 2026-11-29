// Background worker: keeps the toll's redirect rules in step with the
// settings and ends a pass when its minutes run out. It never reads pages or
// browsing history; it only reacts to the domains the user listed.
import { PASS_ALARM, PASS_KEY, endPass, syncRedirects } from './toll/rules.ts';

interface StoredToll {
  enabled?: boolean;
  sites?: string[];
}

async function sync(): Promise<void> {
  const got = await chrome.storage.local.get(['settings', PASS_KEY]);
  const toll = ((got.settings as { toll?: StoredToll } | undefined)?.toll ?? {}) as StoredToll;
  const sites = Array.isArray(toll.sites) ? toll.sites.filter((s) => typeof s === 'string') : [];
  await syncRedirects(toll.enabled === true, sites);
  const pass = got[PASS_KEY] as { until?: number } | undefined;
  if (!pass?.until || pass.until <= Date.now()) await endPass();
  else await chrome.alarms.create(PASS_ALARM, { when: pass.until });
}

chrome.runtime.onInstalled.addListener(() => void sync());
chrome.runtime.onStartup.addListener(() => void sync());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && 'settings' in changes) void sync();
});
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === PASS_ALARM) void endPass();
});
