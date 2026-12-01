const fs = require('fs')
const path = require('path')
const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

describe('responsive interactive control sizing', () => {
  test('shared public action controls retain 48px minimum targets', () => {
    const styles = read('src/app/pages.css')
    expect(styles).toContain('RESPONSIVE ACTION-CONTROL SIZE CONTRACT')
    expect(styles).toContain('min-block-size: 48px')
    expect(styles).toContain('html body .vi-nav .nav-trigger')
    expect(styles).toContain('html body .vi-nav .nav-cta')
    expect(styles).toContain('html body .vi-footer a.uf-cta')
  })

  test('marketplace tabs, filters and shortlist actions meet the 48px baseline', () => {
    const styles = read('src/components/MarketplaceDirectory.module.css')
    expect(styles).toMatch(/\.tabs a[\s\S]*?min-height:\s*48px/)
    expect(styles).toMatch(/\.controls input[\s\S]*?min-height:\s*48px/)
    expect(styles).toMatch(/\.shortlistCta[\s\S]*?min-height:\s*48px/)
  })

  test('cookie preference actions retain 48px targets', () => {
    const consent = read('src/components/ConsentManager.jsx')
    expect(consent).toContain('minHeight:48')
    expect(consent).not.toContain('minHeight:40')
  })

  test('mobile button variants retain a 48px baseline', () => {
    const styles = read('src/styles/design-constitution.css')
    expect(styles).toContain('min-height:48px;padding-inline:20px')
  })
})
