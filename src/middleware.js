import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { normalizeSupabaseProjectUrl } from '@/lib/supabase-url'
import environmentGuard from './lib/environment-guard.js'

const configuredSBUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const SB_URL = configuredSBUrl ? normalizeSupabaseProjectUrl(configuredSBUrl) : null
//
const SB_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export async function middleware(request) {
  const { pathname } = request.nextUrl

  // This must run before the /api bypass: mutating API routes and known GET
  // handlers that write are still subject to the environment/database contract.
  const refusal = environmentGuard.blockedWrite(request)
  if (refusal) {
    console.error('[valoria-environment-guard]', refusal.reason)
    return NextResponse.json(refusal.body, { status: refusal.status, headers: { 'Cache-Control': 'no-store' } })
  }

  if (pathname.startsWith('/_next') || pathname.startsWith('/api') || pathname === '/favicon.ico' || pathname.match(/\.(png|jpg|jpeg|svg|ico|webp|woff|woff2|ttf)$/)) return NextResponse.next()
  if (!SB_URL || !SB_ANON_KEY) {
    // Admin surfaces must fail closed when their authentication verifier is
    // unavailable. Public pages remain renderable in a deliberately
    // unconfigured preview, but protected admin routes never bypass the gate.
    if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
      const unavailableUrl = new URL('/admin/login', request.url)
      unavailableUrl.searchParams.set('error', 'auth_unavailable')
      return NextResponse.redirect(unavailableUrl)
    }
    return NextResponse.next()
  }

  let response = NextResponse.next({ request: { headers: request.headers } })
  const supabase = createServerClient(SB_URL, SB_ANON_KEY, {
    cookies: {
      getAll() { return request.cookies.getAll() },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value)
          response.cookies.set(name, value, options)
        })
      },
    },
  })

  const { data: { user } } = await supabase.auth.getUser()

  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    const loginUrl = new URL('/admin/login', request.url)
    if (!user) return NextResponse.redirect(loginUrl)
    try {
      const { data: admin, error } = await supabase.from('admin_users').select('id').eq('id', user.id).maybeSingle()
      if (error || !admin) {
        const unauthorizedUrl = new URL('/admin/login', request.url)
        unauthorizedUrl.searchParams.set('error', 'unauthorized')
        return NextResponse.redirect(unauthorizedUrl)
      }
    } catch {
      const errorUrl = new URL('/admin/login', request.url)
      errorUrl.searchParams.set('error', 'authorization')
      return NextResponse.redirect(errorUrl)
    }
    return response
  }

  // Progressive onboarding: an authenticated professional can enter the
  // dashboard with a starter profile. Full profile completion is no longer
  // the price of admission; marketplace eligibility remains governed
  // separately by capability/evidence/admin rules.
  const privateProfileRoute = pathname === '/profile/edit' || pathname.startsWith('/profile/edit/')
  if (user && privateProfileRoute && !pathname.startsWith('/profile/setup') && !pathname.startsWith('/profile/onboarding')) {
    try {
      const { data: buyerProfile } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle()
      if (buyerProfile) return response

      const { data: profile } = await supabase
        .from('professional_profiles')
        .select('profile_complete, display_name, headline, bio, active_tracks, industry, username, phone, current_job_title')
        .eq('id', user.id)
        .maybeSingle()

      if (!profile || !profile.profile_complete) {
        const missing = !profile
          ? ['display_name', 'headline', 'bio', 'active_tracks', 'industry', 'username', 'phone', 'current_job_title']
          : ['display_name', 'headline', 'bio', 'industry', 'username', 'phone', 'current_job_title'].filter(field => !profile[field]).concat(!profile.active_tracks?.length ? ['active_tracks'] : [])
        const redirectUrl = new URL('/profile/setup', request.url)
        if (missing.length) redirectUrl.searchParams.set('incomplete', missing.join(','))
        return NextResponse.redirect(redirectUrl)
      }
    } catch {
      // Do not turn a transient profile lookup failure into a site-wide lockout.
    }
  }

  return response
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
