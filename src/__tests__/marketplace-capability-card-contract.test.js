const fs = require('fs')
const path = require('path')

const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8')

describe('three-lane capability display contract', () => {
  test('marketplace cards show Talent, Speaker and Facilitator with selected state', () => {
    const cards = read('src/components/MarketplaceDirectory.jsx')
    expect(cards).toContain("['candidate','Talent']")
    expect(cards).toContain("['speaker','Speaker']")
    expect(cards).toContain("['facilitator','Facilitator']")
    expect(cards).toContain('capabilityBadges.map')
    expect(cards).toContain('styles.capabilityUnselected')
    expect(cards).not.toContain('capabilityBadges.filter')
  })

  test('homepage profile rail moves seamlessly on desktop and remains accessible on touch/reduced-motion', () => {
    const styles = read('src/app/home.css')
    const motion = read('src/styles/motion.css')
    expect(motion).toContain('.vi-scroll-track { animation: vi-scroll-x var(--motion-registry-loop) linear infinite; }')
    expect(motion).toContain('@keyframes vi-scroll-x')
    expect(motion).toContain('.live-profiles .vi-scroll-mask:hover .vi-scroll-track')
    expect(motion).toContain('.live-profiles .vi-scroll-mask:focus-within .vi-scroll-track')
    expect(motion).toContain('animation-play-state: paused')
    expect(motion).toContain('@media (hover: none), (pointer: coarse)')
    expect(motion).toContain('animation: none')
    expect(styles).toContain('.live-profiles .vi-scroll-track {')
    expect(styles).toContain('gap: 0;')
    expect(styles).toContain('overflow-x: auto')
    expect(styles).toContain('.live-profiles .vi-scroll-group[aria-hidden="true"]')
  })

  test('homepage profile rail renders all three lanes and differentiates selected from unselected', () => {
    const rail = read('src/components/LiveProfilesScroll.jsx')
    const styles = read('src/app/home.css')
    expect(rail).toContain('Object.entries(TRACK_META)')
    expect(rail).toContain("className={item.active ? 'is-active' : 'is-inactive'}")
    expect(rail).toContain("item.active ? 'selected' : 'not selected'")
    expect(rail).toContain('role="group"')
    expect(rail).toContain('aria-hidden="true"')
    expect(styles).toContain('.vi-scroll-track-label span.is-active')
    expect(styles).toContain('.vi-scroll-track-label span.is-inactive')
    expect(styles).toContain('grid-template-columns: 36px minmax(0, 1fr) 40px')
    expect(styles).toContain('font-size: 6.5px')
  })
  test('marketplace filter and role tabs use accessible 48px controls', () => {
    const styles = read('src/components/MarketplaceDirectory.module.css')
    expect(styles).toMatch(/\.tabs a\s*\{[^}]*min-height:\s*48px/s)
    expect(styles).toMatch(/\.controls input,[\s\S]*?min-height:\s*48px/)
    expect(styles).toMatch(/\.filterHelp > summary\s*\{[^}]*min-height:\s*48px/s)
  })

  test('public form fields and marketplace filters retain a 48px interaction target', () => {
    const styles = read('src/app/pages.css')
    expect(styles).toContain('html body input:not([type="checkbox"])')
    expect(styles).toContain('html body select')
    expect(styles).toContain('min-block-size: 48px')
  })

})
