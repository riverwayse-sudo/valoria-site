# Public-site scenario matrix

| Scenario ID | Requirement | Evaluation | Current status |
|---|---|---|---|
| SITE-JOURNEY-001 | FR-010 | `valu-public-journey-contract.test.js` | Executable |
| SITE-AUTH-002 | FR-010 | `auth-confirmation.test.js` | Executable |
| SITE-AUTH-003 | FR-010 | `auth-callback-session.test.js` | Executable |
| SITE-TASTER-CONFIRM-007 | FR-010 | `taster-post-confirmation-handoff.test.js` | Executable |
| SITE-MARKETPLACE-003 | FR-008 | `marketplace-lifecycle-contract.test.js` | Executable |
| SITE-RESPONSIVE-004 | FR-002, FR-003 | `responsive-interactive-control-sizing.test.js` | Executable |
| SITE-A11Y-005 | FR-004, FR-007 | `production-accessibility-corrections.test.js` | Executable |
| SITE-PROFILE-006 | FR-010 | `profile-setup-friction.test.js` | Executable |
| SITE-STAGING-007 | FR-001, FR-009 | Isolated Cloudflare staging route/browser audit | Required release gate; evidence must be attached |
| SITE-MOTION-008 | FR-006 | Reduced-motion browser context | Planned; not yet passing |
| SITE-KEYBOARD-009 | FR-004 | Keyboard-only browser traversal | Planned; not yet passing |
| SITE-GEOMETRY-010 | FR-005 | Responsive clipping/overlap geometry checks | Planned; not yet passing |

A scenario is not considered passed merely because its test file exists. The runner records actual execution status. Planned scenarios remain gaps until implemented and executed against isolated staging.
