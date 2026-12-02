import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const command = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const suites = [
  { id: 'SITE-JOURNEY-001', requirement: 'FR-010', path: 'src/__tests__/valu-public-journey-contract.test.js' },
  { id: 'SITE-AUTH-002', requirement: 'FR-010', path: 'src/__tests__/auth-confirmation.test.js' },
  { id: 'SITE-AUTH-003', requirement: 'FR-010', path: 'src/__tests__/auth-callback-session.test.js' },
  { id: 'SITE-TASTER-CONFIRM-007', requirement: 'FR-010', path: 'src/__tests__/taster-post-confirmation-handoff.test.js' },
  { id: 'SITE-MARKETPLACE-003', requirement: 'FR-008', path: 'src/__tests__/marketplace-lifecycle-contract.test.js' },
  { id: 'SITE-RESPONSIVE-004', requirement: 'FR-002, FR-003', path: 'src/__tests__/responsive-interactive-control-sizing.test.js' },
  { id: 'SITE-A11Y-005', requirement: 'FR-004, FR-007', path: 'src/__tests__/production-accessibility-corrections.test.js' },
  { id: 'SITE-PROFILE-006', requirement: 'FR-010', path: 'src/__tests__/profile-setup-friction.test.js' },
]

const startedAt = new Date().toISOString()
const results = []
for (const suite of suites) {
  const args = ['test', '--', '--runInBand', '--runTestsByPath', suite.path]
  const run = spawnSync(command, args, { cwd: process.cwd(), encoding: 'utf8', shell: process.platform === 'win32' })
  results.push({
    ...suite,
    status: run.status === 0 ? 'passed' : 'failed',
    exitCode: run.status ?? 1,
    stdout: run.stdout || '',
    stderr: run.stderr || '',
  })
}
const report = {
  suite: 'Valoria public-site deterministic evaluations',
  startedAt,
  completedAt: new Date().toISOString(),
  commit: process.env.GITHUB_SHA || process.env.GIT_COMMIT || 'local-unrecorded',
  scenarios: results,
  passed: results.filter(item => item.status === 'passed').length,
  failed: results.filter(item => item.status !== 'passed').length,
}
const output = resolve('artifacts/evals/public-site-evals.json')
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, JSON.stringify(report, null, 2) + '\n')
for (const item of results) {
  process.stdout.write(`[${item.status.toUpperCase()}] ${item.id} — ${item.requirement}\n`)
  if (item.status !== 'passed') process.stderr.write(item.stderr || item.stdout)
}
process.stdout.write(`\nEvaluation report: ${output}\n`)
process.exitCode = report.failed ? 1 : 0
