const fs = require('fs')
const path = require('path')

function read(relative) {
  return fs.readFileSync(path.join(process.cwd(), relative), 'utf8')
}

describe('mobile homepage marketplace alignment contract', () => {
  test('the homepage marketplace section and profile cards fit the mobile viewport', () => {
    const css = read('src/app/home.css')
    expect(css).toContain('@media (max-width: 560px)')
    expect(css).toContain('.live-profiles-shell')
    expect(css).toContain('width: calc(100% - 32px)')
    expect(css).toContain('flex: 0 0 calc(100vw - 32px)')
    expect(css).toContain('scroll-snap-type: x mandatory')
  })

  test('profile card content uses constrained four-column alignment on mobile', () => {
    const css = read('src/app/home.css')
    expect(css).toContain('grid-template-columns: repeat(4, minmax(0, 1fr))')
    expect(css).toContain('grid-column: 2 / span 2')
    expect(css).toContain('.live-profiles .vi-scroll-score')
    expect(css).toContain('overflow-wrap: anywhere')
  })

  test('mobile profile browsing remains user-controlled and does not auto-marquee', () => {
    const css = read('src/app/home.css')
    const motion = read('src/styles/motion.css')
    expect(css).toContain('.live-profiles .vi-scroll-track')
    expect(motion).toContain('animation: none !important')
    expect(motion).toContain('transform: none !important')
    expect(css).toContain('.live-profiles .vi-scroll-group[aria-hidden="true"]')
  })

  test('the refinement does not alter marketplace data or profile navigation contracts', () => {
    const component = read('src/components/LiveProfilesScroll.jsx')
    expect(component).toContain('getMarketplaceDirectoryData')
    expect(component).toContain('href={profileHref}')
    expect(component).toContain('data-marketplace-intent')
  })
})
