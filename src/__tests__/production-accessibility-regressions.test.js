const fs = require('fs')
const path = require('path')

const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

describe('production accessibility regressions', () => {
  test('shared content wrapper does not create a region landmark around page landmarks', () => {
    const layout = read('src/app/layout.jsx')
    expect(layout).toContain('id="site-content-start"')
    expect(layout).not.toContain('role="region" aria-label="Main content"')
  })

  test('action buttons are centred while navigation triggers retain their editorial alignment', () => {
    const css = read('src/styles/globals.css')
    expect(css).toContain('html body button:not(.nav-trigger)')
    expect(css).toContain('justify-content: center !important')
    expect(css).toContain('html body .nav-trigger { text-align: left !important; }')
  })

  test('feedback form controls are programmatically associated with visible labels', () => {
    const page = read('src/app/feedback/page.jsx')
    for (const id of ['feedback-most-valuable', 'feedback-improvements', 'feedback-name', 'feedback-email']) {
      expect(page).toContain(`htmlFor="${id}"`)
      expect(page).toContain(`id="${id}"`)
    }
  })

  test('event poster accessible name is attached to a named group role', () => {
    const poster = read('src/components/EventPoster.jsx')
    expect(poster).toContain('role="group" aria-label={`')
  })

  test('legacy about URL redirects to the current institutional page', () => {
    const config = read('next.config.js')
    expect(config).toContain("{ source: '/about', destination: '/about-us', permanent: true }")
  })

  test('production audit excludes navigation links from action-button alignment checks', () => {
    const audit = read('scripts/design-route-audit.mjs')
    expect(audit).toContain(".filter(element => !element.closest('nav,[role=\"navigation\"]'))")
    expect(audit).toContain('summary: node.failureSummary')
  })
})
