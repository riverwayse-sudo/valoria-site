import fs from 'node:fs'
import path from 'node:path'

const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

describe('Valoria shared content alignment contract', () => {
  test('one grid stylesheet and one alignment layer are loaded globally', () => {
    const layout = read('src/app/layout.jsx')
    expect(layout.match(/grid-system\\.css/g)).toHaveLength(1)
    expect(layout).toContain("import '../styles/content-alignment.css'")
  })

  test('legacy content wrappers resolve to the shared 1320px grid width', () => {
    const css = read('src/styles/content-alignment.css')
    expect(css).toContain('.page-section-inner')
    expect(css).toContain('.journey-shell')
    expect(css).toContain('.session-showcase-inner')
    expect(css).toContain('max-width: var(--vi-content-max-width)')
  })

  test('two-column page content and editorial cards use measured grid tracks', () => {
    const css = read('src/styles/content-alignment.css')
    expect(css).toContain('grid-template-columns: repeat(12, minmax(0, 1fr))')
    expect(css).toContain('grid-column: span 6')
    expect(css).toContain('@media (max-width: 767px)')
    expect(css).toContain('grid-column: 1 / -1')
  })
})
