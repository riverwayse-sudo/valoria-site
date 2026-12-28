# Valoria Institute Public Site Constitution

Version: 1.0.0  
Ratified: 2026-12-01  
Scope: `riverwayse-sudo/valoria-site`

## Mission
Maintain an institutional, accessible, responsive public website and marketplace entry experience. Changes must preserve approved Valoria product behaviour and the canonical Cloudflare release architecture.

## Non-negotiable principles

1. **Preserve approved product behaviour.** Do not change account creation, authentication, Taster/full-assessment boundaries, scoring, profile eligibility, marketplace identity, or data lifecycle as a side effect of visual or content work. Cross-repository behaviour is governed by the platform constitution and shared product contracts.
2. **One authoritative design system.** Reuse `src/lib/brand.js`, `src/styles/brand-standard.css`, approved Raleway typography and institutional palette. Do not introduce legacy PRIME colours, ad-hoc fonts, arbitrary gradients, one-off radii or competing button geometries.
3. **Responsive by default.** Verify narrow mobile, standard mobile, tablet, laptop and desktop. No horizontal page overflow, clipped content, inaccessible navigation or controls below the 44px target where practical.
4. **Accessible interaction.** Maintain semantic landmarks, keyboard access, visible focus, adequate contrast, meaningful accessible names, touch usability and `prefers-reduced-motion` support. Hover must never be the only way to access essential information.
5. **Editorial restraint.** Preserve clear hierarchy, deliberate spacing, purposeful motion and the established component language. Do not add decorative complexity without a documented information-architecture need.
6. **Security and privacy.** Never expose service-role credentials, private email addresses, privileged data or user-editable metadata as authorization. Use synthetic fixtures in automated tests.
7. **Evidence before release.** A passing build is not browser acceptance. Critical changes require relevant unit/contract checks, responsive browser evidence, accessibility checks and isolated Cloudflare staging verification.
8. **Minimal, reversible changes.** Prefer bounded changes with explicit acceptance criteria. Avoid unrelated refactors. Keep rollback and production verification in the release plan.
9. **Traceability.** Each release-critical requirement maps to one or more executable checks. Record the requirement, test command, result and commit SHA.

## Architecture and release constraints
- Next.js application deployed through the approved Cloudflare Workers workflow.
- Cloudflare isolated staging is the integration environment; production promotion is a separate, reviewed action.
- Vercel is not an approved production deployment target for Valoria.
- `src/app/home.css` remains the homepage stylesheet entrypoint; do not add homepage inline style blocks or inline presentation rules.
- Existing CI scripts and browser audits are authoritative until a documented replacement is accepted.

## Required change workflow
1. Specify user-visible behaviour and explicit non-goals.
2. Clarify ambiguous requirements before implementation.
3. Plan the smallest architecture-compatible change.
4. Define acceptance criteria and evaluations before coding.
5. Implement and run targeted tests, then the full relevant suite.
6. Inspect rendered behaviour at the required viewports and assistive interaction modes.
7. Verify isolated Cloudflare staging and capture evidence.
8. Promote only through the approved release workflow after required gates pass.

## Quality gates
- `npm ci`
- `npm test -- --runInBand`
- `npm run design:check`
- `npm run design:surface:check`
- `npm run excellence:check`
- `npm run dropdown:check`
- `npm run build`
- Staging route, responsive browser and accessibility evaluations for affected surfaces.

## Governance
A change that violates a non-negotiable principle must be revised or explicitly rejected. Amend this constitution only through a reviewed pull request that explains the reason, impact and migration path.
