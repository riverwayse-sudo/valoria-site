# Public-site requirement traceability

| Requirement | Existing / planned evaluation | Evidence |
|---|---|---|
| FR-001 route rendering | Existing staging route smoke + browser audit | Workflow logs, route report |
| FR-002 no horizontal overflow | Existing staging browser audit; expand to five viewports | Per-viewport metrics |
| FR-003 CTA alignment and target size | Existing responsive control Jest test; staging DOM assertions | Jest output + screenshots |
| FR-004 keyboard/touch navigation | Planned Playwright keyboard and touch checks | Browser report |
| FR-005 no clipping/overlap | Planned DOM geometry checks + screenshots | Browser report |
| FR-006 reduced motion | Planned Playwright context with reducedMotion=reduce | Browser report |
| FR-007 approved design system | Existing design:check, design:surface:check, excellence:check | CI logs |
| FR-008 privacy | Existing production/staging privacy contract tests | Jest output |
| FR-009 staging evidence | Existing Cloudflare staging workflow and artifacts | GitHub Actions artifacts |
| FR-010 preserve journeys | Existing route/registration/confirmation contract tests; callback-session and post-Taster confirmation evaluations | Jest + staging route report |

Gaps marked planned are not represented as passing until the corresponding assertions are implemented and run.
