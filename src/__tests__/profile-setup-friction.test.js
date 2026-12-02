const fs = require('fs')
const path = require('path')

const setup = fs.readFileSync(path.join(process.cwd(), 'src/app/profile/setup/page.jsx'), 'utf8')
const progressive = fs.readFileSync(path.join(process.cwd(), 'src/app/profile/onboarding/page.jsx'), 'utf8')

describe('professional profile setup friction controls', () => {
  test('does not ask again for identity fields already captured in progressive onboarding', () => {
    expect(setup).toContain("...(existing.current_job_title ? ['current_job_title'] : []),")
    expect(setup).toContain("...(existing.headline ? ['headline'] : []),")
    expect(setup).toContain("if (!prefilledFields.includes('current_job_title'))")
    expect(setup).toContain("if (!prefilledFields.includes('headline'))")
    expect(progressive).toContain('headline: form.current_job_title.trim(),')
  })

  test('location and experience can be skipped', () => {
    expect(setup).toContain("key:'location', kind:'field-pair'")
    expect(setup).toContain("{ key:'years_experience', placeholder:'Years of experience'")
    expect(setup).toMatch(/key:'location',[\s\S]*?validator:'number'[\s\S]*?required:false/)
  })

  test('credentials and external profile links are optional', () => {
    expect(setup).toContain("title:'Any certifications or credentials?'")
    expect(setup).toContain("placeholder:'PMP, Google Analytics, HubSpot Marketing', required:false")
    expect(setup).toContain("title:'LinkedIn, and a personal site or portfolio?'")
    expect(setup).toContain("{ key:'website_url', placeholder:'https://yourwebsite.com', inputType:'url', validator:'url' },\n  ], required:false })")
  })

  test('optional screens expose a working skip action that saves before advancing', () => {
    expect(setup).toContain('async function skipCurrent()')
    expect(setup).toContain('const saved = await saveProgress(nextForm)')
    expect(setup).toContain('onSkip={!screen.required ? skipCurrent : null}')
    expect(setup).toContain('SKIP FOR NOW →')
  })

  test('speaker, facilitator and candidate enrichment questions are genuinely optional', () => {
    for (const key of ['languages', 'past_events', 'past_clients', 'youtube_links', 'salary_expectation', 'fee_range']) {
      const screen = new RegExp(`key:'${key}'[\\s\\S]*?required:false`)
      expect(setup).toMatch(screen)
    }
  })

  test('skipping optional industry details clears only the unanswered industry fields', () => {
    expect(setup).toContain("} else if (screen.kind === 'industry-pair') {")
    expect(setup).toContain("if (screen.showCurrentIndustry) nextForm.industry = ''")
    expect(setup).toContain("if (screen.showPreferredIndustry) nextForm.preferred_industry = ''")
    expect(setup).toContain('const saved = await saveProgress(nextForm)')
  })})
