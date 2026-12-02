# Public-site evaluation suite

This directory defines the evaluation contract for the public Valoria site. It complements (does not replace) the existing Jest, design-system and Cloudflare staging browser checks.

## Run the current deterministic gates

The traceable scenario runner is `npm run evals:run`. It executes the selected journey, authentication, marketplace, responsive-control, accessibility and profile regression suites individually and writes `artifacts/evals/public-site-evals.json`. CI uploads this report for each run.

## Run the current deterministic gates

From the repository root:

```bash
npm ci
npm test -- --runInBand
npm run design:check
npm run design:surface:check
npm run excellence:check
npm run dropdown:check
npm run build
```

## Browser evaluation
The authoritative live browser run is currently `.github/workflows/cloudflare-current-site-staging.yml`, which deploys only to the isolated Cloudflare staging Worker for eligible staging branches and runs `scripts/staging-browser-audit.mjs`.

The baseline audit currently covers desktop (1440 × 960) and mobile (390 × 844). The target matrix in `specs/001-responsive-quality/spec.md` expands coverage to five viewport classes. Extend the existing audit in a dedicated implementation change; do not duplicate it with a second browser framework.

## Required evaluation record
Every browser evaluation should retain:
- commit SHA and staging URL;
- route and viewport;
- HTTP status and final URL;
- document width vs viewport width;
- console and page errors;
- control alignment and target dimensions;
- accessibility violations;
- screenshot and JSON report.

## Release interpretation
- Unit, contract and design checks are deterministic pre-deploy gates.
- Browser and accessibility checks must run against the isolated staging deployment.
- Production promotion remains separate and requires reviewed evidence.
- Do not use real customer identities or production mutations as test fixtures.
