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

  test('does not repeat saved contact, biography, experience, or language details', () => {
    expect(setup).toContain("...(existing.phone ? ['phone'] : []),")
    expect(setup).toContain("...(existing.bio ? ['bio'] : []),")
    expect(setup).toContain("...(existing.languages?.length ? ['languages'] : []),")
    expect(setup).toContain("...(existing.experience_years != null ? ['years_experience'] : []),")
    expect(setup).toContain("if (!prefilledFields.includes('phone'))")
    expect(setup).toContain("if (!prefilledFields.includes('bio'))")
    expect(setup).toContain("if (!prefilledFields.includes('languages'))")
  })

  test('does not render empty industry or location screens when every field is already saved', () => {
    expect(setup).toContain('if (showCurrentIndustry || showPreferredIndustry)')
    expect(setup).toContain('if (remainingLocationFields.length)')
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
})
