// Same-origin relay for the public, opaque-token report trigger.
// The token is returned only by the authenticated assessment-linking route.
const REPORT_TOKEN_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function POST(request) {
  let body
  try {
    body = await request.json()
  } catch {
    return Response.json({ ok: false, error: 'Invalid request body' }, { status: 400 })
  }

  const report_token = body?.report_token
  if (typeof report_token !== 'string' || !REPORT_TOKEN_PATTERN.test(report_token)) {
    return Response.json({ ok: false, error: 'A valid report token is required.' }, { status: 400 })
  }

  // Reject cross-origin browser requests. Requests without Origin remain
  // supported for trusted same-origin server-side callers.
  const origin = request.headers.get('origin')
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return Response.json({ ok: false, error: 'Origin not allowed.' }, { status: 403 })
      }
    } catch {
      return Response.json({ ok: false, error: 'Origin not allowed.' }, { status: 403 })
    }
  }

  const configuredOrigin = process.env.VALU_ASSESSMENT_ORIGIN || process.env.NEXT_PUBLIC_VALU_ASSESSMENT_ORIGIN
  if (!configuredOrigin) {
    return Response.json({ ok: false, error: 'The assessment service is not configured for this environment.' }, { status: 503 })
  }

  let assessmentOrigin
  try {
    assessmentOrigin = new URL(configuredOrigin).origin
    if (!['https:'].includes(new URL(assessmentOrigin).protocol)) throw new Error('HTTPS required')
  } catch {
    return Response.json({ ok: false, error: 'The assessment service origin is invalid.' }, { status: 503 })
  }

  try {
    const res = await fetch(`${assessmentOrigin}/api/generate-and-send-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ report_token }),
      cache: 'no-store',
    })
    const data = await res.json().catch(() => null)
    return Response.json({ ok: res.ok, upstream: data }, {
      status: res.ok ? 200 : (res.status === 429 ? 429 : 502),
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    return Response.json({ ok: false, error: 'Could not reach the assessment service.' }, { status: 502 })
  }
}
