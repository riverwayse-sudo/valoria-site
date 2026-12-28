'use strict'

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

// GET handlers that intentionally perform writes. Keep this list executable and
// verify it against the route tree in the regression suite.
const GET_WRITE_PATHS = [
  '/api/cron/event-registration-sync',
  '/api/cron/valu-reminders',
  '/api/journey',
  '/api/journey/state',
  '/api/journey/value-activation',
  '/api/opportunities/messages',
  '/api/valu-handoff',
  '/journey/continue',
]

function supabaseProjectRef(value) {
  if (typeof value !== 'string' || !value) return null
  try {
    const host = new URL(value).hostname
    const match = host.match(/^([a-z0-9]{20})\\.supabase\\.(?:co|in)$/)
    return match ? match[1] : null
  } catch {
    return null
  }
}

function normalize(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

function decideWriteAllowed(env = process.env) {
  const runtime = normalize(env.VALU_RUNTIME_ENV)
  const target = supabaseProjectRef(env.NEXT_PUBLIC_SUPABASE_URL || env.SUPABASE_URL)
  const production = normalize(env.VALU_PRODUCTION_SUPABASE_PROJECT_REF)
  const staging = normalize(env.VALU_STAGING_SUPABASE_PROJECT_REF)
  const expected = normalize(env.VALU_EXPECTED_SUPABASE_PROJECT_REF)

  if (!production) return { allowed: false, reason: 'Production Supabase project is not declared.' }
  if (!target) return { allowed: false, reason: 'Runtime Supabase URL does not identify a valid project.' }

  if (runtime === 'production') {
    if (expected !== production) return { allowed: false, reason: 'Production runtime does not declare the production project as its expected target.' }
    if (target !== production) return { allowed: false, reason: 'Production runtime Supabase target does not match the declared production project.' }
    return { allowed: true, reason: 'production project verified' }
  }

  if (runtime === 'staging') {
    if (!staging || staging === production || expected !== staging) {
      return { allowed: false, reason: 'Staging runtime does not declare a distinct staging project as its expected target.' }
    }
    if (target !== staging) return { allowed: false, reason: 'Staging runtime Supabase target does not match the declared staging project.' }
    return { allowed: true, reason: 'staging project verified' }
  }

  if (!runtime && env.VALU_ALLOW_LOCAL_PRIVILEGED_WRITES === 'true') {
    if (!staging || staging === production || expected !== staging || target !== staging) {
      return { allowed: false, reason: 'Local privileged writes require the declared staging project and an explicit opt-in.' }
    }
    return { allowed: true, reason: 'local staging project explicitly enabled' }
  }

  return { allowed: false, reason: 'Unrecognized or non-write-enabled runtime; privileged writes are disabled.' }
}

function isWritingGet(pathname) {
  return GET_WRITE_PATHS.some(path => pathname === path || pathname.startsWith(path + '/'))
}

function blockedWrite(request, env = process.env) {
  const method = String(request?.method || 'GET').toUpperCase()
  const pathname = request?.nextUrl?.pathname || new URL(request.url).pathname
  const writes = MUTATING_METHODS.has(method) || (method === 'GET' && isWritingGet(pathname))
  if (!writes) return null

  const decision = decideWriteAllowed(env)
  if (decision.allowed) return null
  return {
    status: 503,
    body: { error: 'This operation is temporarily unavailable in the current environment.' },
    reason: decision.reason,
  }
}

module.exports = { GET_WRITE_PATHS, blockedWrite, decideWriteAllowed, isWritingGet, supabaseProjectRef }
