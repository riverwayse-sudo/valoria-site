const fs = require('fs')
const path = require('path')

function read(relative) {
  return fs.readFileSync(path.join(process.cwd(), relative), 'utf8')
}

describe('Valoria homepage 12/8/4 composition grid', () => {
  test('homepage loads the dedicated grid composition layer after its base styles', () => {
    const page = read('src/app/page.jsx')
    expect(page.indexOf("import './home.css'")).toBeGreaterThan(-1)
    expect(page.indexOf("import './home-grid-alignment.css'")).toBeGreaterThan(page.indexOf("import './home.css'"))
  })

  test('hero, section heading, pathway cards and VALU conversion use shared grid tracks', () => {
    const css = read('src/app/home-grid-alignment.css')
    expect(css).toContain('repeat(var(--vi-grid-columns, 12), minmax(0, 1fr))')
    expect(css).toContain('.hero-slider .hero-inner > :first-child')
    expect(css).toContain('.home-section-heading > p')
    expect(css).toContain('.home-pathways .home-pathway-card')
    expect(css).toContain('.valu-conversion .valu-conversion-card')
    expect(css).toContain('grid-column: span 7')
    expect(css).toContain('grid-column: span 5')
    expect(css).toContain('grid-column: span 4')
  })

  test('tablet and mobile use explicit 8-track and 4-track layouts', () => {
    const css = read('src/app/home-grid-alignment.css')
    expect(css).toContain('@media (max-width: 1023px)')
    expect(css).toContain('grid-template-columns: repeat(8, minmax(0, 1fr))')
    expect(css).toContain('@media (max-width: 767px)')
    expect(css).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))')
    expect(css).toContain('grid-column: 1 / -1')
  })
})
