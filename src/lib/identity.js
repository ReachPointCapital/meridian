// Meridian's accounts live in tranche_ (Reach Point Capital's credit terminal): one Reach Point account for both tools.
// Sign-in is Google, at tranche_'s address; the browser keeps one HttpOnly cookie for .reachpointcapital.com, and Meridian
// only ever asks tranche_ "who is this?" and reads and writes its own per-person data there (watchlist, notes).
// Nothing here ever sees the cookie, a password or a token. See tranche's docs/SHARED_ACCOUNTS_PLAN.md.

export const ACCOUNTS_URL = (process.env.REACT_APP_ACCOUNTS_URL || 'https://reachpointcapital.com/tranche').replace(/\/+$/, '')

export const UNAVAILABLE_MESSAGE = 'Sign-in is temporarily unavailable. Please try again in a few minutes.'

const NOTE_TICKER = /^[A-Za-z0-9.\-^=]{1,15}$/

// The address Google's sign-in should send the person back to: this page, without its query or hash (a sign-in
// failure adds ?signin=failed&reason=... to it, which readSignInFailure() picks up).
export function returnAddress(loc = window.location) {
  return `${loc.origin}${loc.pathname}`
}

export function signInUrl(returnTo = returnAddress()) {
  return `${ACCOUNTS_URL}/api/auth/google/start?return=${encodeURIComponent(returnTo)}`
}

const SIGN_IN_FAILURES = {
  cancelled: 'Sign-in was cancelled.',
  state: 'That sign-in link expired. Please try again.',
  exchange: UNAVAILABLE_MESSAGE,
  token: UNAVAILABLE_MESSAGE,
  unavailable: UNAVAILABLE_MESSAGE,
}

// After a failed sign-in the person lands back here with ?signin=failed&reason=... : a plain sentence, or null.
export function readSignInFailure(search = window.location.search) {
  const q = new URLSearchParams(search)
  if (q.get('signin') !== 'failed') return null
  return SIGN_IN_FAILURES[q.get('reason')] || UNAVAILABLE_MESSAGE
}

export function clearSignInFailure() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('signin')) return
  url.searchParams.delete('signin')
  url.searchParams.delete('reason')
  window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
}

async function call(path, { method = 'GET', csrf, body, fetchImpl } = {}) {
  const doFetch = fetchImpl || fetch
  const res = await doFetch(`${ACCOUNTS_URL}${path}`, {
    method,
    credentials: 'include',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(csrf ? { 'X-Tranche-CSRF': csrf } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  return res
}

// Who is signed in: { id, name, email, csrf }, or null when nobody is. A network failure throws (so the page can say
// "temporarily unavailable" instead of quietly acting signed out).
export async function getMe(fetchImpl) {
  const res = await call('/api/me', { fetchImpl })
  if (res.status === 401 || res.status === 404) return null
  if (!res.ok) throw new Error(`accounts answered ${res.status}`)
  const me = await res.json()
  return me && typeof me.id === 'string' ? { id: me.id, name: me.name || '', email: me.email || '', csrf: me.csrf || '' } : null
}

export async function signOutRequest(csrf, fetchImpl) {
  const res = await call('/api/auth/logout', { method: 'POST', csrf, body: {}, fetchImpl })
  return res.ok
}

export async function deleteAccount(csrf, fetchImpl) {
  const res = await call('/api/me', { method: 'DELETE', csrf, fetchImpl })
  return res.ok
}

export const exportUrl = () => `${ACCOUNTS_URL}/api/me/export`

// The saved watchlist: an array of tickers, or null when none has been saved yet.
export async function getWatchlist(fetchImpl) {
  const res = await call('/api/me/apps/meridian/watchlist', { fetchImpl })
  if (!res.ok) throw new Error(`watchlist answered ${res.status}`)
  const { data } = await res.json()
  return Array.isArray(data) ? data : null
}

export async function putWatchlist(tickers, csrf, fetchImpl) {
  const res = await call('/api/me/apps/meridian/watchlist', { method: 'PUT', csrf, body: { tickers }, fetchImpl })
  if (!res.ok) throw new Error(`watchlist save answered ${res.status}`)
}

export async function getNote(ticker, fetchImpl) {
  if (!NOTE_TICKER.test(ticker)) return ''
  const res = await call(`/api/me/apps/meridian/notes/${encodeURIComponent(ticker)}`, { fetchImpl })
  if (!res.ok) throw new Error(`note answered ${res.status}`)
  const { data } = await res.json()
  return data?.content || ''
}

export async function putNote(ticker, content, csrf, fetchImpl) {
  if (!NOTE_TICKER.test(ticker)) throw new Error('not a ticker')
  const res = await call(`/api/me/apps/meridian/notes/${encodeURIComponent(ticker)}`, { method: 'PUT', csrf, body: { content }, fetchImpl })
  if (!res.ok) throw new Error(`note save answered ${res.status}`)
}
