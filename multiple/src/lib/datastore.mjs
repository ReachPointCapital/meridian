// The page's one way to ask the Meridian API for data (see test/lib/datastore.test.mjs).
// get(url) always resolves, never throws, with { state, value, asOf, error?, status? } where state is:
//   fresh  a good answer, new enough
//   stale  the feed is failing but an older answer exists (and is not too old to show)
//   empty  the feed answered with nothing, or said the symbol does not exist (404)
//   error  nothing usable: the screen says so in a sentence instead of drawing blanks
// It shares requests that are in flight, cuts off slow ones, retries a failing one once, and keeps the last good
// answer so a flaky feed shows older numbers (labelled) rather than a blank page.

const DAY_MS = 24 * 60 * 60 * 1000;

const isEmptyValue = (v) => v == null
  || (Array.isArray(v) && v.length === 0)
  || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);

export function createDataStore({
  fetchImpl = (...args) => fetch(...args),
  now = Date.now,
  timeoutMs = 8000,
  retries = 1,
  retryDelayMs = 300,
} = {}) {
  const cache = new Map(); // url -> { value, asOf }
  const inflight = new Map(); // url -> Promise

  // One network attempt: { ok: true, value } or { ok: false, status, message, retryable }.
  async function attempt(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
      let body;
      try {
        body = await res.json();
      } catch {
        return { ok: false, status: res.status, message: 'The feed sent something unreadable.', retryable: true };
      }
      if (res.ok) return { ok: true, value: body };
      const message = body && typeof body.error === 'string' ? body.error : `The feed answered ${res.status}.`;
      return { ok: false, status: res.status, message, retryable: res.status >= 500 };
    } catch (e) {
      const slow = controller.signal.aborted;
      return { ok: false, status: 0, message: slow ? 'The feed took too long to answer.' : 'Could not reach the feed.', retryable: true };
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchWithRetry(url) {
    let last;
    for (let i = 0; i <= retries; i += 1) {
      if (i > 0 && retryDelayMs > 0) await new Promise((r) => setTimeout(r, retryDelayMs));
      last = await attempt(url);
      if (last.ok || !last.retryable) return last;
    }
    return last;
  }

  async function load(url, { ttlMs, maxStaleMs, isEmpty }) {
    const saved = cache.get(url);
    if (saved && now() - saved.asOf < ttlMs) {
      return { state: isEmpty(saved.value) ? 'empty' : 'fresh', value: saved.value, asOf: saved.asOf };
    }
    const result = await fetchWithRetry(url);
    if (result.ok) {
      const entry = { value: result.value, asOf: now() };
      cache.set(url, entry);
      return { state: isEmpty(entry.value) ? 'empty' : 'fresh', value: entry.value, asOf: entry.asOf };
    }
    if (result.status === 404) return { state: 'empty', value: null, asOf: null, status: 404, error: result.message };
    if (saved && now() - saved.asOf <= maxStaleMs) {
      return { state: 'stale', value: saved.value, asOf: saved.asOf, error: result.message };
    }
    return { state: 'error', value: null, asOf: null, status: result.status, error: result.message };
  }

  function get(url, { ttlMs = 60_000, maxStaleMs = DAY_MS, isEmpty = isEmptyValue } = {}) {
    if (inflight.has(url)) return inflight.get(url);
    const p = load(url, { ttlMs, maxStaleMs, isEmpty }).finally(() => inflight.delete(url));
    inflight.set(url, p);
    return p;
  }

  const peek = (url) => {
    const saved = cache.get(url);
    return saved ? { value: saved.value, asOf: saved.asOf } : null;
  };

  return { get, peek, clear: () => cache.clear() };
}
