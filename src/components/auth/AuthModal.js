import React, { useEffect, useId, useRef, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { clearSignInFailure, readSignInFailure, UNAVAILABLE_MESSAGE } from '../../lib/identity'

// One Reach Point account for Meridian and tranche_, with Google sign-in. The sign-in itself happens at tranche_'s address
// and returns here; this dialog only explains it and sends the person there.
export default function AuthModal({ onClose }) {
  const { signIn, unavailable } = useAuth()
  const [failure] = useState(() => readSignInFailure())
  const [going, setGoing] = useState(false)
  const titleId = useId()
  const dialogRef = useRef(null)

  useEffect(() => { clearSignInFailure() }, [])
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    dialogRef.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const banner = failure || (unavailable ? UNAVAILABLE_MESSAGE : '')

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, backgroundColor: 'rgba(3,6,14,0.72)', backdropFilter: 'blur(8px)',
        display: 'flex', justifyContent: 'center', zIndex: 99998, overflowY: 'auto', padding: '10vh 16px 40px',
      }}
    >
      <div
        ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', boxShadow: '0 24px 80px rgba(2,6,18,0.55)',
          borderRadius: 'var(--radius-lg)', maxWidth: '440px', width: '100%', padding: '32px',
          position: 'relative', alignSelf: 'flex-start', animation: 'fadeIn 220ms ease both', outline: 'none',
        }}
      >
        <button
          type="button" onClick={onClose} aria-label="Close"
          style={{
            position: 'absolute', top: '14px', right: '14px', background: 'none', border: 'none', padding: '6px',
            color: 'var(--text-tertiary)', cursor: 'pointer', display: 'flex',
          }}
        ><X size={18} /></button>

        <div style={{ marginBottom: '22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
            <span style={{
              background: 'linear-gradient(135deg, var(--gold), var(--gold-hover))', color: 'var(--bg-primary)',
              fontSize: '10px', fontWeight: 800, letterSpacing: '0.15em', padding: '3px 10px', borderRadius: '4px',
            }}>MERIDIAN</span>
            <span style={{ color: 'var(--text-tertiary)', fontSize: '11px' }}>by Reach Point Research</span>
          </div>
          <h2 id={titleId} style={{ color: 'var(--text-primary)', fontSize: '22px', fontWeight: 700, margin: '0 0 4px' }}>
            Sign in
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px', margin: 0 }}>
            One Reach Point account for Meridian and tranche_. Access your watchlist and saved notes.
          </p>
        </div>

        {banner && (
          <div role="alert" style={{
            display: 'flex', gap: '10px', alignItems: 'flex-start', marginBottom: '18px', padding: '12px 14px',
            background: 'var(--red-muted)', border: '1px solid color-mix(in srgb, var(--red) 40%, transparent)',
            borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', fontSize: '13px', lineHeight: 1.45,
          }}>
            <AlertTriangle size={16} style={{ color: 'var(--red)', flexShrink: 0, marginTop: '2px' }} />
            <span>{banner}</span>
          </div>
        )}

        <button
          type="button" onClick={() => { setGoing(true); signIn() }} disabled={going}
          style={{
            width: '100%', background: '#ffffff', color: '#1f2937', border: 'none', borderRadius: 'var(--radius-md)',
            padding: '12px', fontSize: '14px', fontWeight: 600, cursor: going ? 'wait' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', opacity: going ? 0.7 : 1,
          }}
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
          {going ? 'Opening Google…' : 'Continue with Google'}
        </button>

        <p style={{ textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '11px', marginTop: '16px', marginBottom: 0, lineHeight: 1.5 }}>
          We keep only your name and email from Google, never your password.{' '}
          By signing in you agree to our <a href="/disclaimer" style={{ color: 'var(--text-secondary)' }}>disclaimer</a>.
        </p>
      </div>
    </div>
  )
}
