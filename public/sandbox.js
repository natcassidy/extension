// Pip's JavaScript runner. This page is listed under "sandbox" in the
// manifest: it has a unique origin, no extension APIs and a CSP with no
// network access. The new tab sends it code and test cases by postMessage;
// each run gets a fresh Worker (from a blob: URL) that is terminated after
// the time limit, so an endless loop can't freeze anything.
/* eslint-disable no-new-func -- running the user's code is this page's job; it is sandboxed */
'use strict';

/** Runs inside the worker. Self-contained: it is turned into source text. */
function workerMain(self) {
  function deepEqual(a, b) {
    if (typeof a === 'number' && typeof b === 'number') {
      if (Number.isNaN(a) && Number.isNaN(b)) return true;
      return a === b || Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
    }
    if (a === b) return true;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      const ka = Object.keys(a).sort();
      const kb = Object.keys(b).sort();
      return deepEqual(ka, kb) && ka.every((k) => deepEqual(a[k], b[k]));
    }
    return false;
  }

  /** Makes any value safe to post back and show: BigInt becomes a number when exact. */
  function plain(v, depth) {
    if (depth > 5) return '…';
    if (typeof v === 'bigint') return Number.isSafeInteger(Number(v)) ? Number(v) : v.toString() + 'n';
    if (typeof v === 'undefined') return { $undefined: true };
    if (typeof v === 'function') return '[function]';
    if (Array.isArray(v)) return v.slice(0, 50).map((x) => plain(x, depth + 1));
    if (v && typeof v === 'object') {
      if (v instanceof Set) return plain([...v], depth);
      if (v instanceof Map) return plain(Object.fromEntries(v), depth);
      const out = {};
      for (const k of Object.keys(v).slice(0, 50)) out[k] = plain(v[k], depth + 1);
      return out;
    }
    return v;
  }

  self.onmessage = function (e) {
    const { code, name, tests } = e.data;
    let fn;
    try {
      fn = new Function(code + '\n;return typeof ' + name + " === 'function' ? " + name + ' : undefined;')();
    } catch (err) {
      self.postMessage({ ok: false, error: String(err && err.message ? err.name + ': ' + err.message : err) });
      return;
    }
    if (typeof fn !== 'function') {
      self.postMessage({ ok: false, error: 'No function called ' + name + ' was found. Keep the first line as it is.' });
      return;
    }
    const results = tests.map(function (t) {
      const t0 = Date.now();
      try {
        const args = JSON.parse(JSON.stringify(t.args));
        const actual = plain(fn.apply(null, args), 0);
        return { pass: deepEqual(actual, t.expected), actual: actual, ms: Date.now() - t0 };
      } catch (err) {
        return { pass: false, error: String(err && err.message ? err.name + ': ' + err.message : err), ms: Date.now() - t0 };
      }
    });
    self.postMessage({ ok: true, results: results });
  };
}

const TIME_LIMIT_MS = 2000;
const workerUrl =
  typeof Blob === 'undefined'
    ? null
    : URL.createObjectURL(new Blob(['(' + workerMain.toString() + ')(self);'], { type: 'text/javascript' }));

if (typeof window !== 'undefined' && window.parent !== window) {
  window.addEventListener('message', function (e) {
    if (e.source !== window.parent) return;
    const msg = e.data || {};
    const reply = (data) => window.parent.postMessage(Object.assign({ id: msg.id }, data), '*');
    let worker;
    try {
      worker = new Worker(workerUrl);
    } catch (err) {
      reply({ ok: false, error: 'The code runner could not start: ' + err });
      return;
    }
    const timer = setTimeout(function () {
      worker.terminate();
      reply({ ok: false, timeout: true, error: 'Stopped after ' + TIME_LIMIT_MS / 1000 + ' seconds. Is there a loop that never ends?' });
    }, TIME_LIMIT_MS);
    worker.onmessage = function (m) {
      clearTimeout(timer);
      worker.terminate();
      reply(m.data);
    };
    worker.onerror = function (err) {
      clearTimeout(timer);
      worker.terminate();
      reply({ ok: false, error: err.message || 'The code crashed.' });
    };
    worker.postMessage({ code: String(msg.code), name: String(msg.name), tests: msg.tests });
  });
}
