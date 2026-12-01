const fs = require('fs')
const path = require('path')
const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

describe('responsive interactive control sizing', () => {
  test('cookie preference actions use 48px targets', () => {
    const consent = read('src/components/ConsentManager.jsx')
    expect(consent).toContain('minHeight:48')
    expect(consent).not.toContain('minHeight:40')
  })

  test('navigation and marketplace shortlist actions are included in the 48px contract', () => {
    const styles = read('src/app/pages.css')
    expect(styles).toContain('html body .nav-link')
    expect(styles).toContain('html body .nav-cta')
    expect(styles).toContain('html body .shortlistCta')
    expect(styles).toContain('min-block-size: 48px')
  })

  test('staging browser audit measures navigation and shortlist action targets', () => {
    const audit = read('scripts/staging-browser-audit.mjs')
    expect(audit).toContain('.nav-link')
    expect(audit).toContain('.shortlistCta')
    expect(audit).toContain('control.height < 48')
  })
})
