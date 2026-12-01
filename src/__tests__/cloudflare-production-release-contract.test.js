const fs = require('fs')
const path = require('path')

const read = relative => fs.readFileSync(path.join(process.cwd(), relative), 'utf8')

describe('Cloudflare production release contract', () => {
  test('site production promotion uses Wrangler and preserves existing Worker variables', () => {
    const workflow = read('.github/workflows/cloudflare-site-worker-deploy.yml')
    expect(workflow).toContain('wrangler deploy --config wrangler.jsonc --keep-vars')
    expect(workflow).toContain('pull_request:')
    expect(workflow).toContain('github.event.pull_request.merged == true')
    expect(workflow).toContain("contains(github.event.pull_request.title, '[deploy-production]')")
    expect(workflow).toContain('ref: main')
    expect(workflow).toContain('runs-on: ubuntu-24.04')
    expect(workflow).not.toMatch(/vercel deploy/i)
    const config = read('wrangler.jsonc')
    expect(config).toContain('"redact_query_string": true')
    expect(config).toContain('"head_sampling_rate": 0.1')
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

  test('production release runs a read-only live UI, responsive and accessibility audit', () => {
    const workflow = read('.github/workflows/cloudflare-site-worker-deploy.yml')
    const audit = read('scripts/design-route-audit.mjs')
    expect(workflow).toContain('node scripts/design-route-audit.mjs')
    expect(workflow).toContain('@axe-core/playwright@4.10.2')
    expect(workflow).toContain('PRODUCTION_SITE_URL')
    expect(audit).toContain('Cloudflare production read-only')
    expect(audit).not.toMatch(/STAGING_SITE_URL|STAGING_ASSESSMENT_URL/)
    expect(audit).toContain('new AxeBuilder({ page })')
  })

  test('public listing rules retain the separate 35-point Full listing threshold', () => {
    const terms = read('src/app/terms-of-use/page.jsx')
    expect(terms).toContain('Basic listing')
    expect(terms).toContain('Full listing')
    expect(terms).toContain('35 points')
    expect(terms).toContain('no separate public-versus-registered visibility setting')
    expect(terms).not.toMatch(/integrity flags|uniform responses|rushing through questions|score penalty|1 of 58|1 of 9/i)
  })


  test('CI and production builds use an ignored runtime env file rather than the repository .env path', () => {
    const validation = read('.github/workflows/cloudflare-site-worker.yml')
    const production = read('.github/workflows/cloudflare-site-worker-deploy.yml')
    expect(validation).toContain("cat > .env.local <<'EOF'")
    expect(production).toContain("cat > .env.local <<'EOF'")
    expect(validation).not.toContain("cat > .env <<'EOF'")
    expect(production).not.toContain("cat > .env <<'EOF'")
  })


  test('post-Taster confirmation uses Supabase Admin link generation and verified Resend delivery', () => {
    const confirmation = read('src/app/api/valu-taster/complete/route.js')
    expect(confirmation).toContain('auth/v1/admin/generate_link')
    expect(confirmation).toContain('process.env.RESEND_API_KEY')
    expect(confirmation).toContain('https://api.resend.com/emails')
    expect(confirmation).toContain('Valoria Institute <info@valoriainstitute.com>')
    expect(confirmation).toContain('Idempotency-Key')
    expect(confirmation).not.toContain('publicClient.auth.resend')
  })

})
