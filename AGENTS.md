# Repository agent instructions — Valoria public site

Before modifying application code:
1. Read `.specify/memory/constitution.md`.
2. Read the active feature specification, plan and tasks under `specs/`.
3. If a task has no specification, create one before implementation. Keep it bounded and record non-goals.
4. Follow the Spec Kit sequence: Specify → Clarify → Plan → Tasks → Analyze → Implement → Converge. Use the repository-managed Codex skills `$speckit-constitution`, `$speckit-specify`, `$speckit-clarify`, `$speckit-plan`, `$speckit-tasks`, `$speckit-analyze` and `$speckit-implement` when available. For other agents, follow the same workflow using the templates in `.specify/templates/` and this repository's `specs/` artefacts. Do not claim that the upstream `specify` CLI is installed unless `specify --version` and `specify check` have been run successfully.
5. Update requirement traceability and task status only when an executable check and evidence exist.

## Site-specific constraints
- Preserve approved Valoria journeys and platform contracts.
- Reuse the established brand/design system and homepage CSS authority.
- Test responsive layouts at 360, 390, 768, 1366 and 1440 widths.
- Use Cloudflare isolated staging for browser acceptance. Do not deploy Valoria production through Vercel.
- Do not claim visual acceptance from source inspection or a successful build alone.

## Required checks
Run `npm ci` and `npm run build` from the repository root. The build pre-hook runs the Jest and design-system checks. For browser changes, run the Cloudflare staging browser audit and retain its screenshots/report.
