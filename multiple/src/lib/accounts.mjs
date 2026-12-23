// multiple's accounts live in tranche_ (Reach Point Capital's credit terminal): one Reach Point account for every tool.
// Sign-in happens on the company site's sign-in page (email and password, or Google); the browser keeps one HttpOnly cookie,
// and this page only ever asks "who is this?" and reads and writes its own per-person data there (the watchlist).
// Nothing here sees the cookie, a password or a token. Ported from the old app's src/lib/identity.js, without its build-time settings.

export const ACCOUNTS_URL = 'https://reachpointcapital.com/tranche';
// Built from ACCOUNTS_URL so a local build against a stand-in service moves the sign-in page with it.
export const ACCESS_URL = ACCOUNTS_URL.replace(/\/tranche$/, '/access/');

export function signInUrl(returnTo) {
  return `${ACCESS_URL}?return=${encodeURIComponent(returnTo)}`;
}

const SIGNIN_FAILURES = {
  cancelled: 'Sign-in was cancelled.',
  state: 'That sign-in link expired. Please try again.',
  link_needed: 'An account with that email address already exists. We have emailed that address a link: sign in with your password, open the link, and Google will be added to the account.',
};

// The account service sends a failed Google sign-in back here as ?signin=failed&reason=...
export const signInFailure = (reason) =>
  (Object.prototype.hasOwnProperty.call(SIGNIN_FAILURES, reason) ? SIGNIN_FAILURES[reason] : 'Sign-in is temporarily unavailable. Please try again in a few minutes.');

export const exportUrl = () => `${ACCOUNTS_URL}/api/me/export`;

function call(path, { method = 'GET', csrf, body, fetchImpl } = {}) {
  const doFetch = fetchImpl || fetch;
  return doFetch(`${ACCOUNTS_URL}${path}`, {
    method,
    credentials: 'include',
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(csrf ? { 'X-Tranche-CSRF': csrf } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

// Who is signed in: { id, name, email, csrf }, or null when nobody is. A service failure throws, so the page can say
// "temporarily unavailable" instead of quietly acting signed out.
export async function getMe(fetchImpl) {
  const res = await call('/api/me', { fetchImpl });
  if (res.status === 401 || res.status === 404) return null;
  if (!res.ok) throw new Error(`accounts answered ${res.status}`);
  const me = await res.json();
  return me && typeof me.id === 'string' ? { id: me.id, name: me.name || '', email: me.email || '', csrf: me.csrf || '' } : null;
}

export async function signOutRequest(csrf, fetchImpl) {
  return (await call('/api/auth/logout', { method: 'POST', csrf, body: {}, fetchImpl })).ok;
}

export async function deleteAccount(csrf, fetchImpl) {
  return (await call('/api/me', { method: 'DELETE', csrf, fetchImpl })).ok;
}

// The saved watchlist: an array of tickers, or null when none has been saved yet. The app name stays "meridian" in the
// account service so people who saved a list before the rename keep it.
export async function getWatchlist(fetchImpl) {
  const res = await call('/api/me/apps/meridian/watchlist', { fetchImpl });
  if (!res.ok) throw new Error(`watchlist answered ${res.status}`);
  const { data } = await res.json();
  return Array.isArray(data) ? data : null;
}

export async function putWatchlist(tickers, csrf, fetchImpl) {
  const res = await call('/api/me/apps/meridian/watchlist', { method: 'PUT', csrf, body: { tickers }, fetchImpl });
  if (!res.ok) throw new Error(`watchlist save answered ${res.status}`);
}

// The first time someone signs in: the saved list wins, but an empty one never wipes the list already in this browser.
export const chooseWatchlist = (local, saved) => (Array.isArray(saved) && saved.length ? saved : local);

const TICKER = /^[A-Z0-9][A-Z0-9.\-=^]{0,14}$/;
const parse = (raw) => { try { return raw == null ? null : JSON.parse(raw); } catch { return null; } };

// What a returning visitor saved in this browser before the rename: the old app kept a ticker list and a list of
// buy/sell transactions. read(key) gives the stored text or null. Nothing is deleted, so the old app still works if we roll back.
export function importLegacy(read) {
  const list = parse(read('meridian-watchlist'));
  const watch = Array.isArray(list)
    ? [...new Set(list.filter((s) => typeof s === 'string').map((s) => s.trim().toUpperCase()).filter((s) => TICKER.test(s)))]
    : null;

  const txns = parse(read('meridian-portfolio'));
  let port = null;
  if (Array.isArray(txns)) {
    const held = new Map(); // ticker -> { q: shares, cost: total cost of the shares still held }
    for (const t of txns) {
      if (!t || typeof t !== 'object') continue;
      const s = String(t.symbol || '').trim().toUpperCase();
      const q = Number(t.shares), p = Number(t.price);
      if (!TICKER.test(s) || !(q > 0) || !Number.isFinite(p) || p < 0) continue;
      const h = held.get(s) || { q: 0, cost: 0 };
      if (t.type === 'sell') {
        if (q > h.q) continue; // more than was held: ignore rather than go negative
        h.cost -= (h.cost / h.q) * q; h.q -= q; // selling keeps the average cost of what is left
      } else { h.q += q; h.cost += q * p; }
      held.set(s, h);
    }
    port = [...held].filter(([, h]) => h.q > 1e-9).map(([s, h]) => ({ s, q: Math.round(h.q * 1e6) / 1e6, c: Math.round((h.cost / h.q) * 1e4) / 1e4 }));
  }
  return { watch: watch && watch.length ? watch : null, port: port && port.length ? port : null, ack: read('meridian-disclaimer-accepted') === 'true' };
}
