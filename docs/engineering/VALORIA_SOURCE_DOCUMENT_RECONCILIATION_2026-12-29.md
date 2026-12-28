# Valoria source-document reconciliation and release close-out

**Audit date:** 29 December 2026  
**Repositories reviewed:** `riverwayse-sudo/valoria-site`, `riverwayse-sudo/valoria-platform`  
**Source material reviewed:** `Valoria-Developer-Content-Brief-v1` (9 October 2026), `content audit – oct 9 2026`, `Valoria Institute Website Review` (updated 4 November 2026), current repository governance/requirements registers, current site and platform source files, and recent pull-request/check evidence.

## 1. Release conclusion

**Do not certify the complete Valoria experience as 10/10 or production-ready on this evidence.** A substantial amount of the source-document work is represented in the current code, and recent engineering controls are materially stronger. However, the current evidence does not establish the complete authenticated participant journey, production database alignment, report delivery, certificate-holder verification, or a full production security/accessibility certification.

This document is a source-to-code reconciliation record, not a production release approval. No production deployment, migration, participant-data change, email send, identity link, or certificate change is authorised by this audit.

## 2. Source authority and conflict resolution

The documents do not all have equal recency or authority. Apply this order:

1. Later explicit owner decisions and the current approved Valoria platform/governance contract.
2. The 4 November Website, Platform & User Experience Strategic Review and the approved brand system.
3. The 9 October developer content brief and content audit for exact content corrections that have not been superseded.
4. Older implementation notes and historical quality-register snapshots.

Two October instructions must therefore not be copied into production without reconciliation:

- **Institution vs marketplace:** the 9 October brief says to replace the hero label “Institution” with “Marketplace”. The later strategic review defines Valoria as a two-sided professional talent marketplace built on institutional authority, and the current product/governance direction retains Valoria Institute as the standards-setting institution with the platform as its delivery and opportunity layer. Public copy should explain both; it should not collapse the institutional identity into a generic marketplace label.
- **Brand punctuation:** the 9 October brief requests “Worth, Built.”, while the current shared brand constant governed by Brand Guidelines `VI-BG-2026-001` is “Worth. Built.”. Retain the currently governed brand constant unless the founder explicitly changes the brand guideline.

The later owner-approved account-first Taster journey supersedes the earlier pre-account sequence described in the November strategic review: account registration → authenticated 9-question Taster → Taster completion → email confirmation → authenticated dashboard → separate 58-question full assessment. Do not reintroduce the older sequence.

## 2A. Primary regression QA: Ibitola's last real assessment experience

Ibitola's last completed assessment experience is the primary reference journey for this QA close-out. It is not to be replaced by a generic synthetic journey as the default acceptance case.

### Established observation
- Her assessment answers were successfully persisted.
- The interface did not provide clear, visible confirmation that the save had succeeded.
- Therefore, the known defect is **save-success feedback/UX**, not a proven backend persistence failure.

### Required replay and acceptance criteria
1. Reconstruct the same user journey and interaction sequence from the available prior QA record, without asking Ibitola to repeat work or exposing her personal information.
2. Verify the saved assessment state from the authorised application/database evidence before taking any action that could overwrite it.
3. Confirm that reopening or refreshing restores the exact saved answers and assessment state.
4. Verify that the interface gives an immediate, unambiguous success indication after a successful save, and a distinct actionable error if saving fails.
5. Verify that a transient network/API failure does not falsely display success, erase answers, create duplicate submissions or silently move the user to another state.
6. Verify that refresh/restore does not submit or complete an assessment; explicit submission remains a separate action.
7. Compare the final user-visible behavior against the last experience and record screenshots/video, timestamps, request outcomes and persisted-state evidence with personal data redacted.

### Safe use of the original participant record
- Treat Ibitola's existing assessment as protected evidence. Do not reset, reassign, resubmit, re-score, edit or delete her record for testing.
- Use the existing experience as the regression specification and inspect the original record read-only where authorised.
- If a write-path replay is required, reproduce the same steps in a controlled QA fixture with equivalent state; do not perform destructive testing against her live account.
- Record separately: **data persistence PASS/FAIL**, **visible save confirmation PASS/FAIL**, **restore PASS/FAIL**, **submission integrity PASS/FAIL**.
- Her historical successful persistence does not by itself prove the current UI feedback is fixed. The confirmation defect remains NOT TESTED until a current replay demonstrates it.

This Ibitola-based replay takes precedence over the generic account-first/full-assessment acceptance wording in the mandatory close-out sequence below. Synthetic fixtures remain appropriate only for destructive, identity, email-delivery, certificate and production-isolation tests that must not be performed on her account.

## 3. Requirement reconciliation

| Source requirement | Current code/evidence | Status | Remaining action |
|---|---|---|---|
| Canonical 17 PRIME skills and five clusters | Site `src/lib/brand.js` defines the canonical 17; `/prime` and `/valu` render from the shared taxonomy. Platform assessment contract uses the five clusters. | **PASS — code** | Keep one taxonomy source; continue regression coverage across reports, profiles and marketplace cards. |
| Enterprise theme “How you create” | Site shared taxonomy uses “How you create”. | **PASS — code** | Search public copy and emails for stale alternatives before release. |
| Nine-question Taster separate from 58-question full assessment | Site `/valu` explains separate Taster and full Index; platform governance and contract distinguish the instruments. Historical 15-question sessions are explicitly legacy-only. | **PASS — source/code contract** | Complete controlled authenticated browser acceptance; do not treat legacy Taster tests as proof of the current journey. |
| No participant-facing question-count/progress leakage | Current homepage CTA avoids a numeric question count; source checks prohibit question-count progress labels. | **PARTIAL — targeted evidence** | Run a public-route and authenticated-flow copy scan; verify every dashboard, email and error state. |
| Five merit designations | Site shared `TIER_DESIGNATIONS` and platform `valuV4Contract.js` define 80–100, 65–79, 50–64, 35–49 and 0–34 bands. | **PASS — application contract** | Production trigger/migration state remains a separate gate; confirm live production writer and read paths before certification. |
| 35-point listing threshold is separate from designation | Site and platform contracts distinguish merit designation from marketplace eligibility. | **PASS — application contract** | Reconfirm production projections and consent/eligibility behavior using read-only evidence. |
| VALU shown in points, not percentages | Site `getValuTier`, dashboard, report, profile and marketplace components use points and shared designation logic. | **PARTIAL — targeted source evidence** | Run a complete cross-surface scan of current site, platform, emails, PDFs and generated reports. |
| Assessment save, resume and completion integrity | Platform PR #335 protects completed records; PR #342 hardens the save protocol; PR #346 adds refresh-before-submit regression coverage. | **PARTIAL — code/tests** | Use Ibitola's last real assessment journey as the primary regression reference. Verify persisted answers read-only, visible save confirmation, refresh/restore, and submission integrity; use an equivalent fixture only for destructive/write-path testing. |
| Clear save-success feedback | Historical Ibitola QA established that persistence succeeded but visible save confirmation was missing. | **NOT CERTIFIED** | Verify current user-facing confirmation and error feedback in a real controlled session; do not misclassify the old issue as data-loss if persistence is proven. |
| Account confirmation and dashboard hand-off | Current code includes confirmation-resend and account-first changes. Site PR #578 addresses secure report-token hand-off after authenticated linking. | **PARTIAL / OPEN** | Controlled-mailbox test is still required. PR #578 CI passes, but its staging workflow was skipped and the PR remains open. |
| Certificate holder identity | Site PR #576 adds canonical professional-holder lookup and fail-closed rendering. | **FIXED IN OPEN PR — NOT ACCEPTED** | Complete a controlled certificate browser test for matching and unresolved holders; CI passes, staging workflow skipped, PR remains open. |
| Marketplace capability wording and trust | Site PR #575 clarifies that Talent/Speaker/Facilitator are participant-declared categories and separates declaration from evidence-approved readiness. | **MERGED — COPY CONTRACT** | Verify actual profile cards and admin evidence workflow; do not describe self-reported details as independently verified. |
| Responsive layout and interaction targets | Site PRs #565/#567/#569 and platform PRs #337/#339 establish shared 12/8/4 grids and responsive assessment composition. Site PR #573 and platform PR #343/#336 address touch-target audit coverage. | **MERGED — TARGETED** | Repeat current production/staging visual and keyboard acceptance after the latest changes. |
| Environment write protection | Site PR #574 and platform PR #347 add fail-closed Cloudflare/Supabase environment guards. Both repositories' automated checks passed; staging deployment workflows were skipped for the platform PR. | **MERGED — CODE/CI** | Verify deployed Worker versions and production/staging project identity from Cloudflare and Supabase read-only evidence. |
| Five low-quality homepage registry profiles from the October brief | The October brief identifies five specific profile records for editorial correction. | **NOT VERIFIED** | Review each record with authorised admin access and verified source information. Do not invent titles or descriptions or delete participant records. |
| Opportunity discovery, live inventory and application handling | The strategic review requires real opportunities, functioning application routes, clear empty states and defined operational ownership. | **NOT VERIFIED AS AN END-TO-END SERVICE** | Verify live opportunity supply, freshness, buyer/application handling and empty states. Do not claim availability or buyer activity without evidence. |
| Claims, credentials and independent validation | Strategic review prohibits claims of independent assessment before validation and unsupported claims about certification, programmes, partnerships or Registry counts. | **AUDIT REQUIRED** | Scan all public pages, campaign copy, emails and programme listings against evidence. |
| Accessibility and security certification | Existing CI, route audits and selected security controls are useful but do not establish WCAG 2.2 AA or full ASVS certification. | **PARTIAL** | Complete keyboard, screen-reader, contrast, focus, reflow, form-error, PostgREST/private-schema and ASVS reviews. |
| Observability and recovery | Existing registers explicitly leave complete alerting, incident and disaster-recovery evidence open. | **NOT VERIFIED** | Complete operational runbooks, alert thresholds, restore drills and incident ownership. |

## 4. Current PR and automated-check evidence

### Site repository

- [PR #578 — Secure the VALU report trigger hand-off](https://github.com/riverwayse-sudo/valoria-site/pull/578): open. CI, quality, security and Cloudflare Worker validation passed. Its staging acceptance workflow was skipped. No report-email or production deployment was performed.
- [PR #576 — Show the verified certificate holder on public records](https://github.com/riverwayse-sudo/valoria-site/pull/576): open. CI, quality, security and Worker validation passed. Its staging acceptance workflow was skipped. No production deployment or certificate mutation was performed.
- [PR #577 — Enforce symmetric cross-repository governance parity](https://github.com/riverwayse-sudo/valoria-site/pull/577): open. CI, quality and security checks passed. Documentation/tooling scope only; no production deployment is expected.
- [PR #575 — Clarify declared capability details](https://github.com/riverwayse-sudo/valoria-site/pull/575): merged. Copy-contract change only.
- [PR #574 — Cloudflare environment write protection](https://github.com/riverwayse-sudo/valoria-site/pull/574): merged. Code and CI evidence; no deployment was included.
- [PR #573 — Marketplace profile action-target audit](https://github.com/riverwayse-sudo/valoria-site/pull/573): merged. Audit/test coverage change; no runtime behavior change.
- [PR #572 — Mobile homepage marketplace alignment](https://github.com/riverwayse-sudo/valoria-site/pull/572): merged.
- [PR #565 — Shared responsive grid](https://github.com/riverwayse-sudo/valoria-site/pull/565): merged; its recorded isolated staging audit covered 41 routes × 6 viewports with no overflow, page-runtime or navigation failures.

### Platform repository

- [PR #347 — Guard assessment Worker writes by Cloudflare environment](https://github.com/riverwayse-sudo/valoria-platform/pull/347): merged. Platform tests, CI, specification/quality evaluations and Worker validation passed; staging deployment workflow was skipped.
- [PR #346 — Refresh-before-submit regression coverage](https://github.com/riverwayse-sudo/valoria-platform/pull/346): merged. Test-only; explicitly does not replace the authenticated browser replay.
- [PR #342 — Full VALU save protocol](https://github.com/riverwayse-sudo/valoria-platform/pull/342): merged. The PR requires separate staging and production acceptance; do not infer that these occurred solely from merge status.
- [PR #335 — Protect completed assessments and restore saved results](https://github.com/riverwayse-sudo/valoria-platform/pull/335): merged. Protects completed assessment records and restore behavior.

For the open site PRs, automated checks are green but staging acceptance was skipped. A green CI result is not equivalent to browser acceptance or production verification.

## 5. Mandatory close-out sequence

1. **Reconcile the live deployment baseline.** Read Cloudflare deployment history and active Worker versions for both production Workers; record exact commit/build provenance. Confirm the Supabase production schema and trigger definitions read-only. Do not infer deployment from GitHub merge state.
2. **Replay Ibitola's last real assessment experience first.** Preserve her existing account and assessment record. Verify persistence read-only, visible save-success feedback, refresh/restore, failure feedback and submission integrity. Use a controlled equivalent fixture only where write-path testing would otherwise risk her data. Then complete account-first Taster acceptance with a separate controlled mailbox and synthetic account. Verify registration, authenticated Taster, all nine answers, completion, confirmation email, token POST, session creation, dashboard hand-off and saved Taster restore.
3. **Complete the separate full VALU acceptance.** Use the same Ibitola-based interaction sequence as the regression specification, with a separate controlled fixture for any destructive test. Verify all 58 questions, autosave checkpoints, refresh, resume, explicit submit, canonical score/designation, report generation, delivery and result restore. Verify all 58 questions, autosave checkpoints, refresh, resume, explicit submit, canonical score/designation, report generation, delivery and result restore. Refresh must never submit.
4. **Verify five-band production designation behavior.** Inspect the actual production trigger and all read/write paths. Compare against the approved five-band contract and separate 35-point listing threshold. Preserve all historical assessment rows and labels. Any production migration requires a reviewed rollback plan and separate explicit approval.
5. **Complete report and certificate acceptance.** Stage and test PR #578 and #576 with synthetic data. Verify ownership, token secrecy, holder identity, fail-closed behavior, idempotency and error recovery. Do not send paid AI-report retries or real participant emails without explicit approval.
6. **Complete Registry and opportunity operations.** Review the five editorial records with verified source information; verify participant-entered visibility consent, profile eligibility, evidence-approved capabilities, live opportunity supply, application routes and empty states.
7. **Complete independent quality certification.** Run critical-route keyboard/screen-reader/contrast checks, privacy/security review, PostgREST exposure checks, observability checks and a recovery drill.
8. **Issue release certification.** Each requirement receives PASS, FAIL, BLOCKED or NOT TESTED with direct evidence. A release score cannot override a critical privacy, identity, data-integrity, scoring or security failure. Production promotion remains a separate, explicitly approved action.

## 6. Non-regression rules

- Preserve the independent 9-question Taster and 58-question full VALU instruments.
- Preserve all answers, scores, assessment history, account links, consent and certificate records.
- Do not rewrite historical designation labels or silently re-score participants.
- Do not equate assessment completion, profile creation, eligibility, participant consent, evidence approval and public visibility.
- Do not convert declared capability categories into verified credentials.
- Do not fabricate Registry profiles, opportunities, buyer activity, outcomes or testimonials.
- Keep production deployment Cloudflare-only and separate from preview/staging validation.
- Follow the Valoria engineering constitution: specify, implement, verify, independently validate, certify, then close.

**Final status:** Source reconciliation completed for the documents and repository evidence reviewed on 29 December 2026. The remaining items above are acceptance and release blockers, not presumed-complete work. No production release is certified by this document.
