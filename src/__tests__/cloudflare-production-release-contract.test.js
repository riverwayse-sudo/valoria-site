const fs = require('fs')
const path = require('path')

const read = relative => fs.readFileSync(path.join(process.cwd(), relative), 'utf8')

describe('Cloudflare production release contract', () => {
  test('site production promotion uses Wrangler and preserves existing Worker variables', () => {
    const workflow = read('.github/workflows/cloudflare-site-worker-deploy.yml')
    expect(workflow).toContain('wrangler deploy --config wrangler.jsonc --keep-vars')
    expect(workflow).not.toMatch(/vercel deploy/i)
    const config = read('wrangler.jsonc')
    expect(config).toContain('"redactQueryString": true')
    expect(config).toContain('"headSamplingRate": 0.1')
    expect(config).toContain('"enabled": false')
  })

  test('the main branch cannot trigger an automatic staging deployment', () => {
    const workflow = read('.github/workflows/cloudflare-current-site-staging.yml')
    expect(workflow).toContain('workflow_dispatch:')
    expect(workflow).toContain('confirm_staging')
    expect(workflow).toContain("github.event.inputs.confirm_staging == 'STAGING'")
    expect(workflow).not.toMatch(/^  push:/m)
    expect(workflow).not.toMatch(/^  pull_request:/m)
  })

  test('production release smoke checks keep email confirmation scanner-safe', () => {
    const workflow = read('.github/workflows/cloudflare-site-worker-deploy.yml')
    expect(workflow).toContain('/auth/confirm?token_hash=release-probe-token&type=email')
    expect(workflow).toContain('method="post" action="/auth/confirm"')
    expect(workflow).toContain('cache-control: no-store')
  })
})
