const fs = require('fs')
const path = require('path')
const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

describe('production accessibility audit corrections', () => {
  test('feedback copy and labels meet readable contrast requirements', () => {
    const page = read('src/app/feedback/page.jsx')
    expect(page).toContain("const DIM = 'rgba(247,244,238,.82)'")
    expect(page).toContain("color: '#E2C97E'")
    for (const id of ['feedback-most-valuable', 'feedback-improvements', 'feedback-name', 'feedback-email']) {
      expect(page).toContain(`htmlFor="${id}"`)
      expect(page).toContain(`id="${id}"`)
    }
  })

  test('muted marketplace text uses a darker accessible neutral', () => {
    const css = read('src/components/MarketplaceDirectory.module.css')
    expect(css).not.toContain('#8A8578')
    expect(css).not.toContain('#6F6A60')
    expect(css).toContain('#625D54')
    expect(css).not.toContain('opacity:.82')
  })

  test('action alignment audit excludes navigation from button measurements', () => {
    const audit = read('scripts/design-route-audit.mjs')
    expect(audit).toContain(".filter(element => !element.closest('nav,[role="navigation"]'))")
  })

  test('shared content wrapper does not create an extra named region', () => {
    const layout = read('src/app/layout.jsx')
    expect(layout).not.toContain('role="region" aria-label="Main content"')
  })

  test('event poster has a valid accessible group role', () => {
    const poster = read('src/components/EventPoster.jsx')
    expect(poster).toContain('role="group" aria-label={`')
  })

  test('legacy about URL resolves to the current institutional page', () => {
    const config = read('next.config.js')
    expect(config).toContain("{ source: '/about', destination: '/about-us', permanent: true }")
  })
})
