// Page side of the JavaScript runner. The code runs in a sandboxed extension
// page (public/sandbox.js) inside a worker with a time limit; the new tab
// itself never evaluates code.

export interface JsTest {
  args: unknown[];
  expected: unknown;
}

export interface JsTestResult {
  pass: boolean;
  actual?: unknown;
  error?: string;
  ms: number;
}

export interface JsRun {
  ok: boolean;
  /** Set when the code didn't compile, had no such function, or timed out. */
  error?: string;
  timeout?: boolean;
  results?: JsTestResult[];
}

let frame: HTMLIFrameElement | null = null;
let loaded: Promise<HTMLIFrameElement> | null = null;
let nextId = 1;

function sandbox(): Promise<HTMLIFrameElement> {
  if (loaded) return loaded;
  loaded = new Promise((resolve, reject) => {
    const f = document.createElement('iframe');
    f.src = 'sandbox.html';
    f.title = 'Code runner';
    f.hidden = true;
    f.setAttribute('aria-hidden', 'true');
    f.addEventListener('load', () => resolve(f), { once: true });
    f.addEventListener('error', () => reject(new Error('The code runner could not load.')), { once: true });
    document.body.appendChild(f);
    frame = f;
  });
  return loaded;
}

/** Start loading the sandbox in the background (when a live JS card is offered). */
export function warmJs(): void {
  void sandbox().catch(() => {});
}

export async function runJs(code: string, name: string, tests: readonly JsTest[]): Promise<JsRun> {
  const f = await sandbox();
  const id = nextId++;
  return new Promise<JsRun>((resolve) => {
    // The sandbox enforces its own limit; this one only covers a lost reply.
    const timer = window.setTimeout(() => {
      window.removeEventListener('message', onMessage);
      resolve({ ok: false, timeout: true, error: 'No reply from the code runner.' });
    }, 5000);
    function onMessage(e: MessageEvent) {
      if (e.source !== frame?.contentWindow || e.data?.id !== id) return;
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
      const { id: _id, ...run } = e.data as JsRun & { id: number };
      resolve(run);
    }
    window.addEventListener('message', onMessage);
    f.contentWindow!.postMessage({ id, code, name, tests }, '*');
  });
}
