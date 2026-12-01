import fs from 'node:fs';
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const root = path.resolve('src/app');
const base = process.env.PRODUCTION_SITE_URL;
if (!base) throw new Error('Set PRODUCTION_SITE_URL to the canonical Cloudflare production origin. This audit never targets staging.');
const assessmentBase = base;
const viewports = [
  { name: 'desktop', width: 1440, height: 960 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];
const failures = [];
const results = [];
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(full) : [full];
});
const routeFromPage = (file) => {
  let relative = path.relative(root, path.dirname(file)).split(path.sep).filter(Boolean);
  relative = relative.filter((part) => !/^\(.*\)$/.test(part));
  const dynamic = relative.some((part) => /^\[.*\]$/.test(part));
  const segments = relative.map((part) => {
    if (/^\[\[\.\.\..+\]\]$/.test(part)) return null;
    if (/^\[\.\.\..+\]$/.test(part)) return 'design-audit-placeholder';
    if (/^\[.+\]$/.test(part)) return 'design-audit-placeholder';
    return part;
  });
  if (segments.includes(null)) return null;
  return { path: '/' + segments.join('/'), dynamic };
};
const pageFiles = walk(root).filter((file) => /[\\/]page\.(js|jsx|ts|tsx)$/.test(file));
const routes = [...new Map(pageFiles.map((file) => routeFromPage(file)).filter(Boolean).map((route) => [route.path, route])).values()]
  .sort((a, b) => a.path.localeCompare(b.path));
if (routes.length < 30) throw new Error('Route inventory unexpectedly small: ' + routes.length);

const report = {
  environment: 'Cloudflare production read-only',
  generatedAt: new Date().toISOString(),
  base,
  assessmentBase,
  routeTemplatesDiscovered: pageFiles.length,
  uniqueRoutesTested: routes.length,
  viewports: viewports.map(({ name, width, height }) => ({ name, width, height })),
  results,
  failures,
};
await fsp.mkdir('artifacts/production-uiux-audit', { recursive: true });
const browser = await chromium.launch({ headless: true });

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
    for (const route of routes) {
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));
      let status = null;
      let finalUrl = route.path;
      let navigationError = null;
      let metrics = null;
      try {
        const response = await page.goto(base + route.path, { waitUntil: 'domcontentloaded', timeout: 45000 });
        status = response?.status() ?? null;
        finalUrl = page.url();
        await page.locator('body').waitFor({ state: 'visible', timeout: 10000 });
        await page.waitForTimeout(250);
        // Wait for the route's global brand stylesheet to apply before
        // measuring typography. DOMContentLoaded alone can precede the CSS
        // chunk on a cold desktop request and produce a false Times New Roman
        // result even though the same route is correctly styled on reload.
        await page.waitForFunction(
          () => /Raleway/i.test(getComputedStyle(document.body).fontFamily),
          null,
          { timeout: 8000 }
        );
        await page.evaluate(async () => {
          if (document.fonts?.ready) await document.fonts.ready;
        });
        metrics = await page.evaluate(() => {
          const visible = element => element.getClientRects().length > 0;
          const actionButtons = [...document.querySelectorAll(
            'button:not(.valu-option),input[type="button"],input[type="submit"],input[type="reset"],a.btn,a[role="button"],.btn-gold,.btn-primary,.btn-secondary,.btn-ghost,.vi-assessment-btn'
          )].filter(visible).map(element => ({
            label: (element.innerText || element.value || element.getAttribute('aria-label') || '').trim().slice(0, 80),
            textAlign: getComputedStyle(element).textAlign,
          }));
          const answerOptions = [...document.querySelectorAll('.valu-assessment-page .valu-option')]
            .filter(visible).map(element => getComputedStyle(element).textAlign);
          return {
            viewportWidth: window.innerWidth,
            documentWidth: document.documentElement.scrollWidth,
            bodyTextLength: (document.body?.innerText || '').trim().length,
            fontFamily: getComputedStyle(document.body).fontFamily,
            mainLandmarks: document.querySelectorAll('main,[role="main"]').length,
            h1Count: document.querySelectorAll('h1').length,
            actionButtons,
            answerOptions,
          };
        });
      } catch (error) {
        navigationError = error.message;
      }
      const dynamicNotFound = route.dynamic && status === 404;
      const badStatus = status == null || (status >= 400 && !dynamicNotFound);
      const expectedHost = new URL(base).hostname;
      let finalHost = '';
      try { finalHost = new URL(finalUrl).hostname; } catch {}
      const hostMismatch = finalHost !== expectedHost;
      const overflow = metrics && metrics.documentWidth > metrics.viewportWidth + 2;
      const blank = metrics && metrics.bodyTextLength === 0;
      const badFont = metrics && !/Raleway/i.test(metrics.fontFamily);
      const misalignedButtons = metrics && metrics.actionButtons.some(control => control.textAlign !== 'center');
      const misalignedOptions = metrics && metrics.answerOptions.some(alignment => alignment !== 'left');
      const missingMain = metrics && metrics.mainLandmarks !== 1;
      const missingH1 = metrics && metrics.h1Count !== 1;
      const routeFailures = [
        ...(badStatus ? ['HTTP ' + status] : []),
        ...(hostMismatch ? ['redirect escaped canonical production origin: ' + finalUrl] : []),
        ...(navigationError ? [navigationError] : []),
        ...(overflow ? ['horizontal overflow ' + metrics.documentWidth + 'px > ' + metrics.viewportWidth + 'px'] : []),
        ...(blank ? ['blank rendered document'] : []),
        ...(badFont ? ['unexpected body typeface: ' + metrics.fontFamily] : []),
        ...(missingMain ? ['expected exactly one main landmark; found ' + metrics.mainLandmarks] : []),
        ...(missingH1 ? ['expected exactly one H1; found ' + metrics.h1Count] : []),
        ...(misalignedButtons ? ['one or more action button labels are not centred'] : []),
        ...(misalignedOptions ? ['assessment answer options must remain left-aligned'] : []),
        ...pageErrors,
      ];
      let violations = [];
      if (viewport.name === 'desktop' && !navigationError && status && status < 400) {
        const accessibility = await new AxeBuilder({ page }).analyze();
        violations = accessibility.violations.map(v => ({ id: v.id, impact: v.impact, description: v.description, nodes: v.nodes.length }));
        if (violations.length) routeFailures.push('accessibility violations: ' + JSON.stringify(violations));
      }
      const result = {
        route: route.path,
        dynamic: route.dynamic,
        viewport: viewport.name,
        status,
        finalUrl,
        metrics,
        violations,
        errors: routeFailures,
      };
      results.push(result);
      if (routeFailures.length) failures.push(result);
      await page.close();
    }
    await context.close();
  }

  if (process.env.AUDIT_ASSESSMENT === '1') {
    for (const viewport of viewports) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));
      let status = null;
      let metrics = null;
      let finalUrl = assessmentBase + '/valu/assessment/';
      let navigationError = null;
      try {
        const response = await page.goto(assessmentBase + '/valu/assessment/?journey=account-first', { waitUntil: 'domcontentloaded', timeout: 45000 });
        status = response?.status() ?? null;
        finalUrl = page.url();
        await page.waitForTimeout(1500);
        metrics = await page.evaluate(() => {
          const visible = element => element.getClientRects().length > 0;
          const actionButtons = [...document.querySelectorAll(
            '.valu-assessment-page button:not(.valu-option),.valu-assessment-page [role="button"]:not(.valu-option),.valu-assessment-page a[role="button"]'
          )].filter(visible).map(element => ({ label: (element.innerText || '').trim(), textAlign: getComputedStyle(element).textAlign }));
          const answerOptions = [...document.querySelectorAll('.valu-assessment-page .valu-option')].filter(visible).map(element => getComputedStyle(element).textAlign);
          return {
            viewportWidth: window.innerWidth,
            documentWidth: document.documentElement.scrollWidth,
            bodyTextLength: (document.body?.innerText || '').trim().length,
            fontFamily: getComputedStyle(document.body).fontFamily,
            rootExists: Boolean(document.querySelector('#root')),
            actionButtons,
            answerOptions,
          };
        });
      } catch (error) {
        navigationError = error.message;
      }
      let assessmentHost = '';
      try { assessmentHost = new URL(finalUrl).hostname; } catch {}
      const assessmentHostMismatch = assessmentHost !== new URL(assessmentBase).hostname;
      const errors = [
        ...(status == null || status >= 400 ? ['HTTP ' + status] : []),
        ...(assessmentHostMismatch ? ['assessment route escaped canonical production origin: ' + finalUrl] : []),
        ...(metrics && metrics.actionButtons.length === 0 ? ['no visible assessment action button was found'] : []),
        ...(metrics && metrics.actionButtons.some(control => control.textAlign !== 'center') ? ['assessment action button labels are not centred'] : []),
        ...(metrics && metrics.answerOptions.some(alignment => alignment !== 'left') ? ['assessment answer options must remain left-aligned'] : []),
        ...(navigationError ? [navigationError] : []),
        ...(metrics && metrics.documentWidth > metrics.viewportWidth + 2 ? ['assessment horizontal overflow'] : []),
        ...(metrics && metrics.bodyTextLength === 0 ? ['assessment rendered blank'] : []),
        ...(metrics && !/Raleway/i.test(metrics.fontFamily) ? ['assessment typeface mismatch: ' + metrics.fontFamily] : []),
        ...pageErrors,
      ];
      const accessibility = await new AxeBuilder({ page }).analyze();
      const violations = accessibility.violations.map(v => ({ id: v.id, impact: v.impact, description: v.description, nodes: v.nodes.length }));
      if (violations.length) errors.push('accessibility violations: ' + JSON.stringify(violations));
      const result = { route: '/valu/assessment/', viewport: viewport.name, status, finalUrl, metrics, violations, errors };
      results.push(result);
      if (errors.length) failures.push(result);
      await context.close();
    }
  }
} finally {
  await browser.close();
}

await fsp.writeFile('artifacts/production-uiux-audit/report.json', JSON.stringify(report, null, 2));
console.log('Design route audit: ' + routes.length + ' site routes x ' + viewports.length + ' viewports.');
if (failures.length) {
  console.error('Design route audit FAILED: ' + failures.length + ' failing route/viewport checks.');
  for (const failure of failures.slice(0, 30)) console.error(JSON.stringify(failure));
  process.exit(1);
}
console.log('Design route audit PASSED: all discovered site routes rendered without overflow or page errors.');
