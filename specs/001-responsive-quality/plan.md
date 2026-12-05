# Implementation plan: Responsive and interaction quality

## Context
The site is a Next.js 15 application deployed with OpenNext to Cloudflare Workers. Existing quality controls include Jest, design checks, design-surface checks, excellence checks, dropdown checks, and a Cloudflare staging browser audit.

## Approach
1. Preserve the existing CI and staging workflows as the baseline; do not add a parallel browser framework.
2. Extend the existing `scripts/staging-browser-audit.mjs` to the five-viewport matrix in the specification.
3. Add route/viewport assertions for horizontal overflow, shared CTA dimensions/alignment, visible focus, accessible names, reduced motion and clipped card content.
4. Retain screenshots and a JSON report as workflow artifacts.
5. Keep all browser evaluations on isolated Cloudflare staging; never run production-mutating actions.

## Architecture
- Existing design tokens and components remain authoritative.
- Existing staging Worker remains the browser-test target.
- No new runtime dependencies are required for the baseline.
- Existing Jest and design scripts remain required.

## Risks and mitigations
- **False positives from hidden/offscreen elements:** evaluate visible controls and reveal content before measuring.
- **Responsive route explosion:** maintain a curated critical-route set and shared component coverage.
- **Staging instability:** distinguish navigation/infrastructure failures from product assertion failures and preserve diagnostics.
- **Journey regression:** explicitly assert destination paths and do not change account/assessment flows in this visual-quality spec.

## Rollback
Revert only the audit/spec change. No production configuration, data or schema is modified.
