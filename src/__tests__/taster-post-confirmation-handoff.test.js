const fs = require('fs')
const path = require('path')

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')

describe('post-Taster confirmation handoff', () => {
  test('already-confirmed retry preserves the completed Taster through sign-in', () => {
    const confirmation = read('app/valu/confirm-taster/page.jsx')
    expect(confirmation).toContain('pending_taster_id=${encodeURIComponent(tasterId)}')
    expect(confirmation).toContain('returnTo=%2Fdashboard')
  })

  test('post-Taster email confirmation is presented as an on-platform modal with a resend action', () => {
    const confirmation = read('app/valu/confirm-taster/page.jsx')
    const completeRoute = read('app/api/valu-taster/complete/route.js')
    expect(confirmation).toContain('role="dialog"')
    expect(confirmation).toContain('aria-modal="true"')
    expect(confirmation).toContain('One confirmation.')
    expect(confirmation).toContain('RESEND CONFIRMATION EMAIL')
    expect(confirmation).toContain("fetch('/api/valu-taster/complete'")
    expect(confirmation).toContain('data.email')
    expect(completeRoute).toContain('auth/v1/admin/generate_link')
    expect(completeRoute).toContain('redirect_to: redirect.toString()')
    expect(completeRoute).toContain('process.env.RESEND_API_KEY')
    expect(completeRoute).toContain('https://api.resend.com/emails')
    expect(completeRoute).toContain('Idempotency-Key')
    expect(completeRoute).toContain('return NextResponse.json({ sent: true, email }')
    expect(completeRoute).toContain('return NextResponse.json({ already_confirmed: true, email }')
  })

  test('login consumes the pending Taster after verifying the account session', () => {
    const login = read('app/login/page.jsx')
    expect(login).toContain("params.get('pending_taster_id')")
    expect(login).toContain("localStorage.setItem('pending_taster_id', pendingTasterId)")
    expect(login).toContain("fetch('/api/link-taster'")
    expect(login).toContain('Authorization: `Bearer ${session.access_token}`')
  })
})
