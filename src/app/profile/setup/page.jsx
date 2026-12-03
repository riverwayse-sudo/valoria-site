'use client'
import { useState, useEffect, useRef, useMemo, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { AssessmentStartLink } from '@/components/Nav'
import { uploadProfessionalCv } from '@/lib/upload-professional-cv'
import { PUBLIC_PROFILE_CONSENT_TEXT } from '@/lib/profile-consent-copy'

import {
  GOLD, DARK, MID, PARCH, DIM, GLINE,
  INDUSTRIES, SKILLS_POOL, TOPICS_POOL, PROGRAMME_TYPES, LANGUAGES,
  FORMAT_CAPS, AUDIENCE_SIZES, NOTICE_PERIODS, WORK_DURATIONS, MODALITY,
  FIELD_LABELS, VALIDATORS, validatorError, getInitials, CURRENCIES,
} from '@/lib/profileOptions'


const EMPTY_FORM = {
  active_tracks: [],
  username: '', phone: '',
  display_name: '', current_job_title: '', headline: '', location: '', industry: '', preferred_industry: '',
  years_experience: '', bio: '', languages: [],
  // Public listing is automatic after profile submission and valid consent.
  // There is no separate visibility setting or administrator approval step.
  visibility: 'public',
  skills: [], topics: [], facilitation_topics: [],
  programme_types: [], format_capabilities: [],
  audience_sizes: [], pcp_certified: false,
  work_history: [{ title:'', org:'', duration:'' }],
  past_events: [{ name:'', role:'' }],
  past_clients: [{ name:'', programme:'' }],
  certifications: '',
  photo_url: '', youtube_links: [''],
  cv_url: '', cv_filename: '',
  linkedin_url: '', website_url: '',
  // availability + contract_preference are no longer asked during onboarding
  // (removed at the owner's request, 31 Jul 2026) — columns still exist in
  // the DB, just not collected here for now.
  modality: [],
  notice_period: '',
  salary_expectation: '', fee_range: '',
  consent: false,
}

// Builds the flattened, one-question-per-screen sequence. Recomputed live
// from the current form so track changes (candidate/speaker/facilitator)
// immediately reshape which screens exist — e.g. a pure candidate never
// sees the speaker fee-range or past-events screens at all.
function buildScreens(form, showTrackScreens, allowAddTrack, prefilledFields = []) {
  const isCandidate   = form.active_tracks.includes('candidate')
  const isSpeaker     = form.active_tracks.includes('speaker')
  const isFacilitator = form.active_tracks.includes('facilitator')
  const s = []

  // Track selection is a single upfront multi-select — pick any combination
  // of Talent, Speaker and Facilitator (all 7 combinations: the 3 singles,
  // the 3 pairs, and all three together) in one step, rather than the old
  // "pick one now, optionally add a second later" sequence.
  if (showTrackScreens) {
    s.push({ key:'active_tracks', kind:'primary-track', section:'Track' })
  }
  // Current industry leads the Profile section per Temitayo's request — it's
  // asked before name/headline/etc. Title is explicit about "currently"
  // since a bare "which industry do you know best" reads as ambiguous next
  // to the preferred-industry question right after it.
  const showCurrentIndustry = !prefilledFields.includes('industry')
  const showPreferredIndustry = !prefilledFields.includes('preferred_industry')
  if (showCurrentIndustry || showPreferredIndustry) {
    s.push({ key:'industry', kind:'industry-pair', section:'Profile', title:showCurrentIndustry ? 'Which industry are you in?' : 'Which industry would you like to move into?', options:INDUSTRIES, required:true, showCurrentIndustry, showPreferredIndustry })
  }
  if (!prefilledFields.includes('display_name')) s.push({ key:'display_name', kind:'text', section:'Profile', title:'What should we call you?', sub:'Your professional profile is listed publicly once public-display consent is recorded and the listing requirements are met.', placeholder:'Your full professional name', required:true })
  if (!prefilledFields.includes('phone')) s.push({ key:'phone', kind:'text', section:'Profile', inputType:'tel', title:'What\u2019s your phone number?', sub:'Kept private — only shared once Valoria facilitates an introduction.', placeholder:'+234 801 234 5678', required:true, validator:'phone' })
  if (!prefilledFields.includes('current_job_title')) s.push({ key:'current_job_title', kind:'text', section:'Profile', title:'What\u2019s your current job title?', sub:'Your actual title — this stays factual and separate from your headline below.', placeholder:'e.g. Senior Product Manager', required:true })
  if (!prefilledFields.includes('headline')) s.push({ key:'headline', kind:'text', section:'Profile', title:'Sum up what you do in one line.', sub:'This is the first thing people see on your profile.', placeholder: isSpeaker ? 'e.g. Executive Coach & Leadership Speaker' : 'e.g. Head of Strategy — Fintech & Payments', maxLength:100, required:true })
  const remainingLocationFields = [
    ...(!prefilledFields.includes('location') ? [{ key:'location', placeholder:'City, country', validator:'place' }] : []),
    ...(!prefilledFields.includes('years_experience') ? [{ key:'years_experience', placeholder:'Years of experience', inputType:'number', validator:'number' }] : []),
  ]
  if (remainingLocationFields.length) s.push({ key:'location', kind:'field-pair', section:'Profile', title:remainingLocationFields.some(field => field.key === 'location') ? 'Where are you based, and for how long have you worked?' : 'How long have you worked?', fields:remainingLocationFields, required:false })
  if (!prefilledFields.includes('bio')) s.push({ key:'bio', kind:'textarea', section:'Profile', title:'Write a short bio.', sub:'First person, 3–4 sentences. What you do, who you serve, what makes you distinct.', placeholder:'I\u2019m a fintech growth strategist with 12 years of experience...', maxLength:600, required:true })
  if (!prefilledFields.includes('languages')) s.push({ key:'languages', kind:'multi-chip', section:'Profile', title:'Which languages do you speak?', sub:'Select all that apply.', options:LANGUAGES, required:true })
  // Public display is the default listing path. The participant confirms
  // public-display consent at submission; no visibility selector is shown.

  // The self-report "What are your core skills?" question was removed here —
  // replaced by the current/preferred industry pair at the top of this
  // section. Skills are assessed objectively by the VALU Index rather than
  // self-reported in the wizard; self-reporting them again was the
  // redundant "manual syncing" Temitayo flagged.
  if (isSpeaker || isFacilitator) s.push({ key:'topics', kind:'multi-chip', section:'Expertise', title: isSpeaker ? 'What topics do you speak on?' : 'What areas do you facilitate?', sub:'Select up to 6.', options:TOPICS_POOL, max:6, required:true })
  if (isSpeaker) s.push({ key:'format_capabilities', kind:'multi-chip', section:'Expertise', title:'What speaking formats do you offer?', sub:'Select all that apply.', options:FORMAT_CAPS, required:true, color:'GOLD' })
  if (isSpeaker) s.push({ key:'audience_sizes', kind:'multi-chip', section:'Expertise', title:'What audience sizes have you spoken to?', sub:'Select all that apply.', options:AUDIENCE_SIZES, required:true, color:'GOLD' })
  if (isSpeaker) s.push({ key:'past_events', kind:'list', section:'Expertise', title:'Any past speaking engagements?', sub:'Up to 3. These build trust with people viewing your profile.', fields:[{ key:'name', placeholder:'Event name' }, { key:'role', placeholder:'Your role' }], max:3, addLabel:'+ Add event', required:true })
  if (isFacilitator) s.push({ key:'programme_types', kind:'multi-chip', section:'Expertise', title:'What programme types do you run?', sub:'Select all that apply.', options:PROGRAMME_TYPES, required:true, color:'GOLD' })
  if (isFacilitator) s.push({ key:'past_clients', kind:'list', section:'Expertise', title:'Any past clients or programmes?', sub:'Up to 3.', fields:[{ key:'name', placeholder:'Organisation' }, { key:'programme', placeholder:'Programme delivered' }], max:3, addLabel:'+ Add client', required:true })
  if (isCandidate) s.push({ key:'work_history', kind:'list', section:'Expertise', title:'Add your work history.', sub:'Up to 3 roles. Helps people understand your track record.', fields:[{ key:'title', placeholder:'Job title' }, { key:'org', placeholder:'Organisation' }, { key:'duration', type:'select', options:WORK_DURATIONS, placeholder:'Duration' }], max:3, addLabel:'+ Add role', required:true })
  if (isCandidate) s.push({ key:'certifications', kind:'text', section:'Expertise', title:'Any certifications or credentials?', sub:'Optional. Add credentials that strengthen your profile.', placeholder:'PMP, Google Analytics, HubSpot Marketing', required:false })

  s.push({ key:'photo_url', kind:'photo', section:'Media', title:'Add a profile photo.', sub:'Optional. Valoria uses a professional default avatar until you choose to upload a photo.', required:false })
  s.push({ key:'cv_url', kind:'cv', section:'Media', title:'Upload your CV.', sub:'PDF or Word. We use this to auto-summarise your background on your profile.', required:true })
  // Candidates don't get asked for this — video links are a Speaker/
  // Facilitator thing (per the owner's 31 Jul note: "candidates don't get
  // to upload youtube videos"). Today's blanket required:true sweep
  // briefly made this show to everyone; gating it back to non-candidate
  // tracks only.
  if (isSpeaker || isFacilitator) s.push({ key:'youtube_links', kind:'link-list', section:'Media', title: isSpeaker ? 'Add your speaker reel.' : 'Add a video link.', sub:'YouTube URLs, up to 4.', max:4, required:true, validator:'youtube' })
  s.push({ key:'linkedin_url', kind:'field-pair', section:'Media', title:'LinkedIn, and a personal site or portfolio?', fields:[
    { key:'linkedin_url', placeholder:'https://linkedin.com/in/yourname', inputType:'url', validator:'linkedin' },
    { key:'website_url', placeholder:'https://yourwebsite.com', inputType:'url', validator:'url' },
  ], required:false })

  if (isCandidate) s.push({ key:'notice_period', kind:'select', section:'Terms', title:'How quickly could you start a new role?', sub:'This helps match you to relevant opportunities.', options:NOTICE_PERIODS, required:true })
  if (isCandidate) s.push({ key:'salary_expectation', kind:'currency-range', section:'Terms', title:'What\u2019s your salary expectation?', sub:'Helps match you to relevant opportunities. Pick your currency.', period:'year', required:true })
  if (isSpeaker || isFacilitator) s.push({ key:'fee_range', kind:'currency-range', section:'Terms', title: isFacilitator && isSpeaker ? 'Your speaking / facilitation fee?' : isSpeaker ? 'Your speaking fee?' : 'Your facilitation day rate?', sub:'Visible on your profile. Pick your currency.', period:'engagement', required:true })
  s.push({ key:'modality', kind:'multi-chip', section:'Terms', title:'What work modality do you prefer?', sub:'Select all that apply.', options:MODALITY, required:true })

  s.push({ key:'review', kind:'review', section:'Review' })
  return s
}

// useSearchParams() requires a Suspense boundary in the App Router, or the
// route fails to build — see src/app/feedback/page.jsx for the same
// pattern. This wrapper is the actual default export; the real component
// (and the useSearchParams call) is ProfileSetupForm below.
export default function ProfileSetupPage() {
  return (
    <main id="main-content">
      <Suspense fallback={null}>
        <ProfileSetupForm />
      </Suspense>
    </main>
  )
}

function ProfileSetupForm() {
  const router = useRouter()
  // Set by middleware.js when it bounces a signed-in user back here because
  // professional_profiles.profile_complete is false — tells us which fields
  // are still missing so we can explain the redirect instead of it looking
  // like a broken link (see valoria-site middleware.js "profile completeness
  // gate"). Read once on mount; not kept in sync with navigation afterward.
  const searchParams = useSearchParams()
  const incompleteFields = useMemo(() => {
    const raw = searchParams.get('incomplete')
    return raw ? raw.split(',').filter(Boolean) : []
  }, [searchParams])
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [screenIndex, setScreenIndex] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [transitioning, setTransitioning] = useState(false)
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [cvUploading, setCvUploading] = useState(false)
  const [cvError, setCvError] = useState('')
  const [editingTracks, setEditingTracks] = useState(false)
  const [submittedInfo, setSubmittedInfo] = useState(null)
  const [autoSaveStatus, setAutoSaveStatus] = useState('saved')
  const hydratedRef = useRef(false)
  const autoSaveTimerRef = useRef(null)
  // Serialize draft writes so a slower autosave cannot overwrite a newer explicit save.
  const saveQueueRef = useRef(Promise.resolve())
  const fileRef = useRef(null)
  const cvFileRef = useRef(null)
  // Captured once on load — whether this person already had tracks set
  // before this session touched anything. A returning multi-track profile
  // must never have its second track silently wiped just because they
  // clicked through a "pick one" screen again.
  const hadExistingTracksRef = useRef(false)

  const [form, setForm] = useState(EMPTY_FORM)
  const [prefilledFields, setPrefilledFields] = useState([])
  const [consentRecorded, setConsentRecorded] = useState(false)

  const isCandidate   = form.active_tracks.includes('candidate')
  const isSpeaker     = form.active_tracks.includes('speaker')
  const isFacilitator = form.active_tracks.includes('facilitator')

  // New profiles: forced through "pick one, then optionally add a second"
  // so nobody multi-selects three tracks without deliberation. Returning
  // profiles skip straight past those two screens — their tracks stay
  // exactly as they were unless they explicitly hit "Change your paths".
  const showTrackScreens = !hadExistingTracksRef.current || editingTracks
  const screens = useMemo(() => buildScreens(form, showTrackScreens, editingTracks, prefilledFields), [form.active_tracks, form.display_name, isSpeaker, isFacilitator, showTrackScreens, editingTracks, prefilledFields])
  const screen = screens[Math.min(screenIndex, screens.length - 1)]
  const progress = Math.round((screenIndex / Math.max(1, screens.length - 1)) * 100)
  const sectionNames = [...new Set(screens.map(s => s.section).filter(Boolean))].filter(s => s !== 'Review')
  const sectionStarts = sectionNames.map(name => screens.findIndex(s => s.section === name))
  const currentSection = screen?.section || 'Review'
  const sectionGuidance = {
    Track: 'Choose the professional pathways that describe how you want to participate. This selection shapes the capability sections and the directories your profile may qualify for.',
    Profile: 'Establish your professional identity. These details help people recognise your experience and understand the context behind your VALU Index.',
    Expertise: 'Describe the work you do in each selected pathway. This information helps Valoria organise your capability profile and assess relevant evidence.',
    Media: 'Add supporting material that helps reviewers and prospective partners understand your professional background. Your CV remains private unless a permitted workflow uses it.',
    Terms: 'Set practical preferences for matching and introductions. These preferences do not change your VALU Index points or determine eligibility by themselves.',
    Review: 'Review your details and confirm that the information is accurate before saving your profile.'
  }
  const currentSectionIndex = sectionNames.indexOf(currentSection)
  const nextSection = currentSection === 'Review' ? null : (sectionNames[currentSectionIndex + 1] || 'Review')

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)

      // Reuse the current public-display acknowledgement when one is already
      // on record, including an established administrator attestation. This
      // avoids asking returning profile owners to approve visibility again.
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.access_token) {
        try {
          const consentResponse = await fetch('/api/profile/acknowledgements', {
            headers: { Authorization: `Bearer ${session.access_token}` },
            cache: 'no-store',
          })
          if (consentResponse.ok) {
            const consentStatus = await consentResponse.json()
            if (consentStatus.has_public_consent === true) {
              setConsentRecorded(true)
              setForm(f => ({ ...f, consent: true }))
            }
          }
        } catch (consentError) {
          console.warn('Existing profile consent could not be loaded:', consentError)
        }
      }

      // Prefill from an existing row so this page also serves as "edit" —
      // previously it only ever started blank, even for someone who'd
      // already completed setup and just wanted to change one field.
      const { data: existing } = await supabase
        .from('professional_profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle()

      if (existing) {
        hadExistingTracksRef.current = (existing.active_tracks || []).length > 0
        // Skip essentials already collected and saved by progressive onboarding.
        setPrefilledFields([
          ...(existing.display_name ? ['display_name'] : []),
          ...(existing.current_job_title ? ['current_job_title'] : []),
          ...(existing.headline ? ['headline'] : []),
          ...(existing.location ? ['location'] : []),
          ...(existing.experience_years != null ? ['years_experience'] : []),
          ...(existing.industry ? ['industry'] : []),
          ...(existing.preferred_industries?.length ? ['preferred_industry'] : []),
          ...(existing.phone ? ['phone'] : []),
          ...(existing.bio ? ['bio'] : []),
          ...(existing.languages?.length ? ['languages'] : []),
        ])
        setForm(f => ({
          ...f, ...existing,
          // The DB column is experience_years, not years_experience — the
          // form's field key. A plain `...existing` spread doesn't map one
          // onto the other, so without this an existing value never made
          // it back into the form on reload.
          years_experience:    existing.experience_years != null ? String(existing.experience_years) : f.years_experience,
          visibility:          'public',
          // DB column is preferred_industries (text[]); the form is a
          // single-select string, same mismatch pattern as availability below.
          preferred_industry:  Array.isArray(existing.preferred_industries) ? (existing.preferred_industries[0] || f.preferred_industry) : f.preferred_industry,
          username:            existing.username || f.username,
          current_job_title:   existing.current_job_title || f.current_job_title,
          phone:               existing.phone || f.phone,
          active_tracks:       existing.active_tracks || f.active_tracks,
          languages:           existing.languages || f.languages,
          skills:              existing.skills || f.skills,
          topics:              existing.topics || f.topics,
          facilitation_topics: existing.facilitation_topics || f.facilitation_topics,
          programme_types:     existing.programme_types || f.programme_types,
          format_capabilities: existing.format_capabilities || f.format_capabilities,
          audience_sizes:      existing.audience_sizes || f.audience_sizes,
          work_history:        existing.work_history?.length ? existing.work_history : f.work_history,
          past_events:         existing.past_events?.length ? existing.past_events : f.past_events,
          past_clients:        existing.past_clients?.length ? existing.past_clients : f.past_clients,
          youtube_links:       existing.youtube_links?.length ? existing.youtube_links : f.youtube_links,
          modality:            existing.modality || f.modality,
        }))
      } else if (user.user_metadata?.full_name) {
        setForm(f => ({ ...f, display_name: user.user_metadata.full_name }))
      }

      // Fallback: professional_profiles.valu_index is meant to hold a copy of
      // this person's VALU Index result, but nothing currently syncs it from
      // the assessment platform's valu_assessments table (see the Supabase
      // sync trigger this depends on — supabase/sync-valu-to-profile.sql).
      // Until that trigger has run for everyone, check directly here so a
      // completed assessment isn't shown as "Pending" just because the copy
      // hasn't landed yet. Also self-heals professional_profiles so future
      // loads (and the public profile page) don't need this fallback again.
      if (existing?.valu_index == null) {
        const { data: assessment } = await supabase
          .from('valu_assessments')
          .select('total_score, cluster_scores, designation, completed_at, expires_at')
          .or(`user_id.eq.${user.id},email.eq.${user.email}`)
          .order('completed_at', { ascending: false })
          .limit(1)
          .maybeSingle()

        if (assessment?.total_score != null) {
          setForm(f => ({
            ...f,
            valu_index: assessment.total_score,
            cluster_scores: assessment.cluster_scores,
            designation: assessment.designation,
            assessment_completed_at: assessment.completed_at,
            assessment_expires_at: assessment.expires_at,
          }))
          if (assessment.total_score >= 35) {
          }
        }
      }

      setReady(true)
      hydratedRef.current = true
      setAutoSaveStatus('saved')
    })
  }, [])

  useEffect(() => {
    if (!ready || !hydratedRef.current || !user) return
    setAutoSaveStatus('saving')
    clearTimeout(autoSaveTimerRef.current)
    autoSaveTimerRef.current = setTimeout(async () => {
      const ok = await saveProgress(form, { silent: true })
      setAutoSaveStatus(ok ? 'saved' : 'error')
    }, 900)
    return () => clearTimeout(autoSaveTimerRef.current)
  }, [form, ready, user])

  function jumpToSection(name) {
    const index = screens.findIndex(s => s.section === name)
    if (index >= 0) setScreenIndex(index)
  }

  function set(key, val) { setForm(f => ({ ...f, [key]: val })) }
  function toggleArr(key, val) {
    setForm(f => ({ ...f, [key]: f[key].includes(val) ? f[key].filter(x => x !== val) : [...f[key], val] }))
  }
  function updateListItem(key, idx, field, val) {
    setForm(f => {
      const arr = [...f[key]]
      arr[idx] = { ...arr[idx], [field]: val }
      return { ...f, [key]: arr }
    })
  }

  async function uploadPhoto(file) {
    if (!file || !user) return
    setPhotoUploading(true)
    setPhotoError('')
    try {
      const ext  = file.name.split('.').pop()
      const path = `profiles/${user.id}/avatar.${ext}`
      const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
      if (error) throw error
      const { data } = supabase.storage.from('avatars').getPublicUrl(path)
      set('photo_url', data.publicUrl)
    } catch (err) {
      console.error('Photo upload failed:', err)
      setPhotoError(err?.message || 'Upload failed. Please try a different image.')
    } finally {
      setPhotoUploading(false)
    }
  }

  async function uploadCV(file) {
    if (!file || !user) return
    setCvUploading(true)
    setCvError('')
    try {
      // Upload to the private bucket and register the evidence record before
      // making the new path the profile's active CV.
      const { storagePath } = await uploadProfessionalCv(supabase, user.id, file)
      setForm(f => ({ ...f, cv_url: storagePath, cv_filename: file.name }))
      // Fire-and-forget — generates the About-section summary from the
      // person's already-collected profile fields (see cv-summary/route.js
      // — no AI call, no CV text parsing, just template composition, so
      // this is fast and has no external failure modes to speak of).
      supabase.auth.getSession().then(({ data }) => {
        if (!data.session) return
        fetch('/api/cv-summary', {
          method: 'POST',
          headers: { Authorization: `Bearer ${data.session.access_token}` },
        }).catch(err => console.error('CV summarization request failed:', err))
      })
    } catch (err) {
      console.error('CV upload failed:', err)
      setCvError(err?.message || 'Upload failed. Please try a different file.')
    } finally {
      setCvUploading(false)
    }
  }

  async function downloadExistingCV() {
    if (!form.cv_url) return
    const { data, error } = await supabase.storage.from('cvs').createSignedUrl(form.cv_url, 300)
    if (error) { console.error('CV signed URL failed:', error); return }
    if (data?.signedUrl) window.open(data.signedUrl, '_blank')
  }

  async function saveProgress(overrides, options = {}) {
    if (!user) return false
    const f = overrides || form
    const silent = options.silent === true
    if (!silent) setSaving(true)
    const write = () => supabase.from('professional_profiles').upsert({
      id: user.id,
      display_name: f.display_name || null, headline: f.headline || null,
      location: f.location || null, industry: f.industry || null,
      preferred_industries: f.preferred_industry ? [f.preferred_industry] : [],
      // Real column is experience_years, not years_experience (that's the
      // form field's key). Sending the wrong key doesn't just drop this one
      // field — PostgREST rejects the entire upsert if any key doesn't
      // match a real column, so every field below was failing to save too.
      experience_years: f.years_experience ? parseInt(f.years_experience) : null,
      bio: f.bio || null, languages: f.languages, active_tracks: f.active_tracks,
      skills: f.skills, topics: f.topics, facilitation_topics: f.facilitation_topics,
      programme_types: f.programme_types, format_capabilities: f.format_capabilities,
      audience_sizes: f.audience_sizes, pcp_certified: f.pcp_certified,
      work_history: f.work_history.filter(w => w.title || w.org),
      past_events: f.past_events.filter(e => e.name),
      past_clients: f.past_clients.filter(c => c.name),
      certifications: f.certifications || null, photo_url: f.photo_url || null,
      cv_url: f.cv_url || null,
      youtube_links: f.youtube_links.filter(Boolean),
      linkedin_url: f.linkedin_url || null, website_url: f.website_url || null,
      username: f.username ? f.username.trim() : null,
      current_job_title: f.current_job_title ? f.current_job_title.trim() : null,
      phone: f.phone ? f.phone.trim() : null,
      // availability + contract_preference are no longer collected here —
      // omitted from the upsert entirely so an existing saved value (from
      // before this change) is left untouched rather than being wiped.
      modality: f.modality,
      notice_period: f.notice_period || null,
      salary_expectation: f.salary_expectation || null, fee_range: f.fee_range || null,
      // Marketplace eligibility, listing status, VALU Index scores and assessment timestamps are platform-managed.
      // They are written by the assessment/governance pipeline, never by profile-owner upserts.
      updated_at: new Date().toISOString(),
    }, { onConflict: 'id' })
    const queuedWrite = saveQueueRef.current.catch(() => {}).then(write)
    saveQueueRef.current = queuedWrite
    const { error } = await queuedWrite
    if (!silent) setSaving(false)
    if (error) {
      console.error('Profile save failed:', error)
      const safeMessage = String(error.message || '').replace(/[\r\n]+/g, ' ').slice(0, 180)
      setSaveError(
        error.code === '23505' && /username/i.test(error.message || '')
          ? 'That username is already taken — please choose another.'
          : `Your last change didn’t save (${error.code || 'unknown'}): ${safeMessage || 'Please check your connection and try again.'}`
      )
      return false
    }
    setSaveError('')
    return true
  }

  // Mirrors the assessment's pattern: click an answer, brief highlight,
  // then auto-advance — no separate "Continue" click needed for
  // single-choice questions.
  async function selectAndAdvance(key, val) {
    if (transitioning) return
    const nextForm = { ...form, [key]: val }
    setForm(nextForm)
    setTransitioning(true)
    const saved = await saveProgress(nextForm)
    if (!saved) { setTransitioning(false); return }
    setTimeout(() => {
      setScreenIndex(i => Math.min(i + 1, screens.length - 1))
      setTransitioning(false)
    }, 320)
  }

  async function goNext() {
    if (transitioning) return

    // Require a complete role before a Talent/Candidate profile can advance.
    if (screen?.key === 'work_history') {
      const rows = (form.work_history || []).filter(row =>
        row.title?.trim() || row.org?.trim() || row.duration?.trim()
      )
      const complete = rows.filter(row =>
        row.title?.trim() && row.org?.trim() && row.duration?.trim()
      )
      if (complete.length === 0 || rows.length !== complete.length) {
        setSaveError('Add at least one complete role: job title, organisation and duration. Finish or remove any partially completed row.')
        return
      }
    }

    setSaveError('')
    setTransitioning(true)
    const saved = await saveProgress()
    if (saved) setScreenIndex(i => Math.min(i + 1, screens.length - 1))
    setTransitioning(false)
  }

  async function skipCurrent() {
    if (!screen || screen.required || transitioning) return
    const nextForm = { ...form }
    if (screen.kind === 'field-pair') {
      screen.fields.forEach(field => { nextForm[field.key] = '' })
    } else if (screen.kind === 'multi-chip' || screen.kind === 'link-list' || screen.kind === 'list') {
      nextForm[screen.key] = []
    } else {
      nextForm[screen.key] = ''
    }
    setSaveError('')
    setTransitioning(true)
    const saved = await saveProgress(nextForm)
    if (saved) {
      setForm(nextForm)
      setScreenIndex(i => Math.min(i + 1, screens.length - 1))
    }
    setTransitioning(false)
  }

  function goBack() {
    if (screenIndex === 0) return
    setScreenIndex(i => Math.max(i - 1, 0))
  }

  async function handleFinish() {
    setSaving(true)
    const ok = await saveProgress()
    if (!ok) { setSaving(false); return }

    // Capability governance is server-owned. The authenticated API verifies
    // this session and reconciles selected tracks without deleting history.
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token) {
      setSaving(false)
      setSaveError('Your session expired. Sign in again to finish saving your capabilities.')
      return
    }
    let capabilityResponse
    try {
      capabilityResponse = await fetch('/api/profile/capabilities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ active_tracks: form.active_tracks || [] }),
      })
    } catch (error) {
      console.error('Capability sync request failed:', error)
      setSaving(false)
      setSaveError('Your profile was saved, but capability synchronisation could not be reached. Please try again.')
      return
    }
    if (!capabilityResponse.ok) {
      const result = await capabilityResponse.json().catch(() => ({}))
      setSaving(false)
      setSaveError(result.error || 'Your profile was saved, but your capability selection could not be synchronized. Please try again.')
      return
    }
    // profile_complete is calculated by the database from required profile fields.
    // Do not write this derived governance field from the client.
    // Fetch back what the database actually assigned (atb_id is set by a
    // trigger, not by this app) so we can show it — previously this just
    // redirected silently with no confirmation of any kind.
    const { data: row } = await supabase
      .from('professional_profiles')
      .select('atb_id, listing_status, profile_complete')
      .eq('id', user.id)
      .maybeSingle()
    if (!row) {
      setSaving(false)
      setSaveError('Your profile was saved, but Valoria could not verify the profile record. Please try again.')
      return
    }
    // Basic listings do not require Full-profile completion. The consent API
    // checks a linked completed taster or current Full VALU Index plus minimum
    // public identity for Basic, and applies stricter profile/capability checks to Full.
    let acknowledgementResponse
    try {
      acknowledgementResponse = await fetch('/api/profile/acknowledgements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ consent: form.consent, visibility: form.visibility }),
      })
    } catch (error) {
      console.error('Profile consent request failed:', error)
      setSaving(false)
      setSaveError('Your profile was saved, but your consent could not be recorded. Please try again.')
      return
    }
    const acknowledgementResult = await acknowledgementResponse.json().catch(() => ({}))
    if (!acknowledgementResponse.ok) {
      setSaving(false)
      setSaveError(acknowledgementResult.error || 'Your profile consent could not be recorded. Please try again.')
      return
    }

    setSaving(false)
    window.dispatchEvent(new CustomEvent('valoria:analytics', { detail: { name: 'profile_setup_completed', params: { profile_complete: row.profile_complete === true, assessment_access: acknowledgementResult.assessment_access || 'unknown', public_display_consent_recorded: true } } }))
    if (!consentRecorded && (acknowledgementResult.visibility || form.visibility) === 'public') {
      window.dispatchEvent(new CustomEvent('valoria:analytics', { detail: { name: 'public_visibility_consent_granted', params: { source: 'profile_setup' } } }))
    }
    setSubmittedInfo({ atb_id: row?.atb_id || null, listing_status: acknowledgementResult.listing_status || row?.listing_status || 'pending', visibility: acknowledgementResult.visibility || form.visibility, assessment_access: acknowledgementResult.assessment_access || null })
  }

  async function handleSaveExit() {
    const saved = await saveProgress()
    if (saved) router.push('/dashboard')
  }

  if (!ready) return <div style={{ minHeight:'100vh', background:DARK, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:'var(--font,Raleway,sans-serif)', color:DIM, fontSize:'13px' }}>Loading…</div>

  if (submittedInfo) {
    return (
      <div style={{ minHeight:'100vh', background:DARK, color:PARCH, fontFamily:'var(--font,Raleway,sans-serif)', display:'flex', alignItems:'center', justifyContent:'center', padding:'20px' }}>
        <div style={{ maxWidth:'480px', width:'100%', textAlign:'center' }}>
          <div style={{ height:'2px', background:GOLD, opacity:.75, marginBottom:'40px', borderRadius:'2px' }} />
          <div style={{ width:'56px', height:'56px', borderRadius:'50%', background:'rgba(29,158,117,.12)', border:'1px solid rgba(29,158,117,.3)', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 24px' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M5 12l5 5L20 7" stroke="GOLD" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <Title>You&apos;re in,<br/><Em>{form.display_name?.split(' ')[0] || 'welcome'}.</Em></Title>
          <p style={{ fontSize:'14px', fontWeight:300, color:DIM, lineHeight:1.75, marginBottom:'28px' }}>
            Your professional profile and public-display consent have been saved.
          </p>

          <div style={{ background:MID, border:`1px solid ${GLINE}`, padding:'24px', marginBottom:'24px' }}>
            <div style={{ fontSize:'9px', fontWeight:700, letterSpacing:'.18em', color:'rgba(201,168,76,.45)', marginBottom:'10px' }}>YOUR PROFILE ID</div>
            {submittedInfo.atb_id ? (
              <div style={{ fontSize:'22px', fontWeight:700, color:GOLD, letterSpacing:'.04em', fontFamily:'monospace' }}>{submittedInfo.atb_id}</div>
            ) : (
              <div style={{ fontSize:'13px', fontWeight:300, color:DIM, lineHeight:1.6 }}>Your profile ID is assigned automatically when your profile is saved. You can continue to your dashboard and complete any remaining listing requirements there.</div>
            )}
          </div>

          <div style={{ background:'rgba(201,168,76,.05)', border:`1px solid ${GLINE}`, padding:'20px', marginBottom:'28px', textAlign:'left' }}>
            <div style={{ fontSize:'9px', fontWeight:700, letterSpacing:'.18em', color:'rgba(201,168,76,.45)', marginBottom:'10px' }}>WHAT HAPPENS NEXT</div>
            <p style={{ fontSize:'13px', fontWeight:300, color:DIM, lineHeight:1.8, margin:0 }}>
              Status: <strong style={{ color:PARCH }}>{submittedInfo.visibility === 'public' && submittedInfo.listing_status === 'listed' ? `Public ${submittedInfo.assessment_access === 'basic' ? 'Basic' : 'Full'} listing` : submittedInfo.assessment_access ? `${submittedInfo.assessment_access === 'basic' ? 'Basic' : 'Full'} tier · Public listing pending` : 'Profile submitted · Listing status pending'}</strong>. A completed taster can support a Basic listing. The Full VALU Index adds points, PRIME insight and Full-tier benefits. Public display follows your recorded public-display consent and the applicable identity, eligibility and listing checks.
            </p>
          </div>

          <button onClick={() => router.push('/dashboard')} style={{ display:'block', width:'100%', padding:'16px', background:GOLD, color:DARK, fontSize:'12px', fontWeight:700, letterSpacing:'.14em', border:'none', cursor:'pointer', fontFamily:'inherit' }}>
            GO TO DASHBOARD →
          </button>
        </div>
      </div>
    )
  }

  const tags       = [...form.skills, ...form.topics, ...form.facilitation_topics]
  const videoLinks = (form.youtube_links || []).filter(Boolean)

  return (
    <div style={{ minHeight:'100vh', background:DARK, color:PARCH, fontFamily:'var(--font,Raleway,sans-serif)' }}>
      {/* PRIME stripe */}
      <div style={{ height:'2px', background:GOLD, position:'sticky', top:0, zIndex:200, opacity:.8 }} />

      {/* NAV */}
      <header style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 clamp(20px,4vw,40px)', height:'60px', background:MID, borderBottom:`1px solid ${GLINE}` }}>
        <Link href="/" style={{ lineHeight:0 }}><img src="/logo.png" alt="Valoria" style={{ height:'36px', width:'auto' }} /></Link>
        <div style={{ fontSize:'11px', fontWeight:700, letterSpacing:'.14em', color:'rgba(201,168,76,.5)' }}>{screen.section?.toUpperCase()}</div>
        <button onClick={handleSaveExit} style={{ fontSize:'11px', color:DIM, background:'none', border:'none', cursor:'pointer', fontFamily:'inherit', letterSpacing:'.06em' }}>SAVE &amp; EXIT</button>
      </header>

      {/* THIN PROGRESS BAR — same visual language as the VALU Index */}
      <div style={{ height:'2px', background:'rgba(255,255,255,.06)' }}>
        <div style={{ height:'100%', width:`${progress}%`, background:GOLD, transition:'width .4s ease' }} />
      </div>

      <div style={{ maxWidth:'960px', margin:'0 auto', padding:'clamp(30px,6vh,64px) 20px 60px', minHeight:'calc(100vh - 66px)', display:'flex', flexDirection:'column', justifyContent:'center' }}>
        {incompleteFields.length > 0 && (
          <div style={{ background:'rgba(216,90,48,.08)', border:'1px solid rgba(216,90,48,.3)', padding:'16px 18px', marginBottom:'24px' }}>
            <p style={{ fontSize:'13px', fontWeight:300, color:PARCH, lineHeight:1.7, margin:0 }}>
              You were brought back here because your profile isn&apos;t finished yet — still missing{' '}
              <strong style={{ color:'GOLD' }}>{incompleteFields.map(f => FIELD_LABELS[f] || f).join(', ')}</strong>.
              Fill in the rest and hit Finish to unlock the rest of the site.
            </p>
          </div>
        )}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'16px', marginBottom:'18px' }}>
          <div style={{ fontSize:'10px', fontWeight:700, letterSpacing:'.2em', color:'rgba(201,168,76,.4)' }}>
            {screenIndex + 1} OF {screens.length} · {currentSection.toUpperCase()}
          </div>
          <div style={{ fontSize:'10px', letterSpacing:'.06em', color:autoSaveStatus === 'error' ? '#F09595' : DIM }}>
            {autoSaveStatus === 'saving' ? 'Saving draft…' : autoSaveStatus === 'error' ? 'Draft not saved' : 'Draft saved'}
          </div>
        </div>

        <div style={{ background:'rgba(201,168,76,.045)', border:`1px solid ${GLINE}`, padding:'16px 18px', marginBottom:'22px', borderRadius:'6px' }}>
        <div style={{ color:GOLD, fontSize:'9px', fontWeight:800, letterSpacing:'.16em', marginBottom:'7px' }}>WHY THIS SECTION MATTERS</div>
        <p style={{ color:DIM, fontSize:'12px', lineHeight:1.75, margin:0 }}>{sectionGuidance[currentSection]}</p>
        {nextSection && <p style={{ color:'rgba(247,244,238,.42)', fontSize:'10px', lineHeight:1.6, margin:'8px 0 0' }}>UP NEXT · {nextSection}</p>}
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'minmax(0,1fr)', gap:'28px', alignItems:'start' }}>
          <aside style={{ display:'flex', flexWrap:'wrap', gap:'6px', alignItems:'stretch', marginBottom:'6px' }}>
            <div style={{ width:'100%', fontSize:'9px', fontWeight:700, letterSpacing:'.18em', color:'rgba(201,168,76,.45)', marginBottom:'2px' }}>PROFILE BUILD</div>
            {sectionNames.map((name, idx) => {
              const start = sectionStarts[idx]
              const end = idx === sectionNames.length - 1 ? screens.length - 2 : sectionStarts[idx + 1] - 1
              const active = currentSection === name
              const complete = screenIndex > end
              const pct = Math.max(0, Math.min(100, Math.round(((screenIndex - start + 1) / Math.max(1, end - start + 1)) * 100)))
              return (
                <button key={name} onClick={() => jumpToSection(name)} style={{ textAlign:'left', padding:'10px 11px', border:'1px solid ' + (active ? 'rgba(201,168,76,.45)' : 'rgba(201,168,76,.10)'), background:active ? 'rgba(201,168,76,.08)' : 'transparent', color:active ? PARCH : DIM, fontFamily:'inherit', cursor:'pointer', borderRadius:'6px' }}>
                  <span style={{ display:'block', fontSize:'10px', fontWeight:700, letterSpacing:'.08em' }}>{complete ? '✓ ' : ''}{name}</span>
                  <span style={{ display:'block', fontSize:'9px', color:active ? 'rgba(247,244,238,.55)' : 'rgba(247,244,238,.28)', marginTop:'4px' }}>{pct}%</span>
                </button>
              )
            })}
            <button onClick={() => setScreenIndex(screens.length - 1)} style={{ textAlign:'left', padding:'10px 11px', border:'1px solid ' + (currentSection === 'Review' ? 'rgba(201,168,76,.45)' : 'rgba(201,168,76,.10)'), background:currentSection === 'Review' ? 'rgba(201,168,76,.08)' : 'transparent', color:currentSection === 'Review' ? PARCH : DIM, fontFamily:'inherit', cursor:'pointer', borderRadius:'6px', fontSize:'10px', fontWeight:700, letterSpacing:'.08em' }}>REVIEW</button>
          </aside>

          <div style={{ minWidth:0 }}>
            <ScreenBody
          screen={screen} form={form} set={set} toggleArr={toggleArr} updateListItem={updateListItem}
          selectAndAdvance={selectAndAdvance} goNext={goNext} skipCurrent={skipCurrent} saving={saving} saveError={saveError}
          photoUploading={photoUploading} photoError={photoError} fileRef={fileRef} uploadPhoto={uploadPhoto}
          cvUploading={cvUploading} cvError={cvError} cvFileRef={cvFileRef} uploadCV={uploadCV} downloadExistingCV={downloadExistingCV}
          isCandidate={isCandidate} isSpeaker={isSpeaker} isFacilitator={isFacilitator}
          tags={tags} videoLinks={videoLinks} handleFinish={handleFinish} consentRecorded={consentRecorded}
          onChangeTracks={() => { setEditingTracks(true); setScreenIndex(0) }}
        />
          </div>
        </div>

        <div style={{ display:'flex', gap:'12px', marginTop:'32px' }}>
          {screenIndex > 0 && screen.kind !== 'review' && (
            <button onClick={goBack} style={{ padding:'12px 20px', background:'transparent', border:`1px solid ${GLINE}`, color:'rgba(247,244,238,.4)', fontSize:'11px', fontWeight:700, letterSpacing:'.1em', cursor:'pointer', fontFamily:'inherit' }}>
              ← BACK
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Generic single-screen renderer — one question, one job ──────────────
// Debounced real verification (not just format checking) that a submitted
// video link is an actual playable video — via /api/verify-video-link,
// which calls YouTube's public oEmbed endpoint. Its own component (rather
// than inline in the link-list case) because it needs its own hooks —
// can't call useState/useEffect conditionally inside a switch case.
function VerifiedVideoInput({ url, onChange, onRemove, placeholder, removable, formatError }) {
  const [status, setStatus] = useState(null) // null | 'checking' | 'valid' | 'invalid'
  const [info, setInfo] = useState(null)

  useEffect(() => {
    const trimmed = url.trim()
    if (!trimmed || formatError) { setStatus(null); setInfo(null); return }
    setStatus('checking')
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/verify-video-link?url=${encodeURIComponent(trimmed)}`)
        const data = await res.json()
        setStatus(data.valid ? 'valid' : 'invalid')
        setInfo(data)
      } catch {
        setStatus(null)
      }
    }, 700)
    return () => clearTimeout(t)
  }, [url, formatError])

  return (
    <div>
      <div style={{ display:'flex', gap:'8px', marginBottom: formatError ? '4px' : '6px', alignItems:'center' }}>
        <input style={{ ...inputStyle, flex:1, marginBottom:0, ...(formatError ? { border:'1px solid GOLD' } : {}) }} value={url}
          placeholder={placeholder}
          onChange={e => onChange(e.target.value)} />
        {removable && (
          <button onClick={onRemove} style={{ ...ghostBtnStyle, padding:'0 12px', color:'GOLD', borderColor:'rgba(216,90,48,.3)' }}>✕</button>
        )}
      </div>
      {formatError && <ErrorText>{validatorError('youtube')}</ErrorText>}
      {!formatError && status === 'checking' && (
        <p style={{ fontSize:'11px', color:DIM, margin:'0 0 10px' }}>Checking link…</p>
      )}
      {!formatError && status === 'valid' && (
        <p style={{ fontSize:'11px', color:'GOLD', margin:'0 0 10px' }}>✓ Verified{info?.title ? ` — "${info.title}"` : ''}</p>
      )}
      {!formatError && status === 'invalid' && (
        <p style={{ fontSize:'11px', color:'GOLD', margin:'0 0 10px' }}>{info?.error || 'Couldn\u2019t verify this video.'}</p>
      )}
    </div>
  )
}

function ScreenBody(props) {
  const { screen, form, set, toggleArr, updateListItem, selectAndAdvance, goNext, skipCurrent, saving,
          photoUploading, photoError, fileRef, uploadPhoto,
          cvUploading, cvError, cvFileRef, uploadCV, downloadExistingCV,
          isSpeaker, tags, videoLinks, handleFinish, consentRecorded, onChangeTracks } = props

  const val = form[screen.key]

  switch (screen.kind) {

    case 'primary-track': {
      // Multi-select — any combination of the 3 paths is valid (the 3
      // singles, the 3 pairs, and all three together: 7 combinations total).
      // Picking more than one here gives a single profile listed across each
      // chosen marketplace, decided upfront rather than added later.
      const options = [
        { id:'candidate',   label:'Talent',      desc:'I want employers and recruiters to find me through ATB Connect.', color:'GOLD' },
        { id:'speaker',     label:'Speaker',     desc:'I want to be booked for events and conferences through ATB Spotlight.', color:GOLD },
        { id:'facilitator', label:'Facilitator', desc:'I want to be commissioned for L&D programmes through ATB Develop.', color:'GOLD' },
      ]
      const selected = form.active_tracks || []
      return (
        <div>
          <Title>How are you joining<br/><Em>Valoria?</Em></Title>
          <Sub>Pick any that fit — you can select more than one.</Sub>
          <div style={{ display:'flex', flexDirection:'column', gap:'12px', marginBottom:'8px' }}>
            {options.map(t => {
              const active = selected.includes(t.id)
              return (
                <div key={t.id} onClick={() => toggleArr('active_tracks', t.id)}
                  style={{ padding:'20px', border:`1.5px solid ${active ? t.color : GLINE}`, cursor:'pointer', background: active ? `${t.color}0f` : `${MID}66`, display:'flex', alignItems:'flex-start', gap:'14px', transition:'all .15s' }}>
                  <div style={{ width:'18px', height:'18px', marginTop:'2px', border:`2px solid ${active ? t.color : 'rgba(247,244,238,.25)'}`, borderRadius:'4px', background: active ? t.color : 'transparent', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                    {active && <span style={{ color: t.id === 'speaker' ? DARK : '#fff', fontSize:'11px', fontWeight:700 }}>✓</span>}
                  </div>
                  <div>
                    <div style={{ fontSize:'15px', fontWeight:600, color: active ? t.color : PARCH, marginBottom:'6px' }}>{t.label}</div>
                    <p style={{ fontSize:'13px', fontWeight:300, color:DIM, lineHeight:1.65, margin:0 }}>{t.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
          <ContinueBar onNext={goNext} nextDisabled={selected.length === 0} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'field-pair': {
      const allValid = screen.fields.every(fld => {
        const v = (form[fld.key] || '').toString().trim()
        const formatOk = !fld.validator || VALIDATORS[fld.validator](form[fld.key])
        return (!screen.required || v) && formatOk
      })
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <div style={{ display:'flex', flexDirection:'column', gap:'14px', marginBottom:'8px' }}>
            {screen.fields.map(fld => {
              const v = form[fld.key] || ''
              const trimmed = v.toString().trim()
              const formatOk = !fld.validator || VALIDATORS[fld.validator](v)
              const showError = trimmed && !formatOk
              return (
                <div key={fld.key}>
                  <input
                    type={fld.inputType || 'text'}
                    style={{ ...inputStyle, ...(showError ? { border:'1px solid GOLD' } : {}) }}
                    value={v} placeholder={fld.placeholder}
                    onChange={e => set(fld.key, e.target.value)}
                  />
                  {showError && <ErrorText>{validatorError(fld.validator)}</ErrorText>}
                </div>
              )
            })}
          </div>
          <ContinueBar onNext={goNext} nextDisabled={!allValid} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'text': {
      const trimmed = (val || '').trim()
      const formatOk = !screen.validator || VALIDATORS[screen.validator](val)
      const isValid = (!screen.required || trimmed) && formatOk
      const showError = trimmed && !formatOk
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <input
            autoFocus type={screen.inputType || 'text'} maxLength={screen.maxLength}
            style={{ ...inputStyle, ...(showError ? { border:'1px solid GOLD' } : {}) }}
            value={val || ''} placeholder={screen.placeholder}
            onChange={e => set(screen.key, e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && isValid) goNext() }}
          />
          {showError && <ErrorText>{validatorError(screen.validator)}</ErrorText>}
          {screen.maxLength && <CharCount val={val} max={screen.maxLength} />}
          <ContinueBar onNext={goNext} nextDisabled={!isValid} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'textarea': {
      const isValid = !screen.required || (val || '').trim()
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <textarea
            autoFocus maxLength={screen.maxLength}
            style={{ ...inputStyle, minHeight:'140px', resize:'vertical', lineHeight:1.7 }}
            value={val || ''} placeholder={screen.placeholder} onChange={e => set(screen.key, e.target.value)}
          />
          {screen.maxLength && <CharCount val={val} max={screen.maxLength} />}
          <ContinueBar onNext={goNext} nextDisabled={!isValid} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'select': {
      const isValid = !screen.required || !!val
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <select className="vi-select" value={val || ''} onChange={e => set(screen.key, e.target.value)} style={selectStyle}>
            <option value="" disabled>Select…</option>
            {screen.options.map(o => (
              typeof o === 'string'
                ? <option key={o} value={o}>{o}</option>
                : <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
          <ContinueBar onNext={goNext} nextDisabled={!isValid} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'currency-range': {
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <CurrencyRangeInput value={val} onChange={v => set(screen.key, v)} periodLabel={screen.period} />
          <ContinueBar onNext={goNext} nextDisabled={screen.required && !val} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'industry-pair': {
      const current = form.industry
      const preferred = form.preferred_industry
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.showCurrentIndustry && <>
            <Sub>Pick the closest fit to your current role — this powers marketplace search.</Sub>
            <div style={{ display:'flex', flexWrap:'wrap', gap:'8px', marginBottom:'28px' }}>
              {screen.options.map(o => <Chip key={o} label={o} on={current === o} onClick={() => set('industry', o)} color={GOLD} />)}
            </div>
          </>}
          {screen.showPreferredIndustry && <>
            <Sub>Which industry would you like to move into?</Sub>
            <div style={{ display:'flex', flexWrap:'wrap', gap:'8px', marginBottom:'8px' }}>
              {screen.options.map(o => <Chip key={o} label={o} on={preferred === o} onClick={() => set('preferred_industry', o)} color="GOLD" />)}
            </div>
          </>}
          <ContinueBar onNext={goNext} nextDisabled={(screen.showCurrentIndustry && !current) || (screen.showPreferredIndustry && !preferred)} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'single-chip': {
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <div style={{ display:'flex', flexWrap:'wrap', gap:'8px', marginBottom:'28px' }}>
            {screen.options.map(o => (
              <Chip key={o} label={o} on={val === o} onClick={() => selectAndAdvance(screen.key, o)} color={GOLD} />
            ))}
          </div>
        </div>
      )
    }

    case 'single-radio': {
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <div style={{ display:'flex', flexDirection:'column', gap:'10px', marginBottom:'8px' }}>
            {screen.options.map(o => {
              const active = val === o.value
              return (
                <div key={o.value} onClick={() => selectAndAdvance(screen.key, o.value)}
                  style={{ padding:'16px 18px', border:`1.5px solid ${active ? GOLD : GLINE}`, cursor:'pointer', background: active ? 'rgba(201,168,76,.08)' : `${MID}66`, fontSize:'14px', fontWeight:500, color: active ? GOLD : PARCH, transition:'all .15s' }}>
                  {o.label}
                </div>
              )
            })}
          </div>
        </div>
      )
    }

    case 'boolean': {
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <div style={{ display:'flex', gap:'12px', marginBottom:'8px' }}>
            {[{ label:'Yes', v:true }, { label:'No', v:false }].map(o => (
              <div key={o.label} onClick={() => selectAndAdvance(screen.key, o.v)}
                style={{ flex:1, padding:'20px', textAlign:'center', border:`1.5px solid ${val === o.v ? GOLD : GLINE}`, cursor:'pointer', background: val === o.v ? 'rgba(201,168,76,.08)' : `${MID}66`, fontSize:'14px', fontWeight:600, color: val === o.v ? GOLD : PARCH }}>
                {o.label}
              </div>
            ))}
          </div>
        </div>
      )
    }

    case 'multi-chip': {
      const arr = val || []
      const atMax = screen.max && arr.length >= screen.max
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <div style={{ display:'flex', flexWrap:'wrap', gap:'8px', marginBottom:'28px' }}>
            {screen.options.map(o => {
              const on = arr.includes(o)
              return <Chip key={o} label={o} on={on} color={screen.color || GOLD}
                disabled={!on && atMax}
                onClick={() => { if (!on && atMax) return; toggleArr(screen.key, o) }} />
            })}
          </div>
          <ContinueBar onNext={goNext} nextDisabled={screen.required && arr.length === 0} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'list': {
      const rows = val || []
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <div style={{ marginBottom:'16px' }}>
            {rows.map((row, i) => (
              <div key={i} style={{ display:'grid', gridTemplateColumns: `repeat(${screen.fields.length}, 1fr)`, gap:'10px', marginBottom:'10px' }}>
                {screen.fields.map(f => (
                  f.type === 'select' ? (
                    <select className="vi-select" key={f.key} style={selectStyle} value={row[f.key] || ''}
                      onChange={e => updateListItem(screen.key, i, f.key, e.target.value)}>
                      <option value="" disabled style={{ background:'#1A1A2E', color:'#F7F4EE' }}>{f.placeholder}</option>
                      {f.options.map(o => <option key={o} value={o} style={{ background:'#1A1A2E', color:'#F7F4EE' }}>{o}</option>)}
                    </select>
                  ) : (
                    <input key={f.key} style={inputStyle} placeholder={f.placeholder} value={row[f.key] || ''}
                      onChange={e => updateListItem(screen.key, i, f.key, e.target.value)} />
                  )
                ))}
              </div>
            ))}
            {rows.length < screen.max && (
              <button onClick={() => set(screen.key, [...rows, Object.fromEntries(screen.fields.map(f => [f.key, '']))])} style={ghostBtnStyle}>
                {screen.addLabel}
              </button>
            )}
          </div>
          <ContinueBar onNext={goNext} nextDisabled={screen.required && rows.length === 0} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'link-list': {
      const links = val || ['']
      const checks = links.map(url => !url.trim() || !screen.validator || VALIDATORS[screen.validator](url))
      const allValid = checks.every(Boolean)
      const hasOne = links.some(u => u.trim())
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <div style={{ marginBottom:'16px' }}>
            {links.map((url, i) => (
              <VerifiedVideoInput
                key={i}
                url={url}
                formatError={!checks[i]}
                removable={links.length > 1}
                placeholder={i === 0 ? (isSpeaker ? 'Intro / speaker reel URL' : 'YouTube link') : 'Additional video'}
                onChange={v => { const l = [...links]; l[i] = v; set(screen.key, l) }}
                onRemove={() => set(screen.key, links.filter((_,j) => j !== i))}
              />
            ))}
            {links.length < screen.max && (
              <button onClick={() => set(screen.key, [...links, ''])} style={ghostBtnStyle}>+ Add video</button>
            )}
          </div>
          <ContinueBar onNext={goNext} nextDisabled={!allValid || (screen.required && !hasOne)} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'photo': {
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <div style={{ display:'flex', alignItems:'center', gap:'20px', marginBottom:'8px' }}>
            <div style={{ width:'90px', height:'90px', borderRadius:'50%', border:`2px solid ${GOLD}`, background:MID, overflow:'hidden', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, fontSize:'24px', fontWeight:700, color:GOLD }}>
              {form.photo_url ? <img src={form.photo_url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : getInitials(form.display_name)}
            </div>
            <div>
              <button onClick={() => fileRef.current?.click()} disabled={photoUploading} style={{ ...ghostBtnStyle, marginBottom:'6px' }}>
                {photoUploading ? 'Uploading…' : form.photo_url ? 'Change photo' : 'Upload photo'}
              </button>
              <p style={{ fontSize:'11px', color:DIM, margin:0, lineHeight:1.6 }}>JPG or PNG. Square crop recommended. At least 400×400px.</p>
              {photoError && <p style={{ fontSize:'11px', color:'#F09595', margin:'6px 0 0', lineHeight:1.5 }}>{photoError}</p>}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" style={{ display:'none' }} onChange={e => e.target.files[0] && uploadPhoto(e.target.files[0])} />
            </div>
          </div>
          <ContinueBar onNext={goNext} nextDisabled={photoUploading || (screen.required && !form.photo_url)} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'cv': {
      const fileLabel = form.cv_filename || (form.cv_url ? 'CV on file' : null)
      return (
        <div>
          <Title>{screen.title}</Title>
          {screen.sub && <Sub>{screen.sub}</Sub>}
          <div style={{ display:'flex', alignItems:'center', gap:'16px', marginBottom:'8px', flexWrap:'wrap' }}>
            <button onClick={() => cvFileRef.current?.click()} disabled={cvUploading} style={ghostBtnStyle}>
              {cvUploading ? 'Uploading…' : form.cv_url ? 'Replace CV' : 'Upload CV'}
            </button>
            {fileLabel && (
              <button onClick={downloadExistingCV} style={{ ...ghostBtnStyle, borderColor:'rgba(29,158,117,.4)', color:'GOLD' }}>
                ✓ {fileLabel}
              </button>
            )}
            <input ref={cvFileRef} type="file" accept="application/pdf,.doc,.docx" style={{ display:'none' }} onChange={e => e.target.files[0] && uploadCV(e.target.files[0])} />
          </div>
          <p style={{ fontSize:'11px', color:DIM, margin:0, lineHeight:1.6 }}>PDF or Word, up to 10MB. Stored privately and added to your Valoria evidence record for review; never shown publicly.</p>
          {cvError && <p style={{ fontSize:'11px', color:'#F09595', margin:'6px 0 0', lineHeight:1.5 }}>{cvError}</p>}
          <ContinueBar onNext={goNext} nextDisabled={cvUploading || (screen.required && !form.cv_url)} saving={saving} onSkip={!screen.required ? skipCurrent : null} />
        </div>
      )
    }

    case 'review': {
      return <ReviewScreen {...props} tags={tags} videoLinks={videoLinks} handleFinish={handleFinish} consentRecorded={consentRecorded} onChangeTracks={onChangeTracks} />
    }

    default:
      return null
  }
}

function ReviewScreen({ form, isCandidate, isSpeaker, isFacilitator, tags, videoLinks, handleFinish, saving, saveError, set, consentRecorded, onChangeTracks }) {
  return (
    <div>
      <Title>Review &amp;<br/><Em>submit.</Em></Title>
      <Sub>Confirm your details. Eligible profiles are listed automatically after submission when valid public-display consent is recorded and the listing requirements are met. No separate visibility setting or administrator approval is required.</Sub>

      <div style={{ background:MID, color:PARCH, padding:'20px', marginBottom:'24px', border:`1px solid ${GLINE}` }}>
        <div style={{ display:'flex', alignItems:'center', gap:'12px', marginBottom:'12px' }}>
          <div style={{ width:'44px', height:'44px', borderRadius:'50%', background:'#0F0F1A', color:GOLD, display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:'14px', overflow:'hidden', flexShrink:0 }}>
            {form.photo_url ? <img src={form.photo_url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : getInitials(form.display_name)}
          </div>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:'12px', color:GOLD, fontWeight:500, marginBottom:'2px' }}>{form.headline || 'Your headline'}</div>
            {form.location && <div style={{ fontSize:'11px', color:'#5F5E5A' }}>📍 {form.location}</div>}
          </div>
          <div style={{ fontSize:'11px', fontWeight:700, color:'GOLD' }}>● Open</div>
        </div>
        {tags.length > 0 && (
          <div style={{ display:'flex', flexWrap:'wrap', gap:'6px', marginBottom:'10px' }}>
            {tags.slice(0,5).map(t => <span key={t} style={{ padding:'4px 10px', border:`1px solid ${GLINE}`, fontSize:'11px', color:PARCH, background:'rgba(255,255,255,.04)' }}>{t}</span>)}
          </div>
        )}
        {form.bio && <p style={{ fontSize:'12px', color:'#444441', lineHeight:1.6, margin:'0 0 12px' }}>{form.bio.slice(0,120)}{form.bio.length > 120 ? '…' : ''}</p>}
      </div>

      <div style={{ background:MID, border:`1px solid ${GLINE}`, padding:'20px', marginBottom:'24px' }}>
        <div style={{ fontSize:'9px', fontWeight:700, letterSpacing:'.18em', color:'rgba(201,168,76,.45)', marginBottom:'16px' }}>PROFILE SUMMARY</div>
        {[
          { label:'Tracks', value: form.active_tracks.map(t => t.charAt(0).toUpperCase()+t.slice(1)).join(', ') || '—' },
          { label:'Current industry', value: form.industry || '—' },
          { label:'Preferred industry', value: form.preferred_industry || '—' },
          { label:'Experience', value: form.years_experience ? `${form.years_experience} yrs` : '—' },
          { label:'Languages', value: form.languages.length > 0 ? form.languages.join(', ') : '—' },
          { label:'Skills / topics', value: tags.length > 0 ? `${tags.length} selected` : '—' },
          { label:'Photo', value: form.photo_url ? 'Uploaded ✓' : 'Not uploaded' },
          { label:'Videos', value: videoLinks.length > 0 ? `${videoLinks.length} link(s)` : 'None' },
          ...(isCandidate ? [{ label:'Salary range', value: form.salary_expectation || '—' }] : []),
          ...(isSpeaker || isFacilitator ? [{ label:'Fee range', value: form.fee_range || '—' }] : []),
        ].map(row => (
          <div key={row.label} style={{ display:'flex', justifyContent:'space-between', padding:'8px 0', borderBottom:`1px solid ${GLINE}` }}>
            <span style={{ fontSize:'12px', color:DIM }}>{row.label}</span>
            <span style={{ fontSize:'12px', fontWeight:500, color:PARCH }}>{row.value}</span>
          </div>
        ))}
      </div>

      <button onClick={onChangeTracks} style={{ background:'none', border:'none', color:GOLD, fontSize:'12px', cursor:'pointer', fontFamily:'inherit', textDecoration:'underline', padding:0, marginBottom:'24px', display:'block' }}>
        Change your paths →
      </button>

      {/* Someone who signed up through the assessment app already has a
          valu_index/designation/assessment_completed_at on this row —
          previously this block ignored that entirely and told every single
          person to go take the assessment, even people who'd already
          scored and were sitting in front of their own result. */}
      {form.assessment_completed_at ? (
        <div style={{ background:'rgba(29,158,117,.06)', border:'1px solid rgba(29,158,117,.3)', padding:'20px', marginBottom:'24px' }}>
          <div style={{ fontSize:'9px', fontWeight:700, letterSpacing:'.18em', color:'GOLD', marginBottom:'10px' }}>VALU INDEX — COMPLETE</div>
          <p style={{ fontSize:'13px', fontWeight:300, color:DIM, lineHeight:1.7, margin:'0 0 6px' }}>
            Your VALU Index score is <strong style={{ color:PARCH }}>{form.valu_index}</strong>
            {form.designation ? <> — <strong style={{ color:'GOLD' }}>{form.designation}</strong></> : null}.
          </p>
          <p style={{ fontSize:'12px', fontWeight:300, color:DIM, lineHeight:1.6, margin:0 }}>
            A completed taster can support a Basic listing. Full VALU Index insight and Full-tier benefits require a current full VALU Index. Public display follows your recorded public-display consent and the applicable identity, eligibility and listing checks.
          </p>
        </div>
      ) : (
        <div style={{ background:'rgba(201,168,76,.05)', border:`1px solid ${GLINE}`, padding:'20px', marginBottom:'24px' }}>
          <div style={{ fontSize:'9px', fontWeight:700, letterSpacing:'.18em', color:'rgba(201,168,76,.45)', marginBottom:'10px' }}>NEXT — COMPLETE YOUR VALU INDEX</div>
          <p style={{ fontSize:'13px', fontWeight:300, color:DIM, lineHeight:1.7, margin:'0 0 14px' }}>
            A completed taster linked to your account can support a Basic listing. Continue with the Full VALU Index to receive your official points, PRIME insight and Full-tier benefits. Public display follows your recorded public-display consent and the applicable identity and listing checks.
          </p>
          <AssessmentStartLink href="/dashboard" dashboardOnly style={{ fontSize:'11px', fontWeight:700, letterSpacing:'.12em', color:GOLD, textDecoration:'none' }}>
            COMPLETE THE FULL VALU INDEX →
          </AssessmentStartLink>
        </div>
      )}



      {consentRecorded ? (
        <p style={{ fontSize:'13px', color:'GOLD', lineHeight:1.7, margin:'0 0 28px' }}>
          ✓ Public-display consent is already on record. No further visibility approval is required.
        </p>
      ) : (
        <label style={{ display:'flex', alignItems:'flex-start', gap:'12px', cursor:'pointer', marginBottom:'28px' }}>
          <input type="checkbox" checked={form.consent} onChange={e => set('consent', e.target.checked)} style={{ width:'16px', height:'16px', accentColor:GOLD, marginTop:'2px', flexShrink:0 }} />
          <span style={{ fontSize:'13px', fontWeight:300, color:DIM, lineHeight:1.7 }}>
            {PUBLIC_PROFILE_CONSENT_TEXT}
          </span>
        </label>
      )}

      {saveError && (
        <p style={{ fontSize:'12px', color:'#F09595', margin:'0 0 14px', lineHeight:1.6 }}>{saveError}</p>
      )}

      <button onClick={handleFinish} disabled={!form.consent || saving}
        style={{ display:'block', width:'100%', padding:'16px', background: form.consent && !saving ? GOLD : 'rgba(201,168,76,.2)', color: form.consent && !saving ? DARK : 'rgba(201,168,76,.4)', fontSize:'12px', fontWeight:700, letterSpacing:'.14em', border:'none', cursor: form.consent && !saving ? 'pointer' : 'not-allowed', fontFamily:'inherit' }}>
        {saving ? 'SUBMITTING…' : 'SUBMIT PROFILE'}
      </button>
    </div>
  )
}

// ── Shared small pieces ───────────────────────────────────────────────────
function Title({ children }) { return <h1 style={{ fontSize:'clamp(26px,4vw,38px)', fontWeight:200, color:PARCH, lineHeight:1.15, letterSpacing:'-.02em', marginBottom:'12px' }}>{children}</h1> }
function Em({ children }) { return <em style={{ fontStyle:'italic', color:GOLD }}>{children}</em> }
function Sub({ children }) { return <p style={{ fontSize:'14px', fontWeight:300, color:DIM, lineHeight:1.75, marginBottom:'28px' }}>{children}</p> }

function CharCount({ val, max }) {
  const len = (val || '').length
  return <div style={{ fontSize:'10px', color: len > max * 0.9 ? GOLD : 'rgba(247,244,238,.25)', textAlign:'right', margin:'4px 0 20px' }}>{len} / {max}</div>
}

function ErrorText({ children }) {
  return <div style={{ fontSize:'12px', color:'GOLD', margin:'-2px 0 16px' }}>{children}</div>
}

function Chip({ label, on, onClick, color, disabled }) {
  return (
    <div onClick={disabled ? undefined : onClick} style={{ padding:'9px 15px', border:`1px solid ${on ? color : 'rgba(201,168,76,.14)'}`, fontSize:'13px', color: on ? color : 'rgba(247,244,238,.5)', background: on ? `${color}12` : 'transparent', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.35 : 1, userSelect:'none', transition:'all .12s' }}>
      {label}
    </div>
  )
}

function ContinueBar({ onNext, onSkip, nextDisabled, saving }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:'16px', marginTop:'8px', flexWrap:'wrap' }}>
      <button onClick={onNext} disabled={nextDisabled || saving}
        style={{ padding:'14px 32px', background: !nextDisabled && !saving ? GOLD : 'rgba(201,168,76,.2)', color: !nextDisabled && !saving ? DARK : 'rgba(201,168,76,.4)', fontSize:'12px', fontWeight:700, letterSpacing:'.14em', border:'none', cursor: !nextDisabled && !saving ? 'pointer' : 'not-allowed', fontFamily:'inherit' }}>
        {saving ? 'SAVING…' : 'CONTINUE →'}
      </button>
      {onSkip && <button type="button" onClick={onSkip} disabled={saving}
        style={{ padding:'14px 18px', background:'transparent', color:DIM, fontSize:'11px', fontWeight:700, letterSpacing:'.12em', border:`1px solid ${GLINE}`, cursor:saving ? 'not-allowed' : 'pointer', fontFamily:'inherit' }}>
        SKIP FOR NOW →
      </button>}
    </div>
  )
}

const inputStyle = { width:'100%', padding:'14px 16px', background:'rgba(255,255,255,.04)', border:'1px solid rgba(201,168,76,.2)', color:PARCH, fontSize:'15px', fontFamily:'var(--font,Raleway,sans-serif)', outline:'none', boxSizing:'border-box', marginBottom:'8px' }
const selectStyle = { ...inputStyle, cursor:'pointer' }
const ghostBtnStyle = { padding:'10px 20px', background:'transparent', border:'1px solid rgba(201,168,76,.2)', color:'rgba(247,244,238,.5)', fontSize:'11px', fontWeight:700, letterSpacing:'.1em', cursor:'pointer', fontFamily:'var(--font,Raleway,sans-serif)' }

// ── Currency-aware amount range, used by salary_expectation and fee_range ──
// The underlying DB column is still a plain text string (no schema change
// needed), but the input itself is now a currency dropdown + two number
// fields instead of one free-text box with a hardcoded ₦ or $ in the
// placeholder — previously a candidate paid in Naira and a speaker quoting
// in Dollars were typing into the exact same unstructured field.
function parseCurrencyRange(str) {
  if (!str) return { currency:'NGN', min:'', max:'' }
  const m = str.match(/^(NGN|USD|GBP|EUR|KES|GHS|ZAR)\s[^\d]*([\d,]*)\s?(?:\u2013\s?[^\d]*([\d,]*))?/)
  if (!m) return { currency:'NGN', min:'', max:'', legacy: str }
  return { currency:m[1], min:(m[2]||'').replace(/,/g,''), max:(m[3]||'').replace(/,/g,'') }
}
function formatCurrencyRange({ currency, min, max }, periodLabel) {
  const sym = CURRENCIES.find(c => c.code === currency)?.symbol || currency
  const fmt = n => n ? Number(n).toLocaleString() : ''
  if (!min && !max) return ''
  if (min && max) return `${currency} ${sym}${fmt(min)} \u2013 ${sym}${fmt(max)}${periodLabel ? ' / ' + periodLabel : ''}`
  return `${currency} ${sym}${fmt(min || max)}${periodLabel ? ' / ' + periodLabel : ''}`
}
function CurrencyRangeInput({ value, onChange, periodLabel }) {
  const parsed = parseCurrencyRange(value)
  const [currency, setCurrency] = useState(parsed.currency)
  const [min, setMin] = useState(parsed.min)
  const [max, setMax] = useState(parsed.max)

  function commit(next) {
    const merged = { currency, min, max, ...next }
    onChange(formatCurrencyRange(merged, periodLabel))
  }

  return (
    <div>
      {parsed.legacy && (
        <p style={{ fontSize:'11px', color:DIM, margin:'0 0 10px' }}>
          Currently saved: <span style={{ color:PARCH }}>{parsed.legacy}</span> — update below to replace it.
        </p>
      )}
      <div style={{ display:'grid', gridTemplateColumns:'110px 1fr 1fr', gap:'10px', marginBottom:'6px' }}>
        <select className="vi-select" value={currency} onChange={e => { setCurrency(e.target.value); commit({ currency:e.target.value }) }} style={selectStyle}>
          {CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.code} {c.symbol}</option>)}
        </select>
        <input type="number" min="0" inputMode="numeric" style={inputStyle} placeholder="Min" value={min}
          onChange={e => { setMin(e.target.value); commit({ min:e.target.value }) }} />
        <input type="number" min="0" inputMode="numeric" style={inputStyle} placeholder="Max" value={max}
          onChange={e => { setMax(e.target.value); commit({ max:e.target.value }) }} />
      </div>
      {periodLabel && <p style={{ fontSize:'11px', color:DIM, margin:0 }}>per {periodLabel}</p>}
    </div>
  )
}
