import { NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { getValuSiteOrigin } from '@/lib/valu-site-origin.cjs'

function fail(message, status, headers = {}) {
  return NextResponse.json({ error: message }, {
    status,
    headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', ...headers },
  })
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character])
}

function confirmationEmailHtml(actionLink) {
  const safeLink = escapeHtml(actionLink)
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>Confirm your Valoria Institute account</title></head>
<body style="margin:0;padding:0;background:#F7F4EE;font-family:'Raleway',Arial,Helvetica,sans-serif;color:#1A1A2E">
  <span style="display:none!important;visibility:hidden;opacity:0;height:0;width:0;overflow:hidden">Your Taster is saved. Confirm your email to return to Valoria.</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#F7F4EE;padding:36px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#FAFAF7;border:1px solid #EDE8DC">
        <tr><td style="padding:34px 36px 26px;background:#1A1A2E">
          <p style="margin:0;color:#C9A84C;font-size:11px;font-weight:800;letter-spacing:3px">VALORIA INSTITUTE</p>
          <p style="margin:12px 0 0;color:#F7F4EE;font-size:10px;font-weight:700;letter-spacing:2px">WORTH. BUILT.</p>
        </td></tr>
        <tr><td style="padding:42px 36px 18px">
          <p style="margin:0 0 14px;color:#806020;font-size:10px;font-weight:800;letter-spacing:2px">EMAIL CONFIRMATION</p>
          <h1 style="margin:0 0 20px;color:#1A1A2E;font-size:30px;line-height:1.2;font-weight:700">Your Taster is saved.</h1>
          <p style="margin:0 0 16px;color:#2E2E4A;font-size:15px;line-height:1.8">Confirm your email address to secure your Valoria Institute account and return to your dashboard.</p>
          <p style="margin:0 0 28px;color:#2E2E4A;font-size:14px;line-height:1.8">Your Taster responses have been saved. You will not need to complete the Taster again.</p>
          <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="#C9A84C" style="border-radius:999px">
            <a href="${safeLink}" target="_blank" rel="noopener" style="display:inline-block;padding:16px 30px;color:#1A1A2E;text-decoration:none;font-size:11px;font-weight:900;letter-spacing:1.4px;border-radius:999px">CONFIRM MY ACCOUNT</a>
          </td></tr></table>
          <p style="margin:30px 0 8px;color:#2E2E4A;font-size:12px;line-height:1.7">If the button does not open, copy this secure link into your browser:</p>
          <p style="margin:0;overflow-wrap:anywhere;font-size:11px;line-height:1.7"><a href="${safeLink}" style="color:#806020">${safeLink}</a></p>
          <p style="margin:28px 0 0;color:#6B6875;font-size:11px;line-height:1.7">If you did not create this account, you can ignore this email.</p>
        </td></tr>
        <tr><td style="padding:22px 36px;background:#EDE8DC">
          <p style="margin:0;color:#6B6875;font-size:10px;line-height:1.7">VALORIA INSTITUTE · WORTH. BUILT.</p>
          <p style="margin:6px 0 0;color:#6B6875;font-size:10px;line-height:1.7">This is an automated account-security message.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`
}

function confirmationEmailText(actionLink) {
  return [
    'VALORIA INSTITUTE',
    'WORTH. BUILT.',
    '',
    'Your Taster is saved.',
    '',
    'Confirm your email address to secure your Valoria Institute account and return to your dashboard.',
    'Your Taster responses have been saved. You will not need to complete the Taster again.',
    '',
    'Confirm your account:',
    actionLink,
    '',
    'If you did not create this account, you can ignore this email.',
  ].join('\n')
}

export async function POST(request) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== new URL(request.url).origin) {
    return fail('Confirmation requests must come from the Valoria site.', 403)
  }
  const siteOrigin = getValuSiteOrigin(request.url)
  if (!siteOrigin) return fail('Use the official Valoria website to confirm your account.', 400)
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\\/+$/, '')
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const resendApiKey = process.env.RESEND_API_KEY
  if (!url || !serviceKey || !resendApiKey) return fail('The confirmation service is not configured.', 503)

  let body
  try { body = await request.json() } catch { return fail('Invalid confirmation request.', 400) }
  const tasterId = String(body?.taster_id || '')
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(tasterId)) {
    return fail('The completed Taster reference is invalid.', 400)
  }

  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const ipKey = createHash('sha256').update(ip).digest('hex')
  try {
    const limited = await fetch(`${url}/rest/v1/rpc/consume_rate_limit`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_rate_key: `valu-taster-confirm-ip:${ipKey}`, p_limit: 8, p_window_seconds: 3600 }),
      cache: 'no-store',
    })
    if (!limited.ok) throw new Error(`rate-limit:${limited.status}`)
    const result = await limited.json()
    const limit = Array.isArray(result) ? result[0] : result
    if (!limit?.allowed) {
      return NextResponse.json({ error: 'Too many confirmation requests. Please try again later.' }, {
        status: 429,
        headers: { 'Cache-Control': 'no-store', 'Retry-After': String(limit?.retry_after_seconds || 3600) },
      })
    }
  } catch (error) {
    console.error('VALU Taster confirmation rate limiter failed:', error?.message || error)
    return fail('Confirmation is temporarily unavailable. Please try again shortly.', 503)
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: taster, error: tasterError } = await admin.from('taster_sessions')
    .select('id,name,role,completed_at,lead_capture_id,user_id')
    .eq('id', tasterId)
    .maybeSingle()
  if (tasterError) return fail('We could not verify your completed Taster.', 502)
  if (!taster?.completed_at || !taster.lead_capture_id) return fail('Complete your Taster before requesting email confirmation.', 409)

  const { data: candidate, error: candidateError } = await admin.from('taster_identity_candidates')
    .select('candidate_name,candidate_role,candidate_email,lead_capture_id,linked_user_id')
    .eq('taster_id', tasterId)
    .maybeSingle()
  if (candidateError) return fail('We could not verify the Taster registration identity.', 502)
  if (!candidate || !candidate.candidate_email || candidate.lead_capture_id !== taster.lead_capture_id ||
      candidate.candidate_name !== taster.name || candidate.candidate_role !== taster.role) {
    return fail('The completed Taster does not match its registered account details. Contact Valoria support.', 403)
  }

  const { data: lead, error: leadError } = await admin.from('lead_captures')
    .select('id,email,external_id,source')
    .eq('id', taster.lead_capture_id)
    .maybeSingle()
  if (leadError) return fail('We could not verify your registration record.', 502)
  const match = /^valu-taster:([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.exec(String(lead?.external_id || ''))
  const email = String(candidate.candidate_email).trim().toLowerCase()
  if (!match || lead?.source !== 'valu_taster_signup' || String(lead.email || '').trim().toLowerCase() !== email) {
    return fail('The registration record cannot be securely matched to an account. Contact Valoria support.', 403)
  }

  const { data: authData, error: authError } = await admin.auth.admin.getUserById(match[1])
  const user = authData?.user
  if (authError || !user || String(user.email || '').trim().toLowerCase() !== email) {
    return fail('The registered Valoria account could not be verified.', 403)
  }
  if (taster.user_id && taster.user_id !== user.id) {
    return fail('This completed Taster is already linked to another account. Contact Valoria support.', 409)
  }
  if (candidate.linked_user_id && candidate.linked_user_id !== user.id) {
    return fail('The Taster identity evidence is already linked to another account. Contact Valoria support.', 409)
  }
  if (user.email_confirmed_at) {
    return NextResponse.json({ already_confirmed: true, email }, { headers: { 'Cache-Control': 'no-store' } })
  }

  const emailKey = createHash('sha256').update(email).digest('hex')
  try {
    const limited = await fetch(`${url}/rest/v1/rpc/consume_rate_limit`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_rate_key: `valu-taster-confirm-email:${emailKey}`, p_limit: 3, p_window_seconds: 3600 }),
      cache: 'no-store',
    })
    if (!limited.ok) throw new Error(`rate-limit:${limited.status}`)
    const result = await limited.json()
    const limit = Array.isArray(result) ? result[0] : result
    if (!limit?.allowed) {
      return NextResponse.json({ error: 'Too many confirmation emails have been requested for this address. Please try again later.' }, {
        status: 429,
        headers: { 'Cache-Control': 'no-store', 'Retry-After': String(limit?.retry_after_seconds || 3600) },
      })
    }
  } catch (error) {
    console.error('VALU email confirmation rate limiter failed:', error?.message || error)
    return fail('Confirmation is temporarily unavailable. Please try again shortly.', 503)
  }

  const redirect = new URL('/auth/callback', siteOrigin)
  redirect.searchParams.set('pending_taster_id', tasterId)
  let generatedLink
  try {
    const generated = await fetch(`${url}/auth/v1/admin/generate_link`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'signup', email, redirect_to: redirect.toString() }),
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    })
    const payload = await generated.json().catch(() => ({}))
    generatedLink = payload?.action_link || payload?.properties?.action_link
    if (!generated.ok || !generatedLink) {
      console.error('VALU confirmation link generation failed:', { status: generated.status, code: payload?.code || payload?.error_code || 'unknown' })
      return fail('Your confirmation link could not be prepared right now. Please retry shortly.', 503)
    }
  } catch (error) {
    console.error('VALU confirmation link generation failed:', error?.message || error)
    return fail('Your confirmation link could not be prepared right now. Please retry shortly.', 503)
  }

  let actionUrl
  try {
    actionUrl = new URL(generatedLink)
    const expectedSupabaseOrigin = new URL(url).origin
    const redirectTo = actionUrl.searchParams.get('redirect_to')
    if (actionUrl.protocol !== 'https:' || actionUrl.origin !== expectedSupabaseOrigin ||
        !redirectTo || new URL(redirectTo).origin !== siteOrigin) {
      return fail('The confirmation link could not be validated. Please retry shortly.', 502)
    }
  } catch {
    return fail('The confirmation link could not be validated. Please retry shortly.', 502)
  }

  const idempotencyKey = `valu-taster-confirm-${tasterId}-${Math.floor(Date.now() / 3600000)}`
  try {
    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        from: 'Valoria Institute <info@valoriainstitute.com>',
        to: [email],
        subject: 'Confirm your Valoria Institute account',
        html: confirmationEmailHtml(generatedLink),
        text: confirmationEmailText(generatedLink),
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(12000),
    })
    const payload = await sent.json().catch(() => ({}))
    if (!sent.ok) {
      console.error('VALU confirmation email delivery failed:', { status: sent.status, code: payload?.name || payload?.code || 'resend_error' })
      if (sent.status === 429) {
        return fail('Too many confirmation emails have been requested. Please try again later.', 429, {
          'Retry-After': sent.headers.get('retry-after') || '3600',
        })
      }
      return fail('Your confirmation email could not be sent right now. Please retry shortly.', 503)
    }
    console.info('VALU confirmation email accepted by Resend:', { id: payload?.id || 'accepted', taster_id: tasterId })
  } catch (error) {
    console.error('VALU confirmation email delivery failed:', error?.message || error)
    return fail('Your confirmation email could not be sent right now. Please retry shortly.', 503)
  }

  return NextResponse.json({ sent: true, email }, { headers: { 'Cache-Control': 'no-store' } })
}
