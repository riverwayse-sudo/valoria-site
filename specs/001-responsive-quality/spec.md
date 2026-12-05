# Specification: Public-site responsive and interaction quality

Status: Adopted baseline / evaluation specification  
Date: 2026-12-01

## Problem
The public site has multiple routes and shared components. A visual correction on one route can leave other routes, viewport classes, navigation states or shared calls-to-action inconsistent. Build success alone cannot prove that the rendered experience is usable.

## User stories
- As a visitor on a phone, I can read and navigate every public route without horizontal scrolling or clipped content.
- As a visitor using a laptop or desktop, I see consistent content widths, hierarchy, spacing and control alignment.
- As a keyboard or assistive-technology user, I can identify and operate every interactive control.
- As a user who prefers reduced motion, I can access all content without motion-dependent interaction.
- As a Valoria operator, I can inspect repeatable evidence for every release-critical visual and interaction requirement.

## Functional requirements
- FR-001: Critical routes render without uncaught browser exceptions.
- FR-002: The document has no horizontal overflow beyond a 2px tolerance at supported viewports.
- FR-003: Visible primary actions have centred labels, readable text and practical target dimensions of at least 44px.
- FR-004: Navigation and menus are usable by keyboard and touch; essential actions are not hover-only.
- FR-005: Text, cards, images and section layouts wrap without clipping or overlap.
- FR-006: Reduced-motion preference suppresses non-essential animation without hiding content.
- FR-007: Brand typography, colour and component geometry remain consistent with the approved design system.
- FR-008: Public profile and marketplace surfaces never expose private email addresses or privileged account data.
- FR-009: The responsive evaluation runs against isolated staging and stores screenshots plus a machine-readable report.
- FR-010: Existing product journeys and route destinations remain unchanged unless a separate product specification explicitly authorizes the change.

## Viewport matrix
- Small mobile: 360 × 800
- Standard mobile: 390 × 844
- Tablet: 768 × 1024
- Laptop: 1366 × 768
- Desktop: 1440 × 960

## Evaluation coverage
- Route smoke: homepage, marketplace and category routes, profile, login/signup, dashboard entry, VALU entry, programme, legal and contact routes.
- Layout: overflow, clipped card content, viewport fit, text wrapping and image bounds.
- Controls: text alignment, target size, keyboard focus and accessible names.
- Motion: reduced-motion mode and reveal/rail completion.
- Privacy: public HTML and network-visible responses do not expose secrets or private email addresses.
- Browser evidence: screenshot per route/viewport class, console/page errors and JSON result report.

## Non-goals
- No redesign of the site information architecture.
- No changes to authentication, assessment lifecycle, scoring, eligibility or marketplace data.
- No production deployment as part of an evaluation run.
- No replacement of the existing design system or current staging workflows.

## Acceptance
A change is ready for review only when all affected requirements pass locally/CI and the relevant Cloudflare staging browser audit is green. Any known exception must be documented with route, viewport, severity, owner and expiry; critical privacy, journey or accessibility failures cannot be waived silently.
