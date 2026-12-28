'use strict'

const guard = require('../lib/environment-guard.js')

const PROD = 'sbkgpisgkuhbalsxqkdr'
const STAGE = 'yccxgjdqworgcbircnvn'

function config(overrides = {}) {
  return {
    VALU_RUNTIME_ENV: 'production',
    VALU_EXPECTED_SUPABASE_PROJECT_REF: PROD,
    VALU_PRODUCTION_SUPABASE_PROJECT_REF: PROD,
    VALU_STAGING_SUPABASE_PROJECT_REF: STAGE,
    NEXT_PUBLIC_SUPABASE_URL: `https://${PROD}.supabase.co`,
    ...overrides,
  }
}

describe('Cloudflare environment write guard', () => {
  test('allows production only when runtime, expected ref and URL all identify production', () => {
    expect(guard.decideWriteAllowed(config()).allowed).toBe(true)
  })

  test('allows staging only when runtime and URL identify the distinct staging project', () => {
    expect(guard.decideWriteAllowed(config({
      VALU_RUNTIME_ENV: 'staging',
      VALU_EXPECTED_SUPABASE_PROJECT_REF: STAGE,
      NEXT_PUBLIC_SUPABASE_URL: `https://${STAGE}.supabase.co`,
    })).allowed).toBe(true)
  })

  test.each([
    ['unknown runtime', { VALU_RUNTIME_ENV: 'preview' }],
    ['missing production declaration', { VALU_PRODUCTION_SUPABASE_PROJECT_REF: '' }],
    ['production URL mismatch', { NEXT_PUBLIC_SUPABASE_URL: `https://${STAGE}.supabase.co` }],
    ['staging points at production', {
      VALU_RUNTIME_ENV: 'staging',
      VALU_EXPECTED_SUPABASE_PROJECT_REF: PROD,
      NEXT_PUBLIC_SUPABASE_URL: `https://${PROD}.supabase.co`,
    }],
    ['staging URL mismatch', {
      VALU_RUNTIME_ENV: 'staging',
      VALU_EXPECTED_SUPABASE_PROJECT_REF: STAGE,
      NEXT_PUBLIC_SUPABASE_URL: `https://${PROD}.supabase.co`,
    }],
    ['unidentified runtime', { VALU_RUNTIME_ENV: '' }],
  ])('refuses %s', (_label, overrides) => {
    expect(guard.decideWriteAllowed(config(overrides)).allowed).toBe(false)
  })

  test('local writes require explicit opt-in and the staging database', () => {
    const local = config({
      VALU_RUNTIME_ENV: '',
      VALU_EXPECTED_SUPABASE_PROJECT_REF: STAGE,
      NEXT_PUBLIC_SUPABASE_URL: `https://${STAGE}.supabase.co`,
      VALU_ALLOW_LOCAL_PRIVILEGED_WRITES: 'true',
    })
    expect(guard.decideWriteAllowed(local).allowed).toBe(true)
    expect(guard.decideWriteAllowed({ ...local, VALU_ALLOW_LOCAL_PRIVILEGED_WRITES: 'false' }).allowed).toBe(false)
  })

  test('blocks mutations before API bypasses and blocks known writing GET routes', () => {
    const refusal = guard.blockedWrite({ method: 'POST', url: 'https://valoriainstitute.com/api/submit-taster', nextUrl: { pathname: '/api/submit-taster' } }, config({ VALU_RUNTIME_ENV: 'staging' }))
    expect(refusal.status).toBe(503)
    expect(guard.blockedWrite({ method: 'GET', url: 'https://valoriainstitute.com/api/journey', nextUrl: { pathname: '/api/journey' } }, config({ VALU_RUNTIME_ENV: 'staging' })).status).toBe(503)
    expect(guard.blockedWrite({ method: 'GET', url: 'https://valoriainstitute.com/marketplace', nextUrl: { pathname: '/marketplace' } }, config())).toBeNull()
  })

  test('guarded refusals do not disclose project refs or configuration values', () => {
    const refusal = guard.blockedWrite({ method: 'POST', url: 'https://valoriainstitute.com/api/submit-taster', nextUrl: { pathname: '/api/submit-taster' } }, config({ VALU_RUNTIME_ENV: 'preview' }))
    expect(JSON.stringify(refusal.body)).not.toContain(PROD)
    expect(JSON.stringify(refusal.body)).not.toContain(STAGE)
    expect(refusal.reason).toBeTruthy()
  })
})
