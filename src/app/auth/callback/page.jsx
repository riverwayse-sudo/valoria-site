'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { supabase } from '@/lib/supabase'

const GOLD = '#C9A84C'
const PARCHMENT = '#F7F4EE'
const DARK = '#0F0F1A'

function AuthCallbackFlow() {
  const router = useRouter()
  const params = useSearchParams()
  const [message, setMessage] = useState('Confirming your email and securely opening your Valoria account…')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function finishConfirmation() {
      try {
        const code = params.get('code')
        // Exchange the confirmation code before reading any existing browser
        // session, so a previously signed-in account cannot be mistaken for
        // the account behind the email link.
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code)
          if (error) throw error
        }
        let { data: { session } } = await supabase.auth.getSession()
        if (!session?.access_token) {
          await new Promise(resolve => setTimeout(resolve, 700))
          const result = await supabase.auth.getSession()
          session = result.data.session
        }
        if (!session?.access_token) throw new Error('Your email link was accepted, but a secure session was not created. Please request a fresh confirmation email.')

        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError || !user) throw userError || new Error('Your account session could not be verified.')

        const identityHash = params.get('identity_hash') || sessionStorage.getItem('pending_identity_hash')
        const accountFirstTaster = params.get('valu_taster') === '1'
        // Account-first confirmation means no Taster snapshot exists yet.
        // Ignore stale browser-local IDs so they cannot trigger a false link.
        const pendingTasterId = params.get('pending_taster_id') || (
          accountFirstTaster ? null : localStorage.getItem('pending_taster_id')
        )

        // Legacy account-first Taster registrations still use this explicit
        // callback parameter. New public journeys complete the Taster first and
        // arrive here with pending_taster_id so the saved result is linked.
        if (accountFirstTaster && !identityHash && !params.get('pending_taster_id')) {
          localStorage.removeItem('pending_taster_id')
          localStorage.removeItem('pending_taster_name')
          localStorage.removeItem('pending_taster_role')
          if (!user.email_confirmed_at) throw new Error('Confirm your email before beginning the VALU Index Taster.')
          if (user.user_metadata?.valu_taster_signup !== true) {
            throw new Error('Your professional Taster registration could not be verified. Please sign in and complete your details.')
          }
          setMessage('Email confirmed. Your Valoria account is ready. Securely opening your VALU Index Taster…')
          const handoffResponse = await fetch('/api/valu-taster/start', {
            method: 'POST',
            headers: { Authorization: `Bearer ${session.access_token}` },
          })
          const handoff = await handoffResponse.json().catch(() => ({}))
          if (!handoffResponse.ok || !handoff.url) {
            throw new Error(handoff.error || 'We could not securely open your Taster. Please return to your Valoria account and try again.')
          }
          const destination = new URL(handoff.url, window.location.origin)
          if (destination.origin !== window.location.origin) {
            throw new Error('The Taster handoff destination could not be verified.')
          }
          if (handoff.already_completed) {
            if (destination.pathname !== '/dashboard') throw new Error('The completed assessment destination could not be verified.')
          } else if (!destination.pathname.startsWith('/valu/assessment/')) {
            throw new Error('The Taster handoff destination could not be verified.')
          }
          if (!cancelled) window.location.replace(destination.toString())
          return
        }

        if (identityHash) {
          setMessage('Email confirmed. Linking your VALU Index to your account…')
          const linkRes = await fetch('/api/link-assessment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ identity_hash: identityHash }),
          })
          const data = await linkRes.json().catch(() => ({}))
          if (!linkRes.ok) throw new Error(data.error || 'Your assessment could not be linked yet.')
          sessionStorage.removeItem('pending_identity_hash')
          setMessage('Email confirmed. You’re signed in and your VALU Index is connected.')
          await new Promise(resolve => setTimeout(resolve, 900))
          if (!cancelled) router.replace('/dashboard?welcome=profile')
          return
        }

        if (pendingTasterId) {
          setMessage('Email confirmed. Connecting your saved VALU Index Taster…')
          const linkRes = await fetch('/api/link-taster', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({ taster_id: pendingTasterId, name: localStorage.getItem('pending_taster_name') || undefined, role: localStorage.getItem('pending_taster_role') || undefined }),
          })
          const data = await linkRes.json().catch(() => ({}))
          if (!linkRes.ok) throw new Error(data.error || 'Your VALU Index result could not be linked yet.')
          // Preserve the exact linked taster until the user chooses to continue
          // from the dashboard. The dashboard is the stable, authenticated landing
          // page; assessment handoff happens only after an explicit user action.
          localStorage.removeItem('pending_taster_id')
          localStorage.removeItem('pending_taster_name')
          localStorage.removeItem('pending_taster_role')
          localStorage.removeItem('valu_taster_first_resume_token')
          setMessage('Email confirmed. You’re signed in and your saved VALU Index Taster is connected. Taking you to your dashboard…')
          await new Promise(resolve => setTimeout(resolve, 1400))
          if (!cancelled) router.replace('/dashboard?welcome=profile')
          return
        }

        const requestedReturnTo = params.get('returnTo')
        if (requestedReturnTo) {
          try {
            const target = new URL(requestedReturnTo, window.location.origin)
            if (target.origin === window.location.origin && target.pathname !== '/auth/callback') {
              if (!cancelled) router.replace(`${target.pathname}${target.search}${target.hash}`)
              return
            }
          } catch {
            // Ignore malformed or external return destinations.
          }
        }

        const { data: buyerProfile } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle()
        if (cancelled) return

        // Recover a saved snapshot whose corroborated contact email matches this
        // newly confirmed account. The snapshot signup creates the account and sends
        // the confirmation email before the snapshot is submitted, so no taster_id
        // can be carried through the confirmation redirect: the taster row does not
        // exist yet at that point. Email evidence is the only link available on this
        // path, and /api/claim-taster re-verifies it server-side against the
        // authenticated, confirmed user. A zero-match result is non-blocking.
        try {
          const recoveryRes = await fetch('/api/claim-taster', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
            body: JSON.stringify({}),
          })
          const recovery = await recoveryRes.json().catch(() => ({}))
          if (recoveryRes.ok && recovery.linked > 0) {
            if (cancelled) return
            setMessage('Email confirmed. We found and connected your saved VALU snapshot.')
            await new Promise(resolve => setTimeout(resolve, 900))
            if (!cancelled) router.replace('/dashboard?welcome=profile')
            return
          }
        } catch (recoveryError) {
          console.warn('Snapshot recovery was deferred:', recoveryError)
        }
        if (cancelled) return
        setMessage(buyerProfile ? 'Email confirmed. You’re signed in. Taking you to your dashboard…' : 'Email confirmed. You’re signed in. Taking you to your dashboard…')
        await new Promise(resolve => setTimeout(resolve, 900))
        if (!cancelled) router.replace('/dashboard?welcome=profile')
      } catch (error) {
        if (cancelled) return
        setFailed(true)
        setMessage(error?.message || 'We could not finish signing you in. Please request a new confirmation email.')
      }
    }
    finishConfirmation()
    return () => { cancelled = true }
  }, [params, router])

  return (
    <main style={{ minHeight: '100vh', background: DARK, color: PARCHMENT, display: 'grid', placeItems: 'center', padding: 24, fontFamily: "'Raleway', Arial, sans-serif" }}>
      <section style={{ width: '100%', maxWidth: 520, padding: 'clamp(28px, 5vw, 52px)', border: '1px solid rgba(201,168,76,.25)', borderRadius: 16, background: '#1A1A2E', textAlign: 'center' }}>
        <div style={{ margin: '0 auto 30px', textAlign: 'center' }} aria-label="Valoria Institute">
          <div style={{ color: GOLD, fontSize: 12, letterSpacing: '.24em', fontWeight: 800 }}>VALORIA INSTITUTE</div>
          <div style={{ color: PARCHMENT, fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 15, marginTop: 7 }}>Worth. Built.</div>
        </div>
        <div aria-live="polite" role={failed ? 'alert' : 'status'}>
          <div style={{ color: GOLD, fontSize: 11, letterSpacing: '.18em', fontWeight: 700, marginBottom: 14 }}>{failed ? 'CONFIRMATION NEEDS ATTENTION' : 'VALORIA ACCOUNT'}</div>
          <h1 style={{ fontSize: 30, lineHeight: 1.2, fontWeight: 500, margin: '0 0 14px' }}>{failed ? 'We could not finish the handoff.' : 'You’re almost there.'}</h1>
          <p style={{ fontSize: 15, lineHeight: 1.8, color: '#EDE8DC', margin: '0 0 26px' }}>{message}</p>
        </div>
        {failed && <a href="/login" style={{ display: 'inline-block', padding: '14px 24px', background: GOLD, color: '#1A1A2E', borderRadius: 999, fontWeight: 700, textDecoration: 'none', fontSize: 12, letterSpacing: '.08em' }}>CONTINUE TO ACCOUNT SUPPORT →</a>}
      </section>
    </main>
  )
}

export default function AuthCallbackPage() {
  return <Suspense fallback={<main style={{ minHeight: '100vh', background: DARK, color: PARCHMENT, display: 'grid', placeItems: 'center' }}>Confirming your email…</main>}><AuthCallbackFlow /></Suspense>
}
