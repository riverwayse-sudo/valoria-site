const fs = require('fs')
const path = require('path')

function read(relative) {
  return fs.readFileSync(path.join(process.cwd(), relative), 'utf8')
}

describe('main website left-alignment contract', () => {
  test('the global alignment stylesheet is loaded by the root layout', () => {
    const layout = read('src/app/layout.jsx')
    expect(layout).toContain("import '../styles/globals.css'")
    expect(layout).toContain('href="#site-content-start"')
  })

  test('editorial copy remains left aligned while interactive controls are centred', () => {
    const css = read('src/styles/globals.css')
    expect(css).toContain('html body *')
    expect(css).toContain('text-align: left !important')
    expect(css).toContain('html body button')
    expect(css).toContain('text-align: center !important')
  })

  test('desktop dropdowns and mobile navigation are explicitly covered', () => {
    const css = read('src/styles/globals.css')
    for (const selector of ['.nav-dropdown', '.nav-dropdown-grid', '.nav-dropdown-link', '.nav-dropdown-description', '.nav-mobile', '.nav-mobile-link', '.page-hero-actions-centered', '.eyebrow-center']) {
      expect(css).toContain(selector)
    }
  })

  test('shared public-page and homepage shells use one content width and gutter', () => {
    const pages = read('src/app/pages.css')
    const home = read('src/app/home.css')
    expect(pages).toContain('calc(100% - 2 * var(--pad))')
    expect(pages).toContain('var(--vi-content,1160px)')
    expect(pages).toContain('.page-section-inner{width:min(var(--vi-grid-max-width,1320px),calc(100% - 2 * var(--vi-grid-margin,40px)))')
    expect(pages).toContain('.vs-shell{width:min(var(--vi-grid-max-width,1320px),calc(100% - 2 * var(--vi-grid-margin,40px)))')
    const components = read('src/styles/component-system.css')
    expect(components).toContain('.journey-shell{width:min(var(--vi-content,1160px),calc(100% - 2 * var(--pad)))')
    expect(components).toContain('.session-showcase-inner{position:relative;z-index:1;width:100%;max-width:var(--vi-content,1160px)')
    expect(components).toContain('.session-series-inner{width:100%;max-width:var(--vi-content,1160px)')
    expect(components).toContain('.uf-grid{width:100%;max-width:var(--vi-content,1160px)')
    expect(components).toContain('.uf-bottom{width:100%;max-width:var(--vi-content,1160px)')
    expect(pages).toContain('.page-hero{position:relative;padding:152px 0 88px')
    expect(pages).toContain('.page-section{padding:clamp(72px,8vw,112px) 0')
    expect(home).toContain('--space-content-width: var(--vi-grid-max-width, 1320px)')
    expect(home).toContain('calc(100% - 2 * var(--pad))')
  })

  test('responsive grid system is loaded and applied across shared site surfaces', () => {
    const layout = read('src/app/layout.jsx')
    const grid = read('src/styles/grid-system.css')
    const pages = read('src/app/pages.css')
    const marketplace = read('src/components/MarketplaceDirectory.module.css')
    expect(layout).toContain("import '../styles/grid-system.css'")
    expect(grid).toContain('--vi-grid-max-width: 1320px')
    expect(grid).toContain('--vi-grid-columns: 12')
    expect(grid).toContain('--vi-grid-columns: 8')
    expect(grid).toContain('--vi-grid-columns: 4')
    expect(grid).toContain('.vi-grid-container')
    expect(grid).toContain('.vi-grid {')
    expect(pages).toContain('var(--vi-grid-margin,40px)')
    expect(pages).toContain('.valu-wrap{width:min(var(--vi-grid-max-width,1320px)')
    expect(marketplace).toContain('var(--vi-grid-max-width,1320px)')
    expect(marketplace).toContain('grid-template-columns:repeat(3,minmax(0,1fr))')
  })

  test('homepage and marketplace use compact first-viewport geometry and restrained card density', () => {
    const home = read('src/app/home.css')
    const marketplace = read('src/components/MarketplaceDirectory.module.css')
    expect(home).toContain('--space-section: clamp(56px, 6vw, 88px)')
    expect(home).toContain('min-height: clamp(540px, 72svh, 660px)')
    expect(home).toContain('min-height: 276px')
    expect(marketplace).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))')
    expect(marketplace).toContain('min-height: 292px')
    expect(marketplace).toContain('-webkit-line-clamp: 3')
  })

  test('homepage conversion copy is concise and avoids repeated explanatory paragraphs', () => {
    const page = read('src/app/page.jsx')
    const profiles = read('src/components/LiveProfilesScroll.jsx')
    expect(page).toContain('See your capability across five PRIME dimensions — and where to focus next.')
    expect(profiles).toContain('Explore public profiles by capability.')
    expect(profiles).not.toContain('Basic listings show public profile details')
  })

  test('public content pages use compact hero, section and card spacing', () => {
    const pages = read('src/app/pages.css')
    expect(pages).toContain('.page-hero { padding: 128px 0 64px; }')
    expect(pages).toContain('.page-section { padding: clamp(56px, 6vw, 80px) 0; }')
    expect(pages).toContain('.insight-card { min-height: 290px; padding: 24px; }')
    expect(pages).toContain('.event-card-copy { padding: 20px 22px 22px; }')
  })

  test('the global contract preserves reduced-motion accessibility', () => {
    const css = read('src/styles/globals.css')
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
    expect(css).toContain('justify-content: flex-start !important')
  })
  test('main website JSX does not overwrite layout classes with duplicate className props', () => {
    for (const path of [
      'src/app/facilitators/page.jsx',
      'src/app/contact-us/page.jsx',
      'src/app/programmes/page.jsx',
    ]) {
      const source = read(path)
      expect(source).not.toMatch(/className="[^"]+"\s+className="/)
    }
  })


  test('homepage section headings use the shared left-aligned editorial grid', () => {
    const css = read('src/app/home.css')
    expect(css).toContain('grid-template-columns: minmax(0, 1.1fr) minmax(260px, .9fr)')
    expect(css).toContain('text-align: left')
    expect(css).toContain('justify-content: flex-start')
    expect(css).toContain('.home-section-heading {')
    expect(css).toContain('grid-template-columns: 1fr')
  })

  test('homepage replay does not depend on an owner-disabled embedded player', () => {
    const source = read('src/components/HomepageEvents.jsx')
    expect(source).toContain('home-events-video-link')
    expect(source).not.toContain('i.ytimg.com/vi/')
    expect(read('src/app/home.css')).toContain('linear-gradient(135deg,#1A1A2E,#2E2E4A 58%,#090910)')
    expect(source).not.toContain('youtube-nocookie.com/embed/')
  })

  test('homepage does not render the removed empty-marketplace explanation panel or its brief links', () => {
    const source = read('src/components/LiveProfilesScroll.jsx')
    expect(source).not.toContain('The registry is opening through verified capability.')
    expect(source).not.toContain('Public profiles appear only after the participant')
    expect(source).not.toContain('live-profiles-empty-actions')
  })


  test('fixed navigation and footer container share the public-page content grid', () => {
    const components = read('src/styles/component-system.css')
    expect(components).toContain('padding-inline:max(var(--vi-grid-margin,40px),calc((100vw - var(--vi-grid-max-width,1320px))/2))')
    expect(components).toContain('.vi-footer > .container{')
    expect(components).toContain('max-width:none;')
    expect(components).toContain('.uf-bottom{align-items:flex-start;text-align:left}')
  })


  
  test('registration popup and homepage countdown use compact no-scroll card layouts', () => {
    const modal = read('src/components/EventRegistrationModal.jsx')
    const home = read('src/app/home.css')
    expect(modal).toContain('height:min(650px,calc(100dvh - 32px))')
    expect(modal).toContain('overflow:hidden')
    expect(modal).toContain('.event-modal-event-meta{display:none}')
    expect(home).toContain('Event countdown card — compact, deliberate hierarchy with no overflow.')
    expect(home).toContain('border-radius:5px;background:rgba(7,8,18,.34)')
  })

})
