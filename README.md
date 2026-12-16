# LTI Connect V0.2

Next.js workspace for Leisure Travel International. Uses Supabase Auth and PostgreSQL, Tailwind CSS, a shadcn-style Button built on Radix Slot and CVA, and server-rendered PDF downloads. Amounts are illustrative whole rand. This is a demonstration. Use fictional contacts only until reviewed for live use.

## Local demo

1. Install Node 24 and run `npm ci`. Create a **new, isolated Supabase project**. Disable public signups. Execute schema.sql once in its SQL editor. Do not reuse this database or its keys for production.
2. Copy .env.example to .env.local. Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY from this project. Set LTI_SECRET to a fresh value from `openssl rand -hex 32`. Keep all keys server-side. Set LTI_DEMO=true and DEMO_PROJECT_URL to the same URL as SUPABASE_URL. Keep APP_URL at http://localhost:3000 with no trailing slash.
3. In a private interactive terminal run `node --env-file=.env.local seed.mjs` once. Save the generated passwords in a password manager. The script creates admin, superadmin, manager1–2, rep1–5, finance and compliance at lti-demo.example, two teams and 25 fictional leads. If interrupted, start with a fresh demo project.
4. Run `npm run dev` and open http://localhost:3000. Sign in as rep1. Open a new lead, send a contact code and enter the simulated code shown in the notification. Add a consultation. Recording and transcript simulation requires the consent checkbox. To close a scheduled appointment, record its outcome at the same meeting time.
5. Issue an agreement and open the simulated link in the notification. Request the simulated signing code and reveal it in the customer demo inbox. Verify, review, enter the name and initials, acknowledge the terms and submit. Refresh the workspace to download the signed PDF. Create and approve a simulated payment or mandate in another tab, then refresh to review the balance. Links expire after 24 hours. Reissuing replaces the previous link. No banking data or funds are processed.
6. Admins can assign a representative and separately grant a finance and compliance user access in Assignments. Managers can assign only within their team. Team names define the grouping. Editing a rep's team moves their portfolio. Superadmins manage privileged roles and the company name. Account invitations are disabled in this demonstration.

## Upgrading the existing protected preview

Start from demo/lti-connect. Use upgrade-v02.sql once on the existing isolated preview database. It extends the two operation lists without reinitializing tables, accounts or customer data. Never rerun seed.mjs on an existing demo. Do not apply the upgrade to production. See CHANGELOG.md for the customer walkthrough.

## Controls and limitations

- User JWTs scope reads through RLS. Authenticated clients cannot write tables or read challenge secrets. The server validates inputs and roles, then uses a service-only SQL function with ownership checks and revision matching. Lead changes and audit inserts commit together. All outbound communication is simulated.
- OTPs verify possession of one selected channel, never legal identity. Codes last five minutes with five guesses, a one-minute resend delay and five sends per lead per hour. Only registration codes appear in the operator's notification. The simulated signing inbox requires the Secure Send link, and a separate signing code issues a 30-minute access proof. Anyone with a link and preview access can simulate that second factor. Never enable it with real contacts.
- Issued terms are frozen in the lead. The signed JSON snapshot is the stored agreement. PDFs are generated on demand. The typed acknowledgment is a demonstration of electronic consent. It has no trusted timestamp or external certificate. The PDF uses Helvetica with limited character coverage. Have legal and security teams review the contract text, evidence, retention, access and delivery before real use.
- Access is record-scoped. Finance and compliance see the full assigned record. Dashboard totals cover loaded records up to the Supabase row limit. Sessions use tab storage and require sign-in after expiry. Add pagination, granular field policies, global rate limits and production monitoring before scaling.
- Run `npm test` for local PostgreSQL policy tests with PGlite and API workflow tests with a mocked Supabase transport. Run `npm run build` for a production compile. Test provider delivery separately in your environment.

## Protected Vercel demo branch

Use only an isolated empty Supabase project with email signups disabled. Apply schema.sql once and seed from a private terminal using the Local demo procedure above. Do not use Supabase production credentials. Authenticated preview operators see simulated codes and single-use customer links. Treat access as confidential.

Scope SUPABASE_URL, DEMO_PROJECT_URL (same URL), SUPABASE_ANON_KEY, LTI_PREVIEW_WORKER_PASSWORD, LTI_SECRET and LTI_DEMO=true to Preview and the feature/v0.2-lti-customer-experience branch only. Mark secrets Sensitive. Vercel supplies VERCEL_ENV and VERCEL_URL. Links use the protected deployment origin. No live delivery keys, external storage bucket or payment provider are needed. Supabase stores agreements in PostgreSQL. Use the Vercel authentication gate for staff and customer portal testers.

Optimized builds on Vercel Preview require explicit demo mode. Authentication is limited to enabled seeded demo staff. Invitations are blocked. The V0.2 API refuses non-demo operation. GET /api reports configuration presence only, not service health. Confirm connectivity by signing in and reloading a saved record. A new deployment is needed after changing Vercel variables.

For a fresh preview database, also run preview-access.sql. Create a confirmed Supabase Auth user worker@lti-server.example with a unique random password of at least 32 bytes. Put this password in the Sensitive preview worker variable. Insert its UUID into lti_private.preview_worker(id). Never grant the worker a staff profile. Only the preview server uses it for restricted record operations. Do not give Vercel Preview the project service key. The local seed process still requires an administrator key.

### Meeting centre setup

For an existing V0.2 database apply calendar.sql once. To include the fictional 35-appointment walkthrough, run calendar-demo.sql **before** calendar.sql in the same transaction, after the five demo reps and their leads exist. This order permits an intentional conflict for training. Do not rerun account seeding. Both scripts have already been applied to the hosted isolated preview. Staff manage appointments from Calendar & Meetings or the lead profile. Use the simulated customer link in the invitation or reminder to exercise the customer loader and join flow.

### Secure Collect and Journey Experience (protected preview only)
Apply collect.sql once after calendar.sql on the isolated worker-enabled preview. Select an open lead assigned to finance for the financial review demo. Draft links activate on simulated send. Resends, rejection and replacement rotate the link. Reissue a revoked required request to complete review. Required items stay on hold even if revoked. Link expiry controls portal access. Deadlines are reminders. Existing role assignments govern reviewer access. Notifications appear in-app on refresh or return to the tab.

Never use personal files or real customer details. Local selection only previews files. The server stores synthetic sample types, versions and timestamps, never file bytes or filenames. The inbox on the link simulates OTP and is not a second factor. No real delivery, storage provider, scanner or payment settlement is connected. Private links still require Vercel preview access.

Before production, enforce server-side, tenant- and document-level permissions on every action, audit access and lock down service identities. Use private encrypted object storage with managed keys, short-lived scoped URLs, revocation and strict retention. Validate size, signatures and decoded content on the server, isolate previews and quarantine uploads until malware scanning passes. Deliver OTP separately to a verified channel with per-account, link and IP throttling, replay prevention and alerts. Protect append-only review and access logs against changes and redact secrets. Approve POPIA purpose, notice, consent or lawful basis, access and correction procedures, processor agreements, retention schedule, legal holds, deletion including backups, and incident response before collecting personal information.

Apply audit.sql once after collect.sql for the restricted audit feed. Administrators can read company events and compliance can read assigned lead events. The audit screen filters the most recent API result (up to the configured database row limit). Older events are retained. Invitations and access resets only record simulations. Existing employees remain editable. Monthly targets are entered by administrators and overdue thresholds default to seven days. Last contact uses the latest manual contact date, logged communication or completed consultation. Search runs only on records returned to the signed-in user. ID- and PP- fields are fictional only. Unassigned leads will be empty while the schema requires an owner.

### V0.3 — Navigation & Operations
Apply v03.sql after audit.sql on the isolated demo. Cross-team checks block exact matches during insert. Managers may acknowledge a name/address-only warning with a reason. No records merge. The server stores keyed digests for new fictional ID- and PP- fields. Exact lookup is limited to admins and compliance within their visible portfolio. Personal lead view preferences persist per browser and employee. Reminder status is calculated when a request is viewed, without background delivery. MFA, timeout and retention preferences are simulations, with no enforcement or deletion jobs.
