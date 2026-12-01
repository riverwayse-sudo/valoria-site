const { getValuSiteOrigin } = require('../lib/valu-site-origin.cjs')

describe('canonical Valoria origin for VALU journeys', () => {
  test('maps the legacy Vercel hostname to the production custom domain', () => {
    expect(getValuSiteOrigin('https://valoria-final.vercel.app/api/valu-taster/complete'))
      .toBe('https://valoriainstitute.com')
  })

  test('keeps production aliases on the canonical production domain', () => {
    expect(getValuSiteOrigin('https://www.valoriainstitute.com/valu/register'))
      .toBe('https://valoriainstitute.com')
    expect(getValuSiteOrigin('https://valoriainstitute.com/valu/register'))
      .toBe('https://valoriainstitute.com')
  })

  test('keeps staging isolated from production', () => {
    expect(getValuSiteOrigin('https://staging.valoriainstitute.com/api/valu-taster/complete'))
      .toBe('https://staging.valoriainstitute.com')
  })

  test('allows local development but rejects unknown preview and external hosts', () => {
    expect(getValuSiteOrigin('http://localhost:3000/api/valu-taster/start'))
      .toBe('http://localhost:3000')
    expect(getValuSiteOrigin('https://valoria-git-fix-branch.vercel.app/api/valu-taster/start'))
      .toBeNull()
    expect(getValuSiteOrigin('https://evil.example/api/valu-taster/start'))
      .toBeNull()
  })
})
