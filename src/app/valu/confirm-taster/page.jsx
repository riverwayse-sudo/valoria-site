'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import Link from 'next/link'

function ConfirmationRequest() {
  const params = useSearchParams()
  const tasterId = params.get('taster_id') || ''
  const [status, setStatus] = useState('sending')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('We are securely requesting your confirmation link.')
  const [resending, setResending] = useState(false)
  const dialogRef = useRef(null)
  const actionRef = useRef(null)

  const requestConfirmation = useCallback(async (isResend = false) => {
    if (!tasterId) {
      setStatus('error')
      setMessage('The completed Taster reference is missing. Your responses may still be saved; contact Valoria support for assistance.')
      return
    }
    if (isResend) setResending(true)
    else setStatus('sending')
    setMessage(isResend ? 'Requesting a new confirmation email…' : 'We are securely requesting your confirmation link.')
    try {
      const response = await fetch('/api/valu-taster/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ taster_id: tasterId }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'We could not request your confirmation email.')
      if (data.email) setEmail(data.email)
      if (data.already_confirmed) {
        setStatus('confirmed')
        setMessage('Your account is already confirmed. Sign in to connect your completed Taster to your dashboard.')
      } else {
        setStatus('sent')
        setMessage(isResend ? 'A new confirmation link has been requested.' : 'Your confirmation link is on its way.')
      }
    } catch (error) {
      setStatus('error')
      setMessage(error?.message || 'We could not request your confirmation email. Your completed Taster remains saved.')
    } finally {
      setResending(false)
    }
  }, [tasterId])

  useEffect(() => { requestConfirmation() }, [requestConfirmation])

  useEffect(() => { dialogRef.current?.focus() }, [])
  useEffect(() => { if (['sent', 'error', 'confirmed'].includes(status)) actionRef.current?.focus() }, [status])

  return <main style={styles.page}>
    <div style={styles.context} aria-hidden="true">
      <div style={styles.brand}>VALORIA INSTITUTE</div>
      <p style={styles.eyebrow}>YOUR VALU INDEX JOURNEY</p>
      <h1 style={styles.backgroundTitle}>Your Taster is <em>complete.</em></h1>
      <p style={styles.backgroundCopy}>Your responses have been saved. Confirm your email to activate your account and continue to your Valoria dashboard.</p>
    </div>

    <div style={styles.overlay}>
      <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="confirmation-title" aria-describedby="confirmation-description" style={styles.modal}>
        <div style={styles.eyebrow}>EMAIL CONFIRMATION</div>
        <h2 id="confirmation-title" style={styles.title}>One confirmation. <em>Then your dashboard.</em></h2>
        <p id="confirmation-description" style={styles.copy}>
          {status === 'sending' ? message : status === 'error' ? message : status === 'confirmed' ? message : <>We sent a secure confirmation link to <strong style={styles.email}>{email || 'your registered email address'}</strong>. Open that email on this device to confirm your account. Your Taster is complete; confirmation activates your account and connects your result.</>}
        </p>

        {status === 'sending' && <p role="status" aria-live="polite" style={styles.status}>SECURING YOUR CONFIRMATION LINK…</p>}
        {status === 'sent' && <>
          <button ref={actionRef} type="button" onClick={() => requestConfirmation(true)} disabled={resending} style={{ ...styles.secondary, opacity: resending ? .6 : 1 }}>
            {resending ? 'SENDING…' : 'RESEND CONFIRMATION EMAIL'}
          </button>
          <p style={styles.small}>Check your inbox and spam folder. You can return here after confirmation; your Taster responses have been saved.</p>
        </>}
        {status === 'error' && <>
          <button ref={actionRef} type="button" onClick={() => requestConfirmation()} style={styles.primary}>TRY AGAIN</button>
          <p style={styles.small}>Your completed Taster remains saved. The message above explains what prevented the confirmation email from being requested.</p>
        </>}
        {status === 'confirmed' && <Link ref={actionRef} href={`/login?pending_taster_id=${encodeURIComponent(tasterId)}&returnTo=%2Fdashboard`} style={styles.primaryLink}>SIGN IN TO CONTINUE →</Link>}
        <p style={styles.footer}>VALORIA INSTITUTE <span>·</span> WORTH. BUILT.</p>
      </section>
    </div>
  </main>
}

export default function ValuTasterCompletePage() {
  return <Suspense fallback={<main style={styles.page}><p style={styles.status}>PREPARING YOUR CONFIRMATION…</p></main>}><ConfirmationRequest /></Suspense>
}

const styles = {
  page: { position: 'relative', minHeight: '100vh', overflow: 'hidden', background: '#0F0F1A', color: '#F7F4EE', fontFamily: 'Raleway,Arial,sans-serif' },
  context: { minHeight: '100vh', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 820, margin: '0 auto', padding: '48px 28px', opacity: .34 },
  brand: { color: '#C9A84C', fontSize: 11, fontWeight: 800, letterSpacing: '.18em', marginBottom: 38 },
  eyebrow: { color: '#C9A84C', fontSize: 10, fontWeight: 800, letterSpacing: '.18em', marginBottom: 14 },
  backgroundTitle: { fontSize: 'clamp(38px,7vw,68px)', fontWeight: 500, lineHeight: 1.08, margin: '0 0 18px' },
  backgroundCopy: { maxWidth: 520, color: 'rgba(247,244,238,.72)', fontSize: 14, lineHeight: 1.8 },
  overlay: { position: 'fixed', inset: 0, zIndex: 20, display: 'grid', placeItems: 'center', padding: 20, boxSizing: 'border-box', overflowY: 'auto', background: 'rgba(8,8,16,.78)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' },
  modal: { width: '100%', maxWidth: 540, boxSizing: 'border-box', padding: 'clamp(26px,5vw,46px)', border: '1px solid rgba(201,168,76,.32)', borderRadius: 16, background: '#1A1A2E', boxShadow: '0 30px 100px rgba(0,0,0,.48)' },
  title: { color: '#F7F4EE', fontSize: 'clamp(30px,5.5vw,46px)', fontWeight: 600, lineHeight: 1.12, margin: '0 0 18px' },
  copy: { minHeight: 74, color: 'rgba(247,244,238,.76)', fontSize: 14, lineHeight: 1.85, margin: '0 0 22px' },
  email: { color: '#F7F4EE', fontWeight: 800, overflowWrap: 'anywhere' },
  status: { color: '#C9A84C', fontSize: 10, fontWeight: 800, letterSpacing: '.12em' },
  secondary: { width: '100%', minHeight: 48, padding: '12px 18px', border: '1px solid rgba(201,168,76,.52)', borderRadius: 999, background: 'transparent', color: '#D4C9A8', fontSize: 10, fontWeight: 900, letterSpacing: '.1em', cursor: 'pointer' },
  primary: { width: '100%', minHeight: 48, border: 0, borderRadius: 999, background: '#C9A84C', color: '#0F0F1A', fontSize: 10, fontWeight: 900, letterSpacing: '.1em', cursor: 'pointer' },
  primaryLink: { display: 'inline-flex', width: '100%', minHeight: 48, alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', borderRadius: 999, background: '#C9A84C', color: '#0F0F1A', fontSize: 10, fontWeight: 900, letterSpacing: '.1em', textDecoration: 'none' },
  small: { color: 'rgba(247,244,238,.5)', fontSize: 11, lineHeight: 1.75, margin: '14px 0 0' },
  footer: { color: 'rgba(247,244,238,.3)', fontSize: 9, fontWeight: 800, letterSpacing: '.15em', margin: '30px 0 0' },
}
