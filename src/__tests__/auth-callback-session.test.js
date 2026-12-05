const fs = require('fs')
const path = require('path')

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')

describe('canonical email-confirmation callback session', () => {
  test('exchanges an authorization code before trusting a browser session', () => {
    const callback = read('app/auth/callback/page.jsx')
    const exchange = callback.indexOf('supabase.auth.exchangeCodeForSession(code)')
    const session = callback.indexOf('supabase.auth.getSession()')
    expect(exchange).toBeGreaterThanOrEqual(0)
    expect(session).toBeGreaterThan(exchange)
    expect(callback).toContain('if (!session?.access_token)')
    expect(callback).toContain('supabase.auth.getUser()')
  })

  test('does not link the completed Taster until a verified authenticated session exists', () => {
    const callback = read('app/auth/callback/page.jsx')
    const sessionGuard = callback.indexOf("if (!session?.access_token)")
    const linkCall = callback.indexOf("fetch('/api/link-taster'")
    expect(sessionGuard).toBeGreaterThanOrEqual(0)
    expect(linkCall).toBeGreaterThan(sessionGuard)
    expect(callback).toContain('Authorization: `Bearer ${session.access_token}`')
    expect(callback).toContain("router.replace('/dashboard?welcome=profile')")
  })

  test('surfaces a recoverable message when the secure session is not created', () => {
    const callback = read('app/auth/callback/page.jsx')
    expect(callback).toContain('a secure session was not created')
    expect(callback).toContain('request a fresh confirmation email')
    expect(callback).toContain('CONTINUE TO ACCOUNT SUPPORT')
  })

  test('confirmation token verification remains a POST-only server operation', () => {
    const route = read('app/auth/confirm/route.js')
    const getHandler = route.split('export async function POST')[0]
    expect(getHandler).not.toContain('verifyOtp')
    expect(route).toContain('supabase.auth.verifyOtp')
    expect(route).toContain('response.cookies.set(name, value, options)')
  })
})
