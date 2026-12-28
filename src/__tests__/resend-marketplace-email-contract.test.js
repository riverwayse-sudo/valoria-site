const fs = require('fs')
const path = require('path')

const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

describe('Valoria transactional email provider contract', () => {
  const routePaths = [
    'src/app/api/enquiries/route.js',
    'src/app/api/admin/introduce/route.js',
    'src/app/api/welcome-email/route.js',
    'src/app/api/waitlist/route.js',
  ]

  test('core marketplace and onboarding sends use Resend, not Brevo', () => {
    for (const file of routePaths) {
      const source = read(file)
      expect(source).toContain('sendResendEmail')
      expect(source).not.toContain('BREVO_API_KEY')
      expect(source).toContain('text:')
    }
  })

  test('marketplace notifications use stable idempotency keys', () => {
    const enquiries = read('src/app/api/enquiries/route.js')
    const introductions = read('src/app/api/admin/introduce/route.js')
    expect(enquiries).toContain('valoria/enquiry/\\u0024{enquiryId}/admin')
    expect(enquiries).toContain('valoria/enquiry/\\u0024{enquiryId}/buyer')
    expect(enquiries).toContain('valoria/enquiry/\\u0024{enquiryId}/professional')
    expect(introductions).toContain('valoria/introduction/\\u0024{enquiryId}/buyer')
    expect(introductions).toContain('valoria/introduction/\\u0024{enquiryId}/professional')
  })

  test('public welcome emails are rate-limited and waitlist links use configured HTTPS origin', () => {
    const welcome = read('src/app/api/welcome-email/route.js')
    const waitlist = read('src/app/api/waitlist/route.js')
    expect(welcome).toContain('welcome-email:ip:')
    expect(welcome).toContain('welcome-email:email:')
    expect(waitlist).toContain('const siteOrigin = getSiteOrigin()')
    expect(waitlist).not.toContain('new URL(request.url).origin')
  })

  test('already-introduced enquiries do not send duplicate introduction emails', () => {
    const introductions = read('src/app/api/admin/introduce/route.js')
    const guard = introductions.indexOf("if (enquiry.status === 'introduced')")
    const send = introductions.indexOf('sendResendEmail(')
    expect(guard).toBeGreaterThan(-1)
    expect(send).toBeGreaterThan(guard)
  })

  test('an enquiry is marked introduced only after both emails are accepted', () => {
    const introductions = read('src/app/api/admin/introduce/route.js')
    const gate = introductions.indexOf('if (!buyerSent.ok || !profSent.ok)')
    const statusUpdate = introductions.indexOf("update({ status: 'introduced' })")
    expect(gate).toBeGreaterThan(-1)
    expect(statusUpdate).toBeGreaterThan(gate)
  })

  test('transactional email HTML uses the Valoria Raleway typeface', () => {
    for (const file of routePaths) {
      expect(read(file)).toContain("font-family:'Raleway',sans-serif")
    }
  })
})


describe('secure VALU report trigger hand-off', () => {
  test('report token is released only after the authenticated assessment link is verified', () => {
    const link = read('src/app/api/link-assessment/route.js')
    expect(link).toContain(".select('id,user_id,email,completed_at,report_token')")
    expect(link).toContain('report_token: assessment.report_token || null')
    expect(link.indexOf('linked?.user_id !== user.id')).toBeLessThan(link.indexOf('report_token: assessment.report_token || null'))
  })

  test('login does not trigger report generation before authentication and linking', () => {
    const login = read('src/app/login/page.jsx')
    expect(login).not.toContain('body: JSON.stringify({ identity_hash: identityHash })')
    expect(login).toContain('body: JSON.stringify({ report_token: linkData.report_token })')
    expect(login.indexOf('if (!linkRes.ok)')).toBeLessThan(login.indexOf('body: JSON.stringify({ report_token: linkData.report_token })'))
  })

  test('pending assessment identity is retained when authenticated linking fails', () => {
    const login = read('src/app/login/page.jsx')
    const handoff = login.slice(
      login.indexOf("const pendingIdentityHash = sessionStorage.getItem('pending_identity_hash')"),
      login.indexOf('// Recover any legacy taster records')
    )
    const failedLink = handoff.indexOf('if (!linkRes.ok)')
    const clearPendingIdentity = handoff.indexOf("sessionStorage.removeItem('pending_identity_hash')")
    expect(failedLink).toBeGreaterThan(-1)
    expect(clearPendingIdentity).toBeGreaterThan(failedLink)
  })

  test('report relay validates an opaque token and forwards the token expected by the assessment API', () => {
    const relay = read('src/app/api/trigger-report/route.js')
    expect(relay).toContain('REPORT_TOKEN_PATTERN')
    expect(relay).toContain('getValuAssessmentOrigin(process.env)')
    expect(relay).toContain('JSON.stringify({ report_token })')
    expect(relay).not.toContain('identity_hash')
    expect(relay).toContain("new URL(origin).origin !== new URL(request.url).origin")
  })
})

// Staging-trigger marker only: keeps the report hand-off acceptance run isolated.
