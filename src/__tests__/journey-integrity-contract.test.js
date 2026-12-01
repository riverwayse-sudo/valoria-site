const fs = require('fs')
const path = require('path')
const { deriveJourneyState } = require('../lib/journey-state')

function read(relative) {
  return fs.readFileSync(path.join(process.cwd(), relative), 'utf8')
}

describe('journey integrity contract', () => {
  test('profile completeness remains true when the full VALU assessment is expired', () => {
    const state = deriveJourneyState({
      journey: { journey_stage: 'profile_complete', progress_percent: 78 },
      assessment: {
        completed_at: '2026-01-01T00:00:00.000Z',
        expires_at: '2026-02-01T00:00:00.000Z',
        total_score: 62,
        report_status: 'READY',
        ai_report: { summary: 'Assessment summary' },
      },
      activation: { status: 'activated' },
      profile: {
        profile_complete: true,
        display_name: 'Test Professional',
        current_job_title: 'Consultant',
        headline: 'Consultant',
        bio: 'Professional profile summary',
        industry: 'Consulting',
        username: 'test-professional',
        phone: '+2348000000000',
        location: 'Lagos',
        languages: ['English'],
        active_tracks: ['candidate'],
        cv_url: null,
      },
      capabilities: [{
        is_active: true,
        eligible_for_listing: true,
        eligibility_status: 'listed',
        missing_requirements: [],
      }],
    })

    expect(state.profile.complete).toBe(true)
    expect(state.assessment.current).toBe(false)
    expect(state.eligibility.complete).toBe(false)
    expect(state.eligibility.missing).toContain('Your CV')
    expect(state.eligibility.missing).toContain('A current full VALU Index')
    expect(state.marketplace.capabilities).toEqual([])
  })

  test('profile completeness does not require an uploaded photo or CV', () => {
    const state = deriveJourneyState({
      assessment: { completed_at: new Date().toISOString(), expires_at: null, report_status: 'READY' },
      activation: { status: 'activated' },
      profile: {
        profile_complete: true,
        display_name: 'Test Professional',
        current_job_title: 'Consultant',
        headline: 'Consultant',
        bio: 'Professional profile summary',
        industry: 'Consulting',
        username: 'test-professional',
        phone: '+2348000000000',
        location: 'Lagos',
        languages: ['English'],
        active_tracks: ['candidate'],
        photo_url: null,
        cv_url: null,
      },
    })

    expect(state.profile.complete).toBe(true)
    expect(state.profile.missing).toEqual([])
    expect(state.eligibility.missing).toContain('Your CV')
  })
 // UX simplification coverage + dashboard web
  test('journey state fails loudly when required database reads fail', () => {
    const source = read('src/app/api/journey/state/route.js')
    expect(source).toContain('query_errors')
    expect(source).toContain('status: 502')
    expect(source).toContain("require('@/lib/journey-state')")
  })

  test('journey diagnostics exists and requires authentication', () => {
    const source = read('src/app/api/journey/diagnostics/route.js')
    expect(source).toContain("Authentication required.")
    expect(source).toContain('invariant_failures')
    expect(source).toContain('all_required_reads_verified')
  })


  test('admin Taster-link application requires a verified same-owner review and writes an audit trail', () => {
    const route = read('src/app/api/admin/reconciliation/apply-taster-link/route.js')
    const page = read('src/app/admin/reconciliation/page.jsx')
    expect(page).toContain('/api/admin/reconciliation/apply-taster-link')
    expect(route).toContain("adminAuth.authorizeAdmin(request, supabase)")
    expect(route).toContain("from('identity_reconciliation_reviews')")
    expect(route).toContain("review.decision!=='verified_match'")
    expect(route).toContain("review.candidate_record_type!=='taster'")
    expect(route).toContain('review.candidate_record_id!==tasterId')
    expect(route).toContain('a.user_id!==t.user_id')
    expect(route).toContain('!a.completed_at')
    expect(route).toContain('!t.completed_at')
    expect(route).toContain(".is('taster_id',null)")
    expect(route).toContain("from('platform_audit_events')")
    expect(route).toContain('refresh_professional_journey')
    expect(route).not.toContain('.update({ user_id:')
  })


  test('reconciliation review queue closes a Taster link only after same-owner persistence and audit', () => {
    const route = read('src/app/api/admin/reconciliation/reviews/route.js')
    expect(route).toContain("from('platform_audit_events')")
    expect(route).toContain("row.after_state?.taster_id")
    expect(route).toContain('assessment.user_id===taster.user_id')
    expect(route).toContain('hasAudit')
    expect(route).not.toContain('norm(assessment.name)===norm(taster.name)')
  })


  test('unreviewed automated matches cannot apply account or Taster identity links', () => {
    const claim = read('src/app/api/admin/reconciliation/claim/route.js')
    const applyTasterLink = read('src/app/api/admin/reconciliation/apply-taster-link/route.js')
    const applyTasterOwner = read('src/app/api/admin/reconciliation/apply-taster-owner/route.js')
    const page = read('src/app/admin/reconciliation/page.jsx')
    expect(claim).toContain('!review.reviewed_by')
    expect(applyTasterLink).toContain('!review.reviewed_by')
    expect(applyTasterOwner).toContain('!review.reviewed_by')
    expect(page).toContain('review.reviewed_by&&review.decision')
  })


  test('automated verified-match suggestions are visibly held for human review', () => {
    const route = read('src/app/api/admin/reconciliation/reviews/route.js')
    const page = read('src/app/admin/reconciliation/page.jsx')
    expect(route).toContain("review.application_state='awaiting_human_review'")
    expect(route).toContain("review.reviewed_by&&review.source_record_type")
    expect(page).toContain('AUTOMATED SUGGESTION — HUMAN REVIEW REQUIRED')
  })


  test('unreviewed decisions cannot close reconciliation queues', () => {
    const route = read('src/app/api/admin/reconciliation/reviews/route.js')
    const page = read('src/app/admin/reconciliation/page.jsx')
    expect(route).toContain("if(!review.reviewed_by) review.application_state='awaiting_human_review'")
    expect(page).toContain("review&&review.reviewed_by&&review.decision==='resolved_no_link'")
    expect(page).toContain("review&&review.reviewed_by&&(review.decision==='resolved_no_link'||review.application_state==='applied')")
    expect(page).toContain("r.reviewed_by||'Not human-reviewed'")
  })

  test('historical assessment claim verifies every critical persistence step', () => {
    const source = read('src/app/api/assessment/claim/route.js')
    expect(source).toContain('verifyError')
    expect(source).toContain('verifyTaster')
    expect(source).toContain('identityError')
    expect(source).toContain('journeyError')
    expect(source).toContain('auditError')
  })

  test('legacy taster claim retries partial writes and appends audit decisions without overwriting history', () => {
    const source = read('src/app/api/claim-taster/route.js')
    expect(source).toContain("'account_linked'")
    expect(source).toContain("candidate.linked_user_id !== user.id")
    expect(source).toContain("order('created_at', { ascending: false })")
    expect(source).toContain("from('identity_reconciliation_reviews').insert({")
    expect(source).not.toContain('.update(reviewData)')
    expect(source).toContain('processed.length')
    expect(source).toContain('refresh_professional_journey')
    expect(source).toContain('sync_professional_listing_status')
  })

  test('full VALU launch is a one-time dashboard-only handoff', () => {
    const handoff = read('src/app/api/valu-handoff/route.js')
    const continuation = read('src/app/journey/continue/route.js')
    expect(handoff).toContain('HANDOFF_TTL_SECONDS = 60')
    expect(handoff).toContain("createHash('sha256')")
    expect(handoff).toContain("entry_point: 'dashboard_assessment'")
    expect(handoff).toContain("source: 'authenticated_dashboard'")
    expect(handoff).toContain('destination.hash')
    expect(handoff).toContain('export async function POST')
    expect(handoff).toContain(".eq('user_id', user.id)")
    expect(continuation).toContain("stage === 'assess'")
    expect(continuation).toContain("return NextResponse.redirect(new URL('/assessment/continue', request.url))")
    expect(continuation).not.toContain('createValuHandoffToken')
    expect(continuation).toContain('hasLegacyAssessmentParams')
  })

  test('login returns authenticated participants to the dashboard without a bridge interstitial', () => {
    const login = read('src/app/login/page.jsx')
    expect(login).toContain('window.location.href = target')
    expect(login).not.toContain('/assessment/bridge')
    expect(login).toContain("pending_taster_id")
    expect(login).not.toContain('launchAssessmentIfRequested')
    expect(login).not.toContain("fetch('/api/valu-handoff'")
  })

  test('assessment reminder emails return participants to login and dashboard only', () => {
    const source = read('src/app/api/cron/valu-reminders/route.js')
    expect(source).toContain("https://valoriainstitute.com/login?returnTo=%2Fdashboard")
    expect(source).toContain('RETURN TO YOUR DASHBOARD')
    expect(source).toContain('Sign in to your account')
    expect(source).not.toContain("from('valoria_reentry_links').insert")
    expect(source).not.toContain('CONTINUE TO QUESTION 10')
    expect(source).not.toContain('pending_taster_id')
    expect(source).not.toContain('taster_id=')
    expect(source).toContain('email_confirmed_at')
  })

  test('professional account creation links the saved taster and returns signed-in users to the dashboard', () => {
    const source = read('src/app/professional-signup/page.jsx')
    expect(source).toContain('continueSignedInUser')
    expect(source).toContain("window.location.replace('/dashboard?welcome=profile')")
    expect(source).toContain("localStorage.removeItem('pending_taster_id')")
    expect(source).toContain('TASTER SAVED')
    expect(source).toContain('CREATE ACCOUNT')
    expect(source).not.toContain('Question 10')
    expect(source).not.toContain('/valu/assessment/?full=1&taster_id=')
  })
  test('signup and resend use confirmation links while preserving the saved Taster callback handoff', () => {
    const source = read('src/app/professional-signup/page.jsx')
    expect(source).toContain('emailRedirectTo')
    expect(source).toContain("type:'signup'")
    expect(source).toContain("type:'signup'")
    expect(source).toContain('/auth/callback?pending_taster_id=')
    expect(source).toContain("localStorage.setItem('pending_taster_id',tasterId)")
  })

  test('email confirmation links the saved taster and returns the participant to the dashboard', () => {
    const callback = read('src/app/auth/callback/page.jsx')
    const dashboard = read('src/app/dashboard/page.jsx')
    const handoff = read('src/app/api/valu-handoff/route.js')
    expect(callback).toContain('/api/link-taster')
    expect(callback).toContain("router.replace('/dashboard?welcome=profile')")
    expect(dashboard).toContain('DashboardAssessmentHandover')
    expect(dashboard).toContain('assessmentAccess?.can_continue')
    expect(dashboard).toContain('AssessmentStartLink')
    expect(dashboard).not.toMatch(/Question\s+\d+|58-question/i)
    expect(handoff).toContain("entry_point: 'dashboard_assessment'")
    expect(handoff).toContain(".eq('user_id', user.id)")
  })
  test('production Full VALU handoffs always use the branded assessment hostname', () => {
    const { getValuAssessmentOrigin } = require('../lib/valu-origin')
    expect(getValuAssessmentOrigin({
      CF_WORKERS: '1',
      CF_WORKERS_PREVIEW: '0',
      VALU_UPSTREAM_ORIGIN: 'https://valoria-assessment.riverwayse.workers.dev',
    })).toBe('https://assessment.valoriainstitute.com')
    expect(getValuAssessmentOrigin({
      VERCEL_ENV: 'production',
      VALU_UPSTREAM_ORIGIN: 'https://valoria-assessment.riverwayse.workers.dev',
    })).toBe('https://assessment.valoriainstitute.com')
    expect(getValuAssessmentOrigin({
      CF_WORKERS: '1',
      CF_WORKERS_PREVIEW: '1',
      VALU_PREVIEW_ASSESSMENT_ORIGIN: 'https://assessment-staging.valoriainstitute.com',
    })).toBe('https://assessment-staging.valoriainstitute.com')
  })

  test('assessment origin is environment-specific and preview never silently falls back to production', () => {
    const handoff = read('src/app/api/valu-handoff/route.js')
    const config = read('next.config.js')
    const reportTrigger = read('src/app/api/trigger-report/route.js')
    const origin = read('src/lib/valu-origin.js')
    const signup = read('src/app/professional-signup/page.jsx')
    expect(handoff).toContain("from '@/lib/valu-origin'")
    expect(handoff).toContain('getValuAssessmentOrigin(process.env)')
    expect(handoff).toContain('if (!assessmentOrigin)')
    expect(handoff.indexOf('if (!assessmentOrigin)')).toBeLessThan(handoff.indexOf("admin.from('valoria_reentry_links').insert"));
    expect(config).toContain("process.env.VERCEL_ENV === 'preview'")
    expect(config).toContain('if (!valuOrigin) return []')
    expect(reportTrigger).toContain("from '@/lib/valu-origin'")
    expect(reportTrigger).toContain('getValuAssessmentOrigin(process.env)')
    expect(origin).toContain("env.CF_WORKERS === '1'")
    expect(origin).toContain("env.CF_WORKERS_PREVIEW === '1'")
    expect(origin).toContain('VALU_PREVIEW_ASSESSMENT_ORIGIN')
    expect(origin).toContain("url.hostname === 'assessment.valoriainstitute.com'")
    expect(signup).toContain('href="/valu/register/?journey=valu_taster"')
    expect(signup).not.toContain('href="https://assessment.valoriainstitute.com/"')
  })


  test('assessment continuation never accepts email resume tokens or public identity query parameters', () => {
    const continuation = read('src/app/journey/continue/route.js')
    const handoff = read('src/app/api/valu-handoff/route.js')
    expect(continuation).not.toContain("searchParams.get('token')")
    expect(continuation).not.toContain("searchParams.get('taster_id')")
    expect(handoff).not.toContain("searchParams.get('taster_id')")
    expect(handoff).not.toContain("searchParams.get('resume')")
    expect(handoff).toContain("expires_at: expiresAt")
  })

  test('unowned snapshots require exact email evidence and legacy assessments are never auto-linked by name/role', () => {
    const source = read('src/app/api/link-taster/route.js')
    expect(source).toContain('identityCandidate?.candidate_role')
    expect(source).toContain('if (!taster.user_id && (!identityCandidate?.candidate_email')
    expect(source).toContain("assessmentLinkStatus = 'legacy_assessment_requires_review'")
    expect(source).not.toContain("assessmentCandidate = (ownedLegacy || []).find")
    expect(source).toContain(".eq('taster_id', tasterId)")
  })

  test('assessment handoff issuance refuses contact-owner and role conflicts', () => {
    const handoff = read('src/app/api/valu-handoff/route.js')
    const continuation = read('src/app/journey/continue/route.js')
    expect(handoff).toContain('candidate?.linked_user_id && candidate.linked_user_id !== user.id')
    expect(handoff).toContain('candidate?.candidate_email')
    expect(handoff).toContain('candidate?.candidate_role')
    expect(continuation).not.toContain('candidate?.linked_user_id')
    expect(continuation).not.toContain('createValuHandoffToken')
  })

  test('value activation is idempotent and does not silently lose its audit event', () => {
    const source = read('src/app/api/journey/value-activation/route.js')
    expect(source).toContain('alreadyActivated')
    expect(source).toContain('eventError')
    expect(source).toContain('Value activation plan does not exist yet')
  })

  test('opportunity matching does not silently treat database errors as zero matches', () => {
    const source = read('src/app/api/opportunities/matches/route.js')
    expect(source).toContain('query_errors')
    expect(source).toContain('status:502')
  })

  test('opportunity submission removes the created opportunity if submission persistence fails', () => {
    const source = read('src/app/api/opportunities/route.js')
    expect(source).toContain("from('opportunities').delete()")
  })

  test('opportunity application flow has both professional and employer endpoints', () => {
    const apply = read('src/app/api/opportunities/applications/route.js')
    const employer = read('src/app/api/employer/applications/route.js')
    const dashboard = read('src/app/employer/dashboard/page.jsx')
    expect(apply).toContain("from('opportunity_applications')")
    expect(apply).toContain("event_type: 'application'")
    expect(employer).toContain("application_status_changed")
    expect(dashboard).toContain('/api/employer/applications')
  })

  test('production smoke gate covers the canonical public and unauthenticated API surfaces', () => {
    const source = read('scripts/production-smoke.mjs')
    for (const marker of [
      '/test/assessment',
      '/opportunities',
      '/marketplace',
      '/api/journey/state',
      '/api/journey/diagnostics',
      '/api/opportunities/matches',
      '/api/outcomes',
    ]) expect(source).toContain(marker)
  })
  
  test('marketplace directory lanes follow selected professional capabilities, not an unapproved evidence gate', () => {
    const source = read('src/lib/marketplace-data.js')
    const directory = read('src/components/MarketplaceDirectory.jsx')
    expect(source).toContain("const SOURCE = 'marketplace_public_roster'")
    expect(source).toContain('selectedCapabilities')
    expect(directory).toContain('p.selectedCapabilities || p.selected_capabilities || p.capabilities')
    expect(directory).not.toContain('marketplace-capability-visibility.cjs')
  })
test('legacy PRIME color tokens are removed from the active design system', () => {
    const globals = read('src/styles/globals.css')
    const facilitator = read('src/app/facilitators/page.jsx')
    for (const token of ['--teal', '--blue', '--purple', '--amber', '--coral']) {
      expect(globals).not.toContain(token)
    }
    expect(facilitator).not.toContain('COLORS.teal')
    expect(facilitator).not.toContain('#1D9E75')
  })

  test('opportunity detail declares every state value used by the application loop', () => {
    const source = read('src/app/opportunities/[slug]/page.jsx')
    for (const marker of ['[error,setError]', '[session,setSession]', '[coverNote,setCoverNote]', '[applied,setApplied]', '[applying,setApplying]', '[applyError,setApplyError]']) {
      expect(source).toContain(marker)
    }
    expect(source).toContain("supabase.auth.getSession()")
  })

  test('marketplace pages use the canonical capability vocabulary through the verified directory loader', () => {
    const pages = [
      read('src/app/marketplace/talent/page.jsx'),
      read('src/app/marketplace/speakers/page.jsx'),
      read('src/app/marketplace/facilitators/page.jsx'),
    ].join('\n')
    expect(pages).toContain("getMarketplaceDirectoryData('candidate')")
    expect(pages).toContain("getMarketplaceDirectoryData('speaker')")
    expect(pages).toContain("getMarketplaceDirectoryData('facilitator')")
  })
  test('password recovery waits for the asynchronous Supabase recovery session and surfaces link errors', () => {
    const source = read('src/app/reset-password/page.jsx')
    expect(source).toContain("event === 'PASSWORD_RECOVERY'")
    expect(source).toContain('let resolved = false')
    expect(source).toContain('setTimeout(() => {')
    expect(source).toContain('}, 10000)')
    expect(source).toContain("error_description")
    expect(source).not.toContain('if (!sessionReady) setNoSession(true)')
  })

  test('login password reset uses the canonical production recovery route', () => {
    const source = read('src/app/login/page.jsx')
    expect(source).toContain('resetPasswordForEmail')
    expect(source).toContain('/reset-password')
    expect(source).toContain('setResetSent(true)')
  })

  test('the experience keeps the webbed result and exposes only one next journey action', () => {
    const journey = read('src/components/ValoriaJourneyCards.jsx')
    const report = read('src/app/report/page.jsx')
    const dashboard = read('src/app/dashboard/page.jsx')
    expect(journey).toContain('role="list"')
    expect(journey).toContain('webNode')
    expect(journey).toContain('YOUR NEXT STEP')
    expect(report).toContain('Your five PRIME dimension results')
    expect(report).toContain('radarShape')
    expect(report).toContain('BUILD MY PROFESSIONAL PROFILE')
    expect(dashboard).toContain('YOUR NEXT STEP')
    expect(dashboard).not.toContain('OBJECTIVES CLEARED')
  })


  test('identity reconciliation cannot change owners or attach a taster without a verified, traceable review', () => {
    const claim = read('src/app/api/admin/reconciliation/claim/route.js')
    const apply = read('src/app/api/admin/reconciliation/apply-taster-link/route.js')
    const ownerApply = read('src/app/api/admin/reconciliation/apply-taster-owner/route.js')
    const reviews = read('src/app/api/admin/reconciliation/reviews/route.js')
    const page = read('src/app/admin/reconciliation/page.jsx')
    expect(claim).toContain("review.decision!=='verified_match'")
    expect(claim).toContain("review.candidate_record_type!=='account'")
    expect(claim).toContain('target.user.email_confirmed_at')
    expect(apply).toContain("review.candidate_record_type!=='taster'")
    expect(apply).toContain("a.user_id!==t.user_id")
    expect(apply).toContain(".is('taster_id',null)")
    expect(apply).toContain("admin_applied_verified_taster_link")
    expect(ownerApply).toContain("review.candidate_record_type!=='account'")
    expect(ownerApply).toContain("taster.user_id&&taster.user_id!==userId")
    expect(ownerApply).toContain("admin_linked_taster_owner")
    expect(ownerApply).toContain("String(review.notes||'').trim().length>=20")
    expect(apply).toContain("String(review.notes||'').trim().length>=20")
    expect(claim).toContain('assessmentEmailMatches')
    expect(claim).toContain("String(review.notes||'').trim().length>=20")
    expect(reviews).toContain("review.application_state=applied?'applied'")
    expect(page).toContain('applyTasterLink')
    expect(page).toContain('applyTasterOwner')
    expect(page).toContain('APPLY VERIFIED ACCOUNT LINK')
    expect(page).toContain('REVIEW ACCOUNT')
    expect(page).toContain('LINK LOCKED')
  })

  test('daily reconciliation monitor is scheduled, authenticated, and read-only with respect to identity links', () => {
    const monitor = read('src/app/api/cron/reconciliation-health/route.js')
    const config = read('vercel.json')
    expect(monitor).toContain('CRON_SECRET')
    expect(monitor).toContain('rpc/run_valu_reconciliation_health')
    expect(monitor).toContain('rpc/record_valu_reconciliation_health_snapshot')
    expect(monitor).toContain('missing_taster_link_assessments_without_verified_taster_review')
    expect(monitor).toContain('platform_notifications')
    expect(monitor).not.toContain("from('valu_assessments').update")
    expect(config).toContain('/api/cron/reconciliation-health')
  })
  
  test('every incomplete VALU dashboard milestone opens the secure direct assessment handoff', () => {
    const cards = read('src/components/ValoriaJourneyCards.jsx')
    const dashboard = read('src/app/dashboard/page.jsx')
    const nudge = read('src/components/ValuCompletionNudge.jsx')
    expect(cards).toContain("href:'/dashboard'")
    expect(cards).toContain('Authorization: `Bearer ${session.access_token}`')
    expect(dashboard).toContain('CONTINUE YOUR ASSESSMENT')
    expect(dashboard).toContain('dashboardOnly')
    expect(nudge).toContain('CONTINUE MY ASSESSMENT')
    expect(nudge).toContain('AssessmentStartLink')
    expect(nudge).toContain('dashboardOnly')
  })

  test('journey-state API accepts a verified bearer session as well as the SSR cookie session', () => {
    const route = read('src/app/api/journey/state/route.js')
    expect(route).toContain("request.headers.get('authorization')")
    expect(route).toContain('verifier.auth.getUser(bearer)')
    expect(route).toContain('createServerClient')
  })

  test('dashboard is the only authenticated continuation entry point', () => {
    const dashboard = read('src/app/dashboard/page.jsx')
    const nav = read('src/components/Nav.jsx')
    const start = read('src/app/valu/start/page.jsx')
    const journey = read('src/app/journey/page.jsx')
    const journeyCards = read('src/components/ValoriaJourneyCards.jsx')
    const nudge = read('src/components/ValuCompletionNudge.jsx')
    const continuation = read('src/app/journey/continue/route.js')
    const legacyBridge = read('src/app/assessment/bridge/page.jsx')
    expect(legacyBridge).toContain("redirect('/assessment/continue')")
    expect(dashboard).toContain('AssessmentStartLink')
    expect(dashboard).toContain('dashboardOnly')
    expect(nav).toContain('export function AssessmentStartLink')
    expect(nav).toContain("fetch('/api/valu-handoff'")
    expect(nav).toContain('window.location.assign(data.url)')
    expect(nav).toContain("const linkHref = dashboardOnly ? '/dashboard' : TASTER_FIRST_ENTRY")
    expect(nav).not.toContain("const linkHref = dashboardOnly ? 'https://assessment.valoriainstitute.com/remaining'")
    expect(nav).toContain('<a href={linkHref}')
    expect(nav).not.toContain("window.location.assign('/assessment/bridge')")
    expect(nav).not.toContain('pending_taster_id')
    expect(nav).not.toContain("continuation.searchParams.set('stage', 'assess')")
    expect(start).toContain('AssessmentStartLink')
    expect(journey).toContain("assess: '/dashboard'")
    expect(journeyCards).toContain("href:'/dashboard'")
    expect(journeyCards).toContain('AssessmentStartLink')
    expect(nudge).toContain('AssessmentStartLink')
    expect(nudge).toContain('dashboardOnly')
    expect(nudge).toContain("fetch('/api/valu-handoff'")
    expect(nudge).toContain('setTasterReady(hasCompletedTaster)')
    expect(nudge).toContain('href="/valu/register/?journey=valu_taster"')
    expect(nudge).toContain('CONTINUE TO FULL VALU INDEX')
    expect(nudge).not.toContain('"/valu/start"')
    expect(continuation).toContain("stage === 'assess'")
    expect(continuation).toContain("return NextResponse.redirect(new URL('/assessment/continue', request.url))")
    expect(continuation).not.toContain('assessment.valoriainstitute.com')
  })


  test('the VALU journey presents registration, taster, account creation and Full assessment without question counts', () => {
    const progress = read('src/components/VALUJourneyProgress.jsx')
    const signup = read('src/app/professional-signup/page.jsx')
    const dashboard = read('src/app/dashboard/page.jsx')
    for (const step of ["title: 'Register'", "title: 'Taster'", "title: 'Account'", "title: 'Assessment'"]) {
      expect(progress).toContain(step)
    }
    expect(progress).not.toMatch(/Questions?\s+\d|\d+\s+of\s+\d+/i)
    expect(signup).toContain('VALUJourneyProgress stage="account"')
    expect(dashboard).toContain('AssessmentStartLink')
  })
  test('signed-in assessment CTA returns participants without a linked taster to the public taster', () => {
    const nav = read('src/components/Nav.jsx')
    expect(nav).toContain("method: 'GET'")
    expect(nav).toContain('if (!access.can_continue)')
    expect(nav).toContain('window.location.assign(TASTER_FIRST_ENTRY)')
    expect(nav.indexOf("method: 'GET'")).toBeLessThan(nav.indexOf("method: 'POST'"))
  })

  test('dashboard shows the Full assessment continuation only when access is verified', () => {
    const dashboard = read('src/app/dashboard/page.jsx')
    expect(dashboard).toContain('DashboardAssessmentHandover')
    expect(dashboard).toContain('assessmentAccess?.can_continue')
    expect(dashboard).toContain('AssessmentStartLink')
    expect(dashboard).not.toMatch(/Question\s+\d+|58-question|Questions 10/i)
  })
  test('the completed VALU report creates anticipation for profile building and the next marketplace stages', () => {
    const report = read('src/app/report/page.jsx')
    expect(report).toContain('VALU COMPLETE · YOUR NEXT CHAPTER')
    expect(report).toContain('Turn your insight into a professional presence.')
    expect(report).toContain('/profile/setup')
    expect(report).toContain('Choose capabilities')
    expect(report).toContain('Prepare for the Registry')
    expect(report).toContain(' points</span>')
  })

  test('public VALU explanation follows Taster-first, account confirmation, and separate Full assessment', () => {
    const start = read('src/app/valu/start/page.jsx')
    const signup = read('src/app/professional-signup/page.jsx')
    expect(start).toContain('Create your Valoria account, complete the VALU Index Taster')
    expect(start).toContain('You will confirm your email after completing the Taster.')
    expect(start).not.toContain('Verify your email address before beginning the Taster.')
    expect(start).toContain('The full VALU Index establishes your official points result')
    expect(start).toContain('Your official result in points')
    expect(start).not.toMatch(/Question\s+\d+\s+of\s+\d+/i)
    expect(start).not.toMatch(/9-question|58-question/i)
    expect(signup).toContain('VALU Index Taster')
    expect(signup).toContain('full VALU Index')
  })
  test('registration creates an unconfirmed account and immediately issues a scoped Taster handoff', () => {
    const register = read('src/app/valu/register/page.jsx')
    const create = read('src/app/api/valu-taster/register/route.js')
    const exchange = read('src/app/api/valu-taster/start/route.js')
    expect(register).toContain("fetch('/api/valu-taster/register'")
    expect(create).toContain('admin.createUser')
    expect(create).toContain('email_confirm: false')
    expect(create).toContain("entry_point: 'taster_start'")
    expect(create).toContain("target_stage: 'taster'")
    expect(create).toContain("source: 'unconfirmed_account_taster_signup'")
    expect(create).toContain("request.headers.get('origin')")
    expect(create).toContain("rpc/consume_rate_limit")
    expect(create).toContain("valu-taster-account-email:")
    expect(create).toContain("valu-taster-account-create:")
    expect(create).toContain("if (!limited.ok) throw new Error")
    expect(exchange).toContain('user.email_confirmed_at')
    expect(exchange).toContain("metadata.valu_taster_signup !== true")
  })
  test('dashboard launches the secure assessment handoff directly without an interstitial', () => {
    const nav = read('src/components/Nav.jsx')
    const events = read('src/lib/professionalStandardSeries.js')
    expect(nav).toContain("fetch('/api/valu-handoff'")
    expect(nav).toContain('window.location.assign(data.url)')
    expect(events).toContain('dateApproved: false')
    expect(read('src/app/auth/callback/page.jsx')).not.toContain('ValoriaHandoverCards')
  })

  test('saved VALU handover is available to eligible dashboard accounts without exposing internal progress counts', () => {
    const dashboard = read('src/app/dashboard/page.jsx')
    expect(dashboard).toContain('if (!profile && assessmentAccess?.can_continue) return <DashboardAssessmentHandover standalone />')
    expect(dashboard).toContain('assessmentAccess?.can_continue')
    expect(dashboard).toContain('AssessmentStartLink')
    expect(dashboard).not.toMatch(/Question\s+\d+|58-question|Questions 10/i)
  })
  test('dashboard presents one primary assessment action and keeps the VALU Index card informational', () => {
    const dashboard = read('src/app/dashboard/page.jsx')
    const sidebar = dashboard.split('{/* VALU Index */}')[1].split('{/* Profile completeness */}')[0]
    expect(dashboard).toContain('<AccessProgressCard')
    expect(sidebar).toContain('ASSESSMENT IN PROGRESS')
    expect(sidebar).not.toContain('AssessmentStartLink')
    expect(sidebar).not.toContain('CONTINUE YOUR VALU ASSESSMENT')
    expect(sidebar).toContain('Your official VALU Index and PRIME insights will appear here')
  })


  test('Taster completion requests email confirmation only after verifying the exact saved registration', () => {
    const completion = read('src/app/api/valu-taster/complete/route.js')
    const page = read('src/app/valu/confirm-taster/page.jsx')
    const callback = read('src/app/auth/callback/page.jsx')
    const publicSignup = read('src/app/signup/page.jsx')
    expect(completion).toContain(".eq('id', tasterId)")
    expect(completion).toContain(".eq('taster_id', tasterId)")
    expect(completion).toContain("lead?.source !== 'valu_taster_signup'")
    expect(completion).toContain('admin.auth.admin.getUserById')
    expect(completion).toContain("type: 'signup'")
    expect(completion).toContain("request.headers.get('origin')")
    expect(completion).toContain("rpc/consume_rate_limit")
    expect(completion).toContain("valu-taster-confirm-email:")
    expect(completion).toContain("candidate.lead_capture_id !== taster.lead_capture_id")
    expect(page).toContain("fetch('/api/valu-taster/complete'")
    expect(page).toContain('Your Taster is complete')
    expect(callback).toContain("fetch('/api/link-taster'")
    expect(callback).toContain('pendingTasterId')
    expect(publicSignup).toContain('href="/valu/register/?journey=valu_taster"')
  })

  test('existing professional accounts resume through Taster or dashboard without stale snapshot linking', () => {
    const login = read('src/app/login/page.jsx')
    const callback = read('src/app/auth/callback/page.jsx')
    expect(login).toContain("accountMetadata.user_type === 'professional'")
    expect(login).toContain("const explicitPendingTasterId = loginParams.get('pending_taster_id')")
    expect(login).toContain("accountMetadata.valu_taster_signup === true ? null : storedPendingTasterId")
    expect(login).toContain("fetch('/api/valu-taster/start'")
    expect(login).toContain("redirectAfterLogin('/valu/register/?journey=valu_taster')")
    expect(callback).toContain("const accountFirstTaster = params.get('valu_taster') === '1'")
    expect(callback).toContain('accountFirstTaster ? null : localStorage.getItem')
    expect(callback).toContain("localStorage.removeItem('pending_taster_id')")
    expect(callback).toContain("if (accountFirstTaster && !identityHash && !params.get('pending_taster_id'))")
  })

  test('existing-account confirmation resend preserves an unfinished Taster journey', () => {
    const login = read('src/app/login/page.jsx')
    const callback = read('src/app/auth/callback/page.jsx')
    expect(login).toContain("callback.searchParams.set('valu_taster', '1')")
    expect(login).toContain("returnTo.includes('/valu/register')")
    expect(login).toContain('const accountFirstRecovery = returnTo.includes')
    expect(login.indexOf('if (accountFirstRecovery)')).toBeLessThan(login.indexOf('else if (pendingTasterId)'))
    expect(callback).toContain("const accountFirstTaster = params.get('valu_taster') === '1'")
    expect(callback).toContain("fetch('/api/valu-taster/start'")
  })

  test('legacy registration URL provides the account-at-entry, Taster-before-confirmation flow', () => {
    const register = read('src/app/valu/register/page.jsx')
    const create = read('src/app/api/valu-taster/register/route.js')
    expect(register).toContain("fetch('/api/valu-taster/register'")
    expect(register).toContain('CREATE ACCOUNT & BEGIN TASTER')
    expect(create).toContain('email_confirm: false')
    expect(create).toContain('admin.auth.admin.createUser')
    expect(create).toContain('privacy_acknowledged: true')
  })


  test('staging robots and sitemap never advertise production as the canonical host', () => {
    const robots = read('src/app/robots.js')
    const sitemap = read('src/app/sitemap.js')
    const workflow = read('.github/workflows/cloudflare-current-site-staging.yml')
    const layout = read('src/app/layout.jsx')
    expect(robots).toContain('process.env.NEXT_PUBLIC_SITE_URL')
    expect(robots).toContain("(process.env.NEXT_PUBLIC_SITE_URL || '').includes('staging.')")
    expect(robots).toContain("disallow: ['/']")
    expect(sitemap).toContain("const SITE_URL = IS_STAGING ? (process.env.NEXT_PUBLIC_SITE_URL || 'https://staging.valoriainstitute.com') : 'https://valoriainstitute.com'")
    expect(workflow).toContain('<loc>https://staging.valoriainstitute.com/')
    expect(workflow).toContain('Staging sitemap must not publish production canonical URLs')
    expect(layout).toContain('staging-site-banner')
    expect(layout).toContain('robots:IS_STAGING?{index:false,follow:false')
    expect(layout).toContain('const GA_MEASUREMENT_ID = IS_STAGING ? null')
  })


  test('VALU explainer uses participant-facing language without discoverability jargon', () => {
    const valu = read('src/app/valu/page.jsx')
    expect(valu).toContain('make them easier to match to relevant opportunities')
    expect(valu).not.toMatch(/become discoverable|discoverability/i)
  })

  test('account-first Taster completion never creates a second account after the Taster', () => {
    const professionalSignup = read('src/app/professional-signup/page.jsx')
    expect(professionalSignup).toContain("params.get('account_first')==='1'")
    expect(professionalSignup).toContain('Sign in to the same confirmed Valoria account')
    expect(professionalSignup).toContain('No second account is needed.')
    expect(professionalSignup).toContain('/login?pending_taster_id=')
    expect(professionalSignup).toContain("if(accountFirst && !redirecting)return")
    expect(professionalSignup).toContain("window.location.replace('/dashboard?welcome=profile')")
  })

  test('staging browser audit detects participant-facing assessment counts correctly', () => {
    const audit = read('scripts/staging-browser-audit.mjs')
    expect(audit).toContain(String.raw`\\b1 of 58\\b`.replaceAll('\\\\', '\\'))
    expect(audit).toContain(String.raw`\\b1 of 9\\b`.replaceAll('\\\\', '\\'))
    expect(audit).toContain('9[- ]questions?')
    expect(audit).not.toContain(String.raw`\\\\b1 of 58\\\\b`)
  })

  test('public marketplace copy avoids internal listing and sourcing terminology', () => {
    const registry = read('src/components/LiveProfilesScroll.jsx')
    const directory = read('src/components/MarketplaceDirectory.jsx')
    expect(registry).not.toMatch(/BASIC LISTING|FULL LISTING|sourcing access|buyer access|BASIC PROFESSIONAL LISTING/i)
    expect(directory).not.toMatch(/FULL LISTING|sourcing access|buyer access|BASIC PROFESSIONAL LISTING/i)
    expect(directory).toContain("p.assessment_access === 'basic' ? 'BASIC LISTING'")
    expect(registry).toContain('Discuss your talent needs')
    expect(directory).toContain('DISCUSS YOUR TALENT NEEDS')
  })

  test('homepage registry uses compact cards without exposing internal listing tiers', () => {
    const registry = read('src/components/LiveProfilesScroll.jsx')
    const homeCss = read('src/app/home.css')
    expect(registry).toContain("isBasic ? 'PUBLIC PROFILE'")
    expect(registry).toContain("isBasic ? 'PROFILE' : 'VALU INDEX'")
    expect(registry).not.toContain('BASIC LISTING')
    expect(registry).not.toContain('FULL LISTING')
    expect(registry).not.toContain('WANT TO BE DISCOVERED')
    expect(registry).not.toContain('YOUR PROFESSIONAL PRESENCE')
    expect(registry).toContain('VIEW THE MARKETPLACE')
    expect(homeCss).toContain('width: min(350px, 82vw)')
    expect(homeCss).toContain('min-height: 142px')
    expect(homeCss).toContain('grid-template-columns: 40px minmax(0,1fr) 54px 12px')
  })

  test('public VALU entry points start Taster-first while preserving signed-in full-assessment handoff', () => {
    const navigation = read('src/config/navigation.js')
    const nav = read('src/components/Nav.jsx')
    const home = read('src/app/page.jsx')
    const valu = read('src/app/valu/page.jsx')
    const register = read('src/app/valu/register/page.jsx')
    const hero = read('src/components/HeroSlider.jsx')
    const footer = read('src/components/Footer.jsx')
    const liveProfiles = read('src/components/LiveProfilesScroll.jsx')
    expect(navigation).toContain("assessmentUrl: '/valu/register/?journey=valu_taster'")
    expect(nav).toContain("href = TASTER_FIRST_ENTRY")
    expect(home).toContain('href="/valu/register/?journey=valu_taster"')
    expect(home).toContain("import LiveProfilesScroll from '@/components/LiveProfilesScroll'")
    expect(home).toContain('<LiveProfilesScroll />')
    expect(home).not.toContain('CapabilityProfilePreview')
    expect(valu).toContain('Create your Valoria account and complete the VALU Index Taster')
    expect(register).toContain("fetch('/api/valu-taster/register'")
    expect(hero).toContain('href="/valu/register/?journey=valu_taster"')
    expect(footer).toContain('<AssessmentStartLink href="/valu/register/?journey=valu_taster">')
    expect(liveProfiles).toContain("candidate: { label: 'Talent'")
    expect(liveProfiles).toContain("speaker: { label: 'Speaker'")
    expect(liveProfiles).toContain("facilitator: { label: 'Facilitator'")
    expect(liveProfiles).toContain('getMarketplaceDirectoryData')
    expect(liveProfiles).toContain('assessment_access === \'basic\'')
    expect(nav).toContain("fetch('/api/valu-handoff'")
    expect(nav).toContain('window.location.assign(data.url)')
  })



test('Taster-start handoff correctly extracts a Bearer authorization token', () => {
  const route = read('src/app/api/valu-taster/start/route.js')
  expect(route).toContain(".replace(/^Bearer\\s+/i, '').trim()")
  expect(route).not.toContain(".replace(/^Bearer\\\\s+/i, '').trim()")
})


test('staging browser audit reveals scroll-triggered sections before screenshot capture', () => {
  const audit = read('scripts/staging-browser-audit.mjs')
  expect(audit).toContain("document.querySelectorAll('.reveal')")
  expect(audit).toContain("element.scrollIntoView({ block: 'center', behavior: 'auto' })")
  expect(audit).toContain("element.classList.contains('visible')")
  expect(audit).toContain('scroll-reveal content remained hidden')
})


test('homepage professional rail uses compact editorial profile cards', () => {
  const styles = read('src/app/home.css')
  expect(styles).toContain('Homepage profile rail — compact editorial registry treatment')
  expect(styles).toContain('width: 292px')
  expect(styles).toContain('min-height: 116px')
  expect(styles).toContain('width: min(278px, calc(100vw - 52px))')
  expect(styles).toContain('.vi-scroll-designation,\n.vi-scroll-summary,\n.vi-scroll-development {\n  display: none;')
})


test('staging visual audit captures clearly labelled synthetic profile-card fixtures', () => {
  const audit = read('scripts/staging-browser-audit.mjs')
  expect(audit).toContain('VISUAL PREVIEW ONLY')
  expect(audit).toContain('ATB-PREVIEW-001')
  expect(audit).toContain('<span class="is-active">Talent</span>')
  expect(audit).toContain('<span class="is-inactive">Facilitator</span>')
  expect(audit).toContain('data-visual-fixture="true"')
  expect(audit).toContain('These are not public listings or participant records')
})


test('staging profile-card preview fails closed when fixture markup is absent', () => {
  const audit = read('scripts/staging-browser-audit.mjs')
  expect(audit).toContain('if (!previewReady.ready) report.failures.push')
})


test('email confirmation exchanges its code before reading an existing browser session', () => {
  const callback = read('src/app/auth/callback/page.jsx')
  expect(callback.indexOf('exchangeCodeForSession(code)')).toBeLessThan(callback.indexOf('supabase.auth.getSession()'))
  expect(callback).toContain('a previously signed-in account cannot be mistaken')
})


test('legacy VALU registration entry creates an unconfirmed account before Taster', () => {
  const register = read('src/app/valu/register/page.jsx')
  const create = read('src/app/api/valu-taster/register/route.js')
  expect(register).toContain("fetch('/api/valu-taster/register'")
  expect(create).toContain('admin.auth.admin.createUser')
  expect(create).toContain('email_confirm: false')
  expect(create).toContain("entry_point: 'taster_start'")
})

})


test('legacy assessment entry points converge on the authenticated continuation resolver', () => {
  const resolver = read('src/app/assessment/continue/page.jsx')
  const continuation = read('src/app/journey/continue/route.js')
  const bridge = read('src/app/assessment/bridge/page.jsx')
  expect(continuation).toContain("new URL('/assessment/continue', request.url)")
  expect(bridge).toContain("redirect('/assessment/continue')")
  expect(resolver).toContain("fetch('/api/valu-handoff'")
  expect(resolver).toContain("method: 'POST'")
  expect(resolver).toContain("window.location.assign(destination)")
  expect(resolver).toContain("/login?returnTo=%2Fassessment%2Fcontinue")
  expect(resolver).toContain("/valu/register/")
  expect(resolver).not.toContain("searchParams.get('taster_id')")
  expect(resolver).not.toContain("searchParams.get('resume')")
})
