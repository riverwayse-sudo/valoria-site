const fs = require('fs')
const path = require('path')

const read = relative => fs.readFileSync(path.join(process.cwd(), relative), 'utf8')

describe('Cloudflare production UI audit isolation', () => {
  test('uses only the canonical production origin and cannot target staging', () => {
    const audit = read('scripts/design-route-audit.mjs')
    expect(audit).toContain('PRODUCTION_SITE_URL')
    expect(audit).toContain('Cloudflare production read-only')
    expect(audit).toContain('const expectedHost = new URL(base).hostname')
    expect(audit).not.toMatch(/STAGING_SITE_URL|STAGING_ASSESSMENT_URL|staging\\.valoriainstitute\\.com/i)
  })
})
