const fs = require('node:fs')
const path = require('node:path')
const {
  getCapabilityEvidenceSummary,
} = require('../lib/profile-capability-evidence.cjs')

const directorySource = fs.readFileSync(
  path.join(__dirname, '../components/MarketplaceDirectory.jsx'),
  'utf8',
)

describe('public marketplace capability language', () => {
  test('published profile details are not represented as admin-verified evidence', () => {
    const summary = getCapabilityEvidenceSummary({
      topics: ['Strategy'],
      format_capabilities: ['Keynote'],
    }, 'speaker')

    expect(summary).toContain('published profile details')
    expect(summary).not.toContain('published capability evidence')
  })

  test('the directory explicitly labels participant-selected capabilities', () => {
    expect(directorySource).toContain('DECLARED CAPABILITIES')
    expect(directorySource).toContain('SPECIALIST CAPABILITY DETAILS')
    expect(directorySource).not.toContain('SPECIALIST CAPABILITY EVIDENCE')
  })

  test('directory marketing copy does not overstate declared expertise as demonstrated', () => {
    expect(directorySource).not.toContain('demonstrated capability')
    expect(directorySource).not.toContain('Facilitation topics, programmes and client evidence')
  })
})
