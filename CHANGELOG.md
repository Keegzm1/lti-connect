# LTI Connect V0.3 — Navigation & Operations

- Single sidebar New Lead panel with cross-team contact checks, manager review of name/address matches and no automatic merges.
- Operational dashboard, reports, saved lead views, grouped records, follow-up filters and role-scoped global search.
- Settings categories for company, users and teams, roles, operations, integrations, security, audit and retention. Journey Experience is under Company Setup.
- Extended Secure Collect with register tabs, team and customer selection, date ranges, delivery choices and simulated reminder status.
- Demo invitations, resets, MFA/session preferences and retention settings do not provision users, change authentication or delete files.

# LTI Connect V0.2

Preview release for Leisure Travel International. Built on demo/lti-connect with no reseed or change of production branch.

## New customer experience

- A responsive portal, six-stage progress, animated SVG loader, reduced-motion support and explicit simulation notices. The vector wordmark was traced from the supplied image.
- Separate registration and signing challenges. The representative enters the registration code. Only the portal shows the simulated private signing inbox. A verified signing session expires in 30 minutes.
- Read-only terms, correction requests, typed name, initials, optional drawing and two acknowledgements. The original signing link is consumed. A short-lived receipt allows viewing the agreement and certificate.
- Draft, prepared, awaiting signature, signed, cancelled and replaced copies carry DRAFT, FINAL COPY, FINAL COPY, ORIGINAL, VOID and SUPERSEDED respectively. Earlier versions remain downloadable.
- Payment and mandate simulations include failure, cancellation, rejection and expiry states. No banking credentials, real transfers or messages are used.

## Employee walkthrough

1. Create a fictional lead, send the simulated registration code and verify it. Schedule a consultation, simulate an invitation or reminder, and launch from the secure link. Capture consent before attaching meeting simulations.
2. Choose a package and payment method. Prepare the agreement to lock terms. A consultant can request a payment or mandate before signing. Open each simulation link from its notification. Refresh the employee screen after customer actions.
3. Use Secure Send, request a private demo code and open the demo inbox in the customer tab. Verify and review the terms. Submit the signature or request a correction. Withdraw an unpaid agreement to change the profile. After payment or approved mandate, a requested address correction preserves the financial record. Other paid corrections require review.
4. Open the signed customer record, select pack documents, preview, generate and send. Essential documents are locked. Meeting audio and transcription are opt-in and depend on recorded consent. View delivery history and the profile's communication log.
5. A signed agreement, settled balance, approval of any required mandate, and pack delivery trigger closure and a salesperson notification. The balance must be zero in this demonstration.

## Fixes and validation

- Preview-only worker permissions, record revision checks and existing RLS policies continue to enforce assignment. Expired codes, wrong codes, missing signing proof and reused signing links are rejected.
- Simulated sign-in storage tolerates restricted browser storage. Submissions are guarded against duplicate clicks. Signature strokes are normalized across orientation changes.
- Automated checks cover role scope, stale writes, protected fields, document states, consent, OTP expiry, corrections, payment retries, signing proof, PDFs, pack selection and sale closure. Run npm test and npm run build on Node 24.
- Protected preview checks used fictional records, Supabase Auth and Chromium and WebKit viewport emulation. Physical Safari, Android and iOS hardware remain unverified.

## Limitations and production work

- Demo inbox access is simulated, not a second independent delivery channel. Keep the preview protected. The signing certificate documents a demonstration only. Browser controls alone are not production authorisation.
- Meeting launch is a simulation. Recording playback uses speech synthesis. The PDF references the online playback instead of embedding an audio file. Additional supporting material is an illustrative travel checklist.
- Obtain final vector artwork approval, legally approved terms, real identity and delivery providers, regulated payment integrations, certificate validation, tamper-resistant retention and a security review before any live rollout. This branch deliberately blocks non-demo API operations.

## V0.2 · Calendar & Meetings

- Open the Meeting centre on Overview or select Calendar & Meetings. Day, Monday-based week, month and agenda use the browser time zone. Agenda lists appointments from the selected date. Choose the Conflict filter to find the demonstration overlap.
- The calendar and customer profile use the same consultation records, meeting references and editor. Changes save immediately. Refresh when returning from another tab or after another employee edits the same record. Stale revisions are rejected.
- Managers and administrators can transfer hosting within the owner's team. Lead ownership is independent. A host without lead access receives a limited meeting view and can launch the simulation. The owner and managers handle customer information, edits, reminders and recordings. Finance and compliance retain only their assigned profile access.
- Availability indicates a scheduled appointment covering the current minute. Workload counts ongoing and future bookings per host. Conversion counts completed meetings followed by a signed agreement on the linked lead. It does not attribute marketing credit.
- Appointment conflicts are checked in the editor and again in PostgreSQL across leads. The demonstration intentionally includes an overlapping pair, historical outcomes, transfers and reschedules. Meeting invitations have separate tokens and invalidate on changes of time, host or active status.
- Outlook, Microsoft 365, Google Calendar, Teams, Meet and Zoom are not connected. The platform field and optional external event reference are reserved for future connectors. No paid calendar libraries or message providers were added.
- Local checks cover fixture idempotency, role visibility, host-only projections, transfer permissions, consent, back-to-back bookings and conflict rejection.

## Secure Collect and Journey Engine
- Added Document Centre, lead checklists, simulated OTP and file submissions, assigned reviews, replacement history, alerts and mandatory approval checks.
- Added Settings → Journey Experience with editable stage messages, animated previews, defaults and document permissions. Booking wording remains separate.
- No changes to login credentials, external services or payment clearance.
