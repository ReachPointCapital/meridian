import { ACCOUNTS_URL, getMe, getNote, getWatchlist, putNote, putWatchlist, readSignInFailure, signInUrl, signOutRequest, UNAVAILABLE_MESSAGE } from './identity'

// A fake fetch that records the call and answers with what the test says.
function fake(status, body) {
  const calls = []
  const impl = async (url, init) => {
    calls.push({ url, init })
    return { ok: status >= 200 && status < 300, status, json: async () => body }
  }
  return { impl, calls }
}

describe('identity (accounts live in tranche_)', () => {
  test('the sign-in address is tranche_ with a return address for this page', () => {
    const url = signInUrl('https://meridian.reachpointcapital.com/watchlist')
    expect(url).toBe(`${ACCOUNTS_URL}/api/auth/google/start?return=${encodeURIComponent('https://meridian.reachpointcapital.com/watchlist')}`)
  })

  test('getMe sends the cookie, and returns the person or null when signed out', async () => {
    const ok = fake(200, { id: 'u1', name: 'Pat', email: 'pat@example.com', csrf: 'tok' })
    expect(await getMe(ok.impl)).toEqual({ id: 'u1', name: 'Pat', email: 'pat@example.com', csrf: 'tok' })
    expect(ok.calls[0].url).toBe(`${ACCOUNTS_URL}/api/me`)
    expect(ok.calls[0].init.credentials).toBe('include')
    expect(await getMe(fake(401, { error: 'Not signed in.' }).impl)).toBeNull()
    expect(await getMe(fake(404, {}).impl)).toBeNull()
  })

  test('getMe throws when the accounts service is down, so the page never quietly acts signed out', async () => {
    await expect(getMe(fake(503, {}).impl)).rejects.toThrow()
    await expect(getMe(async () => { throw new TypeError('Failed to fetch') })).rejects.toThrow()
  })

  test('changes carry the security token and the right method and path', async () => {
    const f = fake(200, { ok: true })
    await putWatchlist(['AAPL', 'TGT'], 'tok', f.impl)
    expect(f.calls[0].url).toBe(`${ACCOUNTS_URL}/api/me/apps/meridian/watchlist`)
    expect(f.calls[0].init.method).toBe('PUT')
    expect(f.calls[0].init.headers['X-Tranche-CSRF']).toBe('tok')
    expect(JSON.parse(f.calls[0].init.body)).toEqual({ tickers: ['AAPL', 'TGT'] })
    await putNote('BRK-B', 'thesis', 'tok', f.impl)
    expect(f.calls[1].url).toBe(`${ACCOUNTS_URL}/api/me/apps/meridian/notes/BRK-B`)
    expect(JSON.parse(f.calls[1].init.body)).toEqual({ content: 'thesis' })
    await signOutRequest('tok', f.impl)
    expect(f.calls[2].url).toBe(`${ACCOUNTS_URL}/api/auth/logout`)
    expect(f.calls[2].init.method).toBe('POST')
  })

  test('reads a saved watchlist and note, and null / empty when nothing is saved', async () => {
    expect(await getWatchlist(fake(200, { data: ['AAPL'] }).impl)).toEqual(['AAPL'])
    expect(await getWatchlist(fake(200, { data: null }).impl)).toBeNull()
    expect(await getNote('AAPL', fake(200, { data: { ticker: 'AAPL', content: 'hi' } }).impl)).toBe('hi')
    expect(await getNote('AAPL', fake(200, { data: null }).impl)).toBe('')
    await expect(getNote('AAPL', fake(500, {}).impl)).rejects.toThrow()
  })

  test('a ticker that is not a ticker never reaches the network', async () => {
    const f = fake(200, { data: null })
    expect(await getNote('../../etc', f.impl)).toBe('')
    await expect(putNote('a b', 'x', 't', f.impl)).rejects.toThrow()
    expect(f.calls).toHaveLength(0)
  })

  test('a failed sign-in comes back as a plain sentence', () => {
    expect(readSignInFailure('?signin=failed&reason=cancelled')).toBe('Sign-in was cancelled.')
    expect(readSignInFailure('?signin=failed&reason=whatever')).toBe(UNAVAILABLE_MESSAGE)
    expect(readSignInFailure('?x=1')).toBeNull()
  })
})
