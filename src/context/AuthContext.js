import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getMe, signInUrl, signOutRequest } from '../lib/identity'

const AuthContext = createContext({})

// The signed-in person comes from tranche_ (one Reach Point account for both tools). `user` keeps the shape the rest of
// the app already reads: id, email and user_metadata.full_name.
const toUser = (me) => (me ? { id: me.id, email: me.email, user_metadata: { full_name: me.name } } : null)

export const AuthProvider = ({ children }) => {
  const [me, setMe] = useState(null)
  const [loading, setLoading] = useState(true)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    let live = true
    getMe()
      .then((m) => { if (live) setMe(m) })
      .catch(() => { if (live) setUnavailable(true) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [])

  const signIn = useCallback((returnTo) => { window.location.assign(signInUrl(returnTo)) }, [])

  const signOut = useCallback(async () => {
    const csrf = me?.csrf
    setMe(null)
    try { await signOutRequest(csrf) } catch { /* the cookie is cleared by the answer; if the call failed the next page load shows the truth */ }
  }, [me])

  const value = useMemo(() => ({ user: toUser(me), csrf: me?.csrf || '', loading, unavailable, signIn, signOut }), [me, loading, unavailable, signIn, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
