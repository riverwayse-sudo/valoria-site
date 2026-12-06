const fs = require('fs')
const path = require('path')

function read(relative) {
  return fs.readFileSync(path.join(process.cwd(), relative), 'utf8')
}

describe('Valoria shared content alignment contract', () => {
  test('the global layout loads the grid and its alignment layer exactly once', () => {
    const layout = read('src/app/layout.jsx')
    expect((layout.split("import '../styles/grid-system.css'").length - 1)).toBe(1)
    expect(layout).toContain("import '../styles/content-alignment.css'")
  })

  test('public page shells share the measured maximum width and outer gutters', () => {
    const css = read('src/styles/content-alignment.css')
    for (const selector of ['.page-hero-inner', '.page-section-inner', '.valu-wrap', '.vs-shell', '.journey-shell', '.session-showcase-inner', '.session-series-inner']) {
      expect(css).toContain(selector)
    }
    expect(css).toContain('--vi-content-max-width: var(--vi-grid-max-width, 1320px)')
    expect(css).toContain('margin-inline: auto')
  })

  test('content columns use the responsive grid and collapse on mobile', () => {
    const css = read('src/styles/content-alignment.css')
    expect(css).toContain('grid-template-columns: repeat(12, minmax(0, 1fr))')
    expect(css).toContain('grid-column: span 6')
    expect(css).toContain('@media (max-width: 767px)')
    expect(css).toContain('grid-column: 1 / -1')
  })

  test('homepage hero and section headings share measured column proportions', () => {
    const css = read('src/styles/content-alignment.css')
    expect(css).toContain('grid-template-columns: minmax(0, 7fr) minmax(0, 5fr)')
    expect(css).toContain('.home-section-heading')
  })
})
