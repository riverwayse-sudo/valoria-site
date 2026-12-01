import { chromium } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import fs from 'node:fs/promises'

const base = process.env.PRODUCTION_SITE_URL
if (!base) throw new Error('Set PRODUCTION_SITE_URL to the canonical Cloudflare production origin.')
const expectedHost = new URL(base).hostname

const viewports = [
  { name: 'desktop', width: 1440, height: 960 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
]

const routes = [
  {
    "name": "homepage",
    "path": "/"
  },
  {
    "name": "marketplace",
    "path": "/marketplace"
  },
  {
    "name": "events",
    "path": "/events"
  },
  {
    "name": "valu",
    "path": "/valu"
  },
  {
    "name": "valu-start",
    "path": "/valu/start"
  },
  {
    "name": "valu-register",
    "path": "/valu/register"
  },
  {
    "name": "prime",
    "path": "/prime"
  },
  {
    "name": "about-us",
    "path": "/about-us"
  },
  {
    "name": "privacy-policy",
    "path": "/privacypolicy"
  },
  {
    "name": "terms-of-use",
    "path": "/terms-of-use"
  },
  {
    "name": "programmes",
    "path": "/programmes"
  },
  {
    "name": "develop-legacy",
    "path": "/develop"
  },
  {
    "name": "facilitators-legacy",
    "path": "/facilitators"
  },
  {
    "name": "valoria-develop-legacy",
    "path": "/valoria-develop"
  },
  {
    "name": "atb-connect-legacy",
    "path": "/atb-connect"
  },
  {
    "name": "atb-spotlight-legacy",
    "path": "/atb-spotlight"
  },
  {
    "name": "spotlight-legacy",
    "path": "/spotlight"
  },
  {
    "name": "marketplace-talent",
    "path": "/marketplace/talent"
  },
  {
    "name": "marketplace-speakers",
    "path": "/marketplace/speakers"
  },
  {
    "name": "marketplace-facilitators",
    "path": "/marketplace/facilitators"
  },
  {
    "name": "opportunities",
    "path": "/opportunities"
  },
  {
    "name": "opportunity-submit",
    "path": "/opportunities/submit"
  },
  {
    "name": "contact-us",
    "path": "/contact-us"
  },
  {
    "name": "careers",
    "path": "/careers"
  },
  {
    "name": "insights",
    "path": "/insights"
  },
  {
    "name": "login",
    "path": "/login"
  },
  {
    "name": "signup",
    "path": "/signup"
  },
  {
    "name": "register",
    "path": "/register"
  },
  {
    "name": "admin-login",
    "path": "/admin/login"
  },
  {
    "name": "admin-reconciliation",
    "path": "/admin/reconciliation"
  },
  {
    "name": "dashboard",
    "path": "/dashboard"
  },
  {
    "name": "profile-setup",
    "path": "/profile/setup"
  },
  {
    "name": "profile-edit",
    "path": "/profile/edit"
  },
  {
    "name": "reset-password",
    "path": "/reset-password"
  },
  {
    "name": "feedback",
    "path": "/feedback"
  },
  {
    "name": "waitlist",
    "path": "/waitlist"
  },
  {
    "name": "privacy-legacy",
    "path": "/privacy"
  },
  {
    "name": "terms-legacy",
    "path": "/terms"
  },
  {
    "name": "assessment-legacy",
    "path": "/assessment"
  },
  {
    "name": "valu-assessment",
    "path": "/valu/assessment/"
  },
  {
    "name": "about-legacy",
    "path": "/about"
  }
]

const browser = await chromium.launch({ headless: true })
const results = []
const failures = []

for (const route of routes) {
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } })
    const page = await context.newPage()
    let response = null
    let finalUrl = ''
    let metrics = null
    let violations = []
    const errors = []
    page.on('pageerror', error => errors.push(error.message))

    try {
      response = await page.goto(new URL(route.path, base).toString(), { waitUntil: 'domcontentloaded', timeout: 30000 })
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
      await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready })
      finalUrl = page.url()
      metrics = await page.evaluate(() => {
        const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
        const actionButtons = [...document.querySelectorAll(
          'button:not(.valu-option):not(.nav-trigger),input[type="button"],input[type="submit"],input[type="reset"],a.btn,a[role="button"],.btn-gold,.btn-primary,.btn-secondary,.btn-ghost,.vi-assessment-btn'
        )].filter(visible).filter(element => !element.closest('nav,[role="navigation"]')).map(element => ({
          label: (element.innerText || element.value || element.getAttribute('aria-label') || '').trim().slice(0, 80),
          tag: element.tagName.toLowerCase(),
          className: typeof element.className === 'string' ? element.className : '',
          textAlign: getComputedStyle(element).textAlign,
        }))
        const answerOptions = [...document.querySelectorAll('.valu-assessment-page .valu-option')]
          .filter(visible).map(element => getComputedStyle(element).textAlign)
        return {
          viewportWidth: window.innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          bodyTextLength: (document.body?.innerText || '').trim().length,
          fontFamily: getComputedStyle(document.body).fontFamily,
          mainLandmarks: document.querySelectorAll('main,[role="main"]').length,
          h1Count: document.querySelectorAll('h1').length,
          assessmentRoot: Boolean(document.querySelector('.valu-assessment-page')),
          actionButtons,
          answerOptions,
        }
      })

      if (!response) errors.push('no navigation response')
      else if (response.status() >= 400) errors.push('HTTP ' + response.status())
      if (new URL(finalUrl).hostname !== expectedHost) errors.push('redirect escaped canonical production origin: ' + finalUrl)
      if (metrics.documentWidth > metrics.viewportWidth + 1) errors.push('horizontal overflow: ' + metrics.documentWidth + 'px > ' + metrics.viewportWidth + 'px')
      if (!/Raleway/i.test(metrics.fontFamily)) errors.push('unexpected typeface: ' + metrics.fontFamily)
      if (metrics.mainLandmarks !== 1) errors.push('expected one main landmark; found ' + metrics.mainLandmarks)
      if (metrics.h1Count !== 1) errors.push('expected one H1; found ' + metrics.h1Count)
      if (metrics.actionButtons.some(control => control.textAlign !== 'center')) errors.push('one or more action button labels are not centred')
      if (route.name === 'valu-assessment' && metrics.assessmentRoot && metrics.actionButtons.length === 0) errors.push('assessment entry has no visible action button')
      if (metrics.answerOptions.some(alignment => alignment !== 'left')) errors.push('assessment answer options must remain left-aligned')

      if (viewport.name === 'desktop' && response && response.status() < 400) {
        const axe = await new AxeBuilder({ page }).exclude('iframe').analyze()
        violations = axe.violations.map(item => ({ id: item.id, impact: item.impact, description: item.description, nodes: item.nodes.map(node => ({ target: node.target, html: node.html, failureSummary: node.failureSummary })) }))
        if (violations.length) errors.push('axe accessibility violations: ' + JSON.stringify(violations))
      }
    } catch (error) {
      errors.push(error.message)
    }

    const result = { route: route.path, name: route.name, viewport: viewport.name, status: response?.status() ?? null, finalUrl, metrics, violations, errors }
    results.push(result)
    if (errors.length) failures.push(result)
    await context.close()
  }
}

await browser.close()
const report = {
  environment: 'Cloudflare production read-only',
  base,
  expectedHost,
  routeCount: routes.length,
  viewportCount: viewports.length,
  routeViewportChecks: results.length,
  accessibilityScans: results.filter(result => result.viewport === 'desktop' && result.status && result.status < 400).length,
  failureCount: failures.length,
  failures,
  results,
}
await fs.mkdir('artifacts/production-uiux-audit', { recursive: true })
await fs.writeFile('artifacts/production-uiux-audit/report.json', JSON.stringify(report, null, 2))
console.log(JSON.stringify({ environment: report.environment, routeCount: report.routeCount, viewportCount: report.viewportCount, routeViewportChecks: report.routeViewportChecks, accessibilityScans: report.accessibilityScans, failureCount: report.failureCount }, null, 2))
if (failures.length) process.exitCode = 1
