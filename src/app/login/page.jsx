'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import Nav from '@/components/Nav'

const GOLD = '#C9A84C'
const MIDNIGHT = '#1A1A2E'
const PARCHMENT = '#F7F4EE'
const DARK = '#0F0F1A'

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resetSent, setResetSent] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [redirecting, setRedirecting] = useState(false)
  const [returnTo, setReturnTo] = useState('')
  const [confirmationRequired, setConfirmationRequired] = useState(false)
  const [confirmationResending, setConfirmationResending] = useState(false)
  const [confirmationMessage, setConfirmationMessage] = useState('')

  // Check for identity_hash in URL (from email confirmation redirect)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const identityHash = params.get('identity_hash')
    const requestedReturnTo = params.get('returnTo') || ''
    const suppliedEmail = params.get('email') || ''
    if (suppliedEmail) setForm(current => ({ ...current, email: suppliedEmail.trim().toLowerCase() }))
    try {
      const requestedTarget = new URL(requestedReturnTo, window.location.origin)
      if (requestedTarget.origin === window.location.origin) {
        setReturnTo(`${requestedTarget.pathname}${requestedTarget.search}${requestedTarget.hash}`)
      }
    } catch { /* Ignore malformed or external return destinations. */ }
    const pendingTasterId = params.get('pending_taster_id')
    if (pendingTasterId) localStorage.setItem('pending_taster_id', pendingTasterId)

    if (identityHash) {
      // Store identity_hash in sessionStorage to use after login
      sessionStorage.setItem('pending_identity_hash', identityHash)

      // Report generation is triggered only after the signed-in account has
      // securely linked this assessment and received its opaque report token.
    }


  }, [])

  function redirectAfterLogin(defaultPath) {
    let target = defaultPath
    try {
      const parsed = new URL(returnTo || defaultPath, window.location.origin)
      if (parsed.origin === window.location.origin) {
        target = `${parsed.pathname}${parsed.search}${parsed.hash}`
      }
    } catch { /* Fall back to the known internal destination. */ }
    window.location.href = target
  }

  async function handleLogin(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: form.email,
        password: form.password,
      })
      if (loginError) throw loginError
      // Authenticated users must never be blocked by the waitlist gate.
      document.cookie = `vi_waitlist_v2=submitted; path=/; max-age=31536000`
      const { data: { user } } = await supabase.auth.getUser()
      const { data: { session } } = await supabase.auth.getSession()

      // Complete a professional VALU Index Taster handoff that was paused for email confirmation.
      const accountMetadata = user?.user_metadata || {}
      const loginParams = new URLSearchParams(window.location.search)
      const explicitPendingTasterId = loginParams.get('pending_taster_id')
      const storedPendingTasterId = localStorage.getItem('pending_taster_id')
      // For account-first professional journeys, a browser-local ID is not
      // proof that a Taster was completed. Only an ID explicitly carried by
      // the verified continuation URL may enter the legacy linking path.
      const pendingTasterId = explicitPendingTasterId || (
        accountMetadata.valu_taster_signup === true ? null : storedPendingTasterId
      )
      if (accountMetadata.valu_taster_signup === true && storedPendingTasterId && !explicitPendingTasterId) {
        localStorage.removeItem('pending_taster_id')
        localStorage.removeItem('pending_taster_name')
        localStorage.removeItem('pending_taster_role')
      }

      // Existing professional accounts enter the same Taster-first journey.
      // Only an explicitly saved Taster ID may use the legacy snapshot-link path.
      if (!pendingTasterId && (
        accountMetadata.user_type === 'professional' ||
        accountMetadata.valu_taster_signup === true ||
        Boolean(accountMetadata.role)
      )) {
        const hasTasterDetails = Boolean(
          accountMetadata.valu_taster_signup === true &&
          accountMetadata.privacy_acknowledged === true &&
          (accountMetadata.full_name || accountMetadata.display_name) &&
          accountMetadata.role &&
          accountMetadata.experience
        )
        if (hasTasterDetails && session?.access_token) {
          const startRes = await fetch('/api/valu-taster/start', {
            method: 'POST',
            headers: { Authorization: `Bearer ${session.access_token}` },
            cache: 'no-store',
          })
          const startData = await startRes.json().catch(() => ({}))
          if (!startRes.ok || !startData.url) {
            setError(startData.error || 'We could not securely continue your VALU Index Taster. Please try again.')
            setLoading(false)
            return
          }
          const destination = new URL(startData.url, window.location.origin)
          if (destination.origin !== window.location.origin) {
            setError('The Valoria continuation destination could not be verified.')
            setLoading(false)
            return
          }
          redirectAfterLogin(`${destination.pathname}${destination.search}${destination.hash}`)
          return
        }
        redirectAfterLogin('/valu/register/?journey=valu_taster')
        return
      }

      if (pendingTasterId && session?.access_token) {
        const linkRes = await fetch('/api/link-taster', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ taster_id: pendingTasterId }),
        })
        const linkData = await linkRes.json().catch(() => ({}))
        if (!linkRes.ok) {
          // Keep the pending ID so the user can retry after a transient failure.
          setError(linkData.error || 'Your VALU Index result could not be linked to this account.')
          setLoading(false)
          return
        }
        // The dashboard derives the linked snapshot from the authenticated account.
        localStorage.removeItem('pending_taster_id')
        localStorage.removeItem('pending_taster_name')
        localStorage.removeItem('pending_taster_role')
        // Restore any completed full VALU Index attached to the same taster.
        // A taster-only record is still valid; in that case the claim endpoint
        // simply reports that no completed assessment exists and onboarding continues.
        try {
          const claimRes = await fetch('/api/assessment/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ taster_id: pendingTasterId }),
          })
          if (claimRes.ok) {
            redirectAfterLogin('/dashboard')
            return
          }
          // Some historical assessments predate the taster_id handoff.
          // Fall back to the verified account email without discarding the taster.
          const emailClaim = await fetch('/api/assessment/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ email: user.email }),
          })
          if (emailClaim.ok) {
            redirectAfterLogin('/dashboard')
            return
          }
        } catch (_) {}
        redirectAfterLogin('/profile/onboarding')
        return
      }

      // Complete a VALU Index handoff securely on the server.
      const pendingIdentityHash = sessionStorage.getItem('pending_identity_hash')
      if (pendingIdentityHash && session?.access_token) {
        try {
          const linkRes = await fetch('/api/link-assessment', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({ identity_hash: pendingIdentityHash }),
          })
          const linkData = await linkRes.json().catch(() => ({}))
          if (!linkRes.ok) {
            setError(linkData.error || 'Your VALU Index could not be linked to this account.')
            setLoading(false)
            return
          }
          // Retain the handoff identity until the server confirms the link.
          // Failed requests must remain retryable on the next login attempt.
          sessionStorage.removeItem('pending_identity_hash')
          // The link endpoint returns this opaque token only after verifying
          // the authenticated account owns the assessment. The report API
          // rate-limits public token triggers; the scheduled sweep remains
          // the recovery path if this best-effort request fails.
          if (linkData.report_token) {
            fetch('/api/trigger-report', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ report_token: linkData.report_token }),
            }).catch(() => {})
          }
          window.location.href = `/profile/${user.id}?fresh=true`
          return
        } catch (linkErr) {
          console.error('Failed to link assessment to user:', linkErr)
          setError('Your VALU Index could not be linked. Please try again.')
          setLoading(false)
          return
        }
      }

      // Recover any legacy taster records whose corroborated contact email matches
      // this confirmed account. A zero-match response is non-blocking for ordinary login.
      if (session?.access_token) {
        try {
          const recoveryRes = await fetch('/api/claim-taster', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({}),
          })
          const recovery = await recoveryRes.json().catch(() => ({}))
          if (recoveryRes.ok && recovery.linked > 0) {
            localStorage.removeItem('valu_taster_first_resume_token')
            const { data: recoveredProfile } = await supabase
              .from('professional_profiles')
              .select('id, display_name')
              .eq('id', user.id)
              .maybeSingle()
            redirectAfterLogin(recoveredProfile?.display_name ? '/dashboard' : '/profile/onboarding')
            return
          }
        } catch (recoveryError) {
          console.warn('Legacy taster recovery was deferred:', recoveryError)
        }
      }

      // Buyers (employer/organiser) live in `profiles`, professionals in
      // `professional_profiles` — these are two entirely separate tables.
      // Checking only professional_profiles meant every buyer account (zero
      // rows there, always) got misrouted into the professional setup
      // wizard on every login after their first session.
      const { data: buyerProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle()

      if (buyerProfile) {
        redirectAfterLogin('/dashboard')
        return
      }

      const { data: profile } = await supabase
        .from('professional_profiles')
        .select('id, display_name, listing_status, active_tracks')
        .eq('id', user.id)
        .maybeSingle()

      if (!profile || !profile.display_name) {
        // First time — go to setup wizard
        redirectAfterLogin('/profile/onboarding')
      } else {
        // Returning user — go to dashboard
        redirectAfterLogin('/dashboard')
      }
    } catch (err) {
      if (err?.code === 'email_not_confirmed' || err?.code === 'signup_disabled' && /email/i.test(err?.message || '') || /email not confirmed|email_not_confirmed|confirm your email/i.test(err?.message || '')) {
        setConfirmationRequired(true)
        setError('Your account exists, but its email address has not yet been confirmed. Send a secure confirmation link to continue.')
      } else {
        setError(
          err.message === 'Invalid login credentials'
            ? 'Incorrect email or password. Try again, or reset your password below.'
            : (err.message || 'Something went wrong. Please try again.')
        )
      }
    } finally {
      setLoading(false)
    }
  }

  async function resendSignupConfirmation() {
    const email = form.email.trim().toLowerCase()
    if (!email) {
      setError('Enter your email address first.')
      return
    }
    setConfirmationResending(true)
    setConfirmationMessage('')
    setError('')
    try {
      const callback = new URL('/auth/callback', window.location.origin)
      const pendingTasterId = localStorage.getItem('pending_taster_id')
      const accountFirstRecovery = returnTo.includes('/valu/register') || returnTo.includes('journey=valu_taster')
      if (accountFirstRecovery) {
        // This participant may not have completed the Taster. Preserve the
        // account-first intent and discard stale browser-local snapshot IDs.
        callback.searchParams.set('valu_taster', '1')
        localStorage.removeItem('pending_taster_id')
        localStorage.removeItem('pending_taster_name')
        localStorage.removeItem('pending_taster_role')
      } else if (pendingTasterId) {
        callback.searchParams.set('pending_taster_id', pendingTasterId)
      }
      if (returnTo) callback.searchParams.set('returnTo', returnTo)
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: callback.toString() },
      })
      if (resendError) throw resendError
      setConfirmationMessage('A fresh secure confirmation link has been sent. Open it on this device to activate your account and continue.')
    } catch (err) {
      setError(err?.message || 'We could not send a new confirmation link. Please try again shortly.')
    } finally {
      setConfirmationResending(false)
    }
  }

  async function handleReset() {
    if (!form.email) { setError('Enter your email above first, then click "Forgot password."'); return }
    setResetting(true)
    setError('')
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(form.email, {
        redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : 'https://valoriainstitute.com/reset-password',
      })
      if (resetError) throw resetError
      setResetSent(true)
    } catch (err) {
      setError(err.message || 'Could not send reset email. Please try again.')
    } finally {
      setResetting(false)
    }
  }

  return (
    <>
      <Nav />
      <main style={styles.page}>
      <div style={styles.card}>
        <div style={styles.eyebrow}>
          <div style={styles.eyebrowLine} />
          <span style={styles.eyebrowText}>SIGN IN</span>
          <div style={styles.eyebrowLine} />
        </div>

        <h1 style={styles.title}>
          Welcome<br /><em style={{ color: GOLD, fontStyle: 'italic' }}>back.</em>
        </h1>
        <p style={styles.sub}>Sign in to your Valoria Institute account.</p>

        {confirmationRequired ? (
          <div style={styles.form}>
            <p style={styles.sub}>
              Your account is already registered, but the email address still needs confirmation.
              Send a secure confirmation link to <strong>{form.email.trim().toLowerCase()}</strong>.
              Open the link on this device to continue.
            </p>
            {error && <div style={styles.errorBox}>{error}</div>}
            {confirmationMessage && <div style={styles.successBox}>{confirmationMessage}</div>}
            <button type="button" onClick={resendSignupConfirmation} disabled={confirmationResending} style={{ ...styles.btnGold, opacity: confirmationResending ? 0.65 : 1 }}>
              {confirmationResending ? 'SENDING CONFIRMATION LINK…' : 'RESEND CONFIRMATION LINK'}
            </button>
            <button type="button" onClick={() => { setConfirmationRequired(false); setError(''); setConfirmationMessage('') }} style={styles.forgotBtn}>
              BACK TO SIGN IN
            </button>
          </div>
        ) : (
        <form onSubmit={handleLogin} style={styles.form}>
          <div style={styles.field}>
            <label style={styles.label}>Email Address</label>
            <input
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
              required
              style={styles.input}
            />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Password</label>
            <input
              type="password"
              placeholder="Your password"
              value={form.password}
              onChange={e => setForm({ ...form, password: e.target.value })}
              required
              style={styles.input}
            />
          </div>

          {error && <div style={styles.errorBox}>{error}</div>}
          {resetSent && (
            <div style={styles.successBox}>
              Check your email for a password reset link.
            </div>
          )}

          <button type="submit" disabled={loading} style={{ ...styles.btnGold, opacity: loading ? 0.7 : 1 }}>
            {loading ? 'SIGNING IN...' : 'SIGN IN'}
          </button>

          <button type="button" onClick={handleReset} disabled={resetting} style={styles.forgotBtn}>
            {resetting ? 'Sending reset link...' : 'Forgot password?'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!form.email.trim()) {
                setError('Enter your email address first.')
                return
              }
              setConfirmationRequired(true)
              setError('')
              setConfirmationMessage('')
            }}
            style={styles.forgotBtn}
          >
            Resend confirmation email
          </button>
        </form>
        )}

        <div style={{ marginTop: '18px', fontSize: '12px', color: '#B8B6BF', textAlign: 'center', lineHeight: 1.8 }}>
          <p style={{ margin: '0 0 4px' }}>
            Employer or organiser?{' '}
            <Link href="/signup" style={{ color: GOLD }}>Create account</Link>
          </p>
          <p style={{ margin: 0 }}>
            Talent or speaker?{' '}
            <a href="/valu/register/?journey=valu_taster" style={{ color: GOLD }}>Take the VALU Index</a>
          </p>
        </div>
      </div>
      </main>
    </>
  )
}

const styles = {
  page: {
    minHeight: '100vh',
    background: DARK,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '48px 20px 56px',
    fontFamily: "'Raleway', 'Helvetica Neue', Arial, sans-serif",
  },
  card: {
    width: '100%',
    maxWidth: '460px',
    background: 'rgba(26,26,46,.6)',
    border: '1px solid rgba(201,168,76,.15)',
    borderRadius: '12px',
    padding: 'clamp(24px, 4vw, 40px)',
  },
  eyebrow: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '18px' },
  eyebrowLine: { flex: 1, height: '1px', background: 'rgba(201,168,76,.3)' },
  eyebrowText: { fontSize: '10px', fontWeight: 700, letterSpacing: '.16em', color: GOLD },
  title: { fontSize: 'clamp(28px,4vw,42px)', fontWeight: 200, color: PARCHMENT, lineHeight: 1.1, marginBottom: '12px', letterSpacing: '-.02em' },
  sub: { fontSize: '14px', fontWeight: 300, color: '#B8B6BF', marginBottom: '22px', lineHeight: 1.6 },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
  field: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '11px', fontWeight: 700, letterSpacing: '.1em', color: '#B8B6BF', textTransform: 'uppercase' },
  input: { padding: '12px 14px', background: 'rgba(255,255,255,.04)', border: '1px solid rgba(201,168,76,.2)', borderRadius: '6px', color: PARCHMENT, fontSize: '14px', fontFamily: "'Raleway', sans-serif", outline: 'none' },
  btnGold: { display: 'block', width: '100%', padding: '14px', background: GOLD, color: MIDNIGHT, fontSize: '12px', fontWeight: 700, letterSpacing: '.14em', borderRadius: '999px', border: 'none', cursor: 'pointer', textAlign: 'center', textDecoration: 'none', fontFamily: "'Raleway', sans-serif", marginTop: '8px' },
  forgotBtn: { background: 'none', border: 'none', color: '#B8B6BF', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline', textAlign: 'center', padding: '4px' },
  errorBox: { padding: '12px 14px', background: 'rgba(216,90,48,.12)', border: '1px solid rgba(216,90,48,.3)', borderRadius: '6px', fontSize: '13px', color: '#F09595' },
  successBox: { padding: '12px 14px', background: 'rgba(29,158,117,.12)', border: '1px solid rgba(29,158,117,.3)', borderRadius: '6px', fontSize: '13px', color: '#7FD9B8' },
  loginLink: { marginTop: '24px', fontSize: '13px', color: '#B8B6BF', textAlign: 'center' },
}
