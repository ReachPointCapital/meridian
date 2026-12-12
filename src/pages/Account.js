import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import { deleteAccount, exportUrl } from '../lib/identity'

const CARD_STYLE = {
  background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 'var(--radius-lg)', padding: '24px', marginTop: '16px',
}
const SECTION_TITLE = {
  fontSize: '10px', textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)',
  fontWeight: 700, letterSpacing: '0.15em', marginBottom: '16px',
}
const BTN = {
  background: 'none', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)',
  padding: '8px 16px', color: 'var(--text-secondary)', fontSize: '12px', cursor: 'pointer',
}

// The account is a Reach Point account (shared with tranche_) signed in with Google, so name, email and password are
// Google's to manage. What lives here: who you are, a copy of your data, sign out and deleting the account.
export default function Account() {
  const { user, csrf, loading, signIn, signOut } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  if (loading) return null
  if (!user) {
    return (
      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '48px 16px', color: 'var(--text-secondary)' }}>
        <h1 style={{ color: 'var(--text-primary)', fontSize: '22px' }}>Account</h1>
        <p>Sign in to see your account.</p>
        <button style={{ ...BTN, background: 'var(--gold)', color: 'var(--bg-primary)', border: 'none', fontWeight: 600 }} onClick={() => signIn()}>Continue with Google</button>
      </div>
    )
  }

  const remove = async () => {
    setBusy(true)
    try {
      if (!(await deleteAccount(csrf))) throw new Error('refused')
      showToast?.('Your account and its data were deleted.')
      navigate('/', { replace: true })
      window.location.reload()
    } catch {
      showToast?.('Could not delete the account. Please try again.')
      setBusy(false)
    }
  }

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto', padding: '48px 16px' }}>
      <h1 style={{ color: 'var(--text-primary)', fontSize: '22px', margin: 0 }}>Account</h1>
      <div style={CARD_STYLE}>
        <div style={SECTION_TITLE}>Signed in</div>
        <div style={{ color: 'var(--text-primary)', fontSize: '14px', fontWeight: 600 }}>{user.user_metadata.full_name || user.email.split('@')[0]}</div>
        <div style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '2px' }}>{user.email}</div>
        <p style={{ color: 'var(--text-tertiary)', fontSize: '12px', lineHeight: 1.5, marginBottom: 0 }}>
          This is your Reach Point account. It is the same account on Meridian and tranche_, and it signs in with Google, so your name, email and password are managed in your Google account.
        </p>
      </div>
      <div style={CARD_STYLE}>
        <div style={SECTION_TITLE}>Your data</div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: 0 }}>A copy of everything held about your account (watchlist, notes, tranche_ lists and requests).</p>
        <a href={exportUrl()} style={{ ...BTN, textDecoration: 'none', display: 'inline-block' }}>Download my data</a>
      </div>
      <div style={CARD_STYLE}>
        <div style={SECTION_TITLE}>Session</div>
        <button style={BTN} onClick={async () => { await signOut(); navigate('/', { replace: true }) }}>Sign out</button>
      </div>
      <div style={CARD_STYLE}>
        <div style={SECTION_TITLE}>Delete account</div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: 0 }}>Deletes the account on both Meridian and tranche_, with your watchlist, notes and lists. This cannot be undone.</p>
        {!confirming ? (
          <button style={{ ...BTN, color: 'var(--red)', borderColor: 'var(--red)' }} onClick={() => setConfirming(true)}>Delete my account</button>
        ) : (
          <div style={{ display: 'flex', gap: '8px' }}>
            <button disabled={busy} style={{ ...BTN, background: 'var(--red)', color: '#fff', border: 'none' }} onClick={remove}>{busy ? 'Deleting…' : 'Yes, delete everything'}</button>
            <button disabled={busy} style={BTN} onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        )}
      </div>
    </div>
  )
}
