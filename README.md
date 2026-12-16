# LTI Connect

Next.js workspace for Leisure Travel International. Uses Supabase Auth and PostgreSQL, Tailwind CSS, a shadcn-style Button built on Radix Slot and CVA, and server-rendered PDF downloads. Amounts are illustrative whole rand. This is a demonstration. Use fictional contacts only until reviewed for live use.

## Local demo

1. Install Node 24 and run `npm ci`. Create a **new, isolated Supabase project**. Disable public signups. Execute schema.sql once in its SQL editor. Do not reuse this database or its keys for production.
2. Copy .env.example to .env.local. Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY from this project. Set LTI_SECRET to a fresh value from `openssl rand -hex 32`. Keep all keys server-side. Set LTI_DEMO=true and DEMO_PROJECT_URL to the same URL as SUPABASE_URL. Keep APP_URL at http://localhost:3000 with no trailing slash.
3. In a private interactive terminal run `node --env-file=.env.local seed.mjs` once. Save the generated passwords in a password manager. The script creates admin, superadmin, manager1–2, rep1–5, finance and compliance at lti-demo.example, two teams and 25 fictional leads. If interrupted, start with a fresh demo project.
4. Run `npm run dev` and open http://localhost:3000. Sign in as rep1. Open a new lead, send a contact code and enter the simulated code shown in the notification. Add a consultation. Recording and transcript simulation requires the consent checkbox. To close a scheduled appointment, record its outcome at the same meeting time.
5. Issue an agreement and open the simulated link in the notification. Enter the customer name and accept. Refresh the workspace to download the signed PDF. Create and approve a simulated payment or mandate in another tab, then refresh to review the balance. Links expire after 24 hours. Reissuing replaces the previous link. No banking data or funds are processed.
6. Admins can assign a representative and separately grant a finance and compliance user access in Assignments. Managers can assign only within their team. Team names define the grouping. Editing a rep's team moves their portfolio. Superadmins manage privileged roles and the company name. New staff receive a Supabase invite and set their password after opening it.

## Deployment target

Import main into Vercel using the Next.js preset and Node 24. Production builds disable demonstration mode, including simulated delivery, payments and recordings. Use a fresh Supabase project with schema.sql, no demo accounts, signups off and the deployed HTTPS origin in Supabase Auth's redirect allowlist. Set APP_URL to that same origin. Set database keys and a fresh LTI_SECRET in the hosting environment. Leave LTI_DEMO false and DEMO_PROJECT_URL unset. Configure RESEND_API_KEY and EMAIL_FROM for verified-sender email, plus TWILIO_SID, TWILIO_TOKEN and TWILIO_FROM for SMS. Create the first user in Supabase Auth and use its UUID below in the SQL editor.

```sql
insert into public.staff (id,name,role)
values ('REPLACE_WITH_AUTH_UUID','Platform owner','superadmin');
```

## Controls and limitations

- User JWTs scope reads through RLS. Authenticated clients cannot write tables or read challenge secrets. The server validates inputs and roles, then uses a service-only SQL function with ownership checks and revision matching. Lead changes and audit inserts commit together. A failed outbound delivery still consumes a request and may require a resend.
- OTPs verify possession of one selected channel, never legal identity. Codes last five minutes with five guesses, a one-minute resend delay and five sends per lead per hour. Demo mode deliberately exposes codes and links to the operator. Never enable it with real contacts.
- Issued terms are frozen in the lead. The signed JSON snapshot is the stored agreement. PDFs are generated on demand. The typed acknowledgment is a demonstration of electronic consent. It has no trusted timestamp or external certificate. The PDF uses Helvetica with limited character coverage. Have legal and security teams review the contract text, evidence, retention, access and delivery before real use.
- Access is record-scoped. Finance and compliance see the full assigned record. Dashboard totals cover loaded records up to the Supabase row limit. Sessions use tab storage and require sign-in after expiry. Add pagination, granular field policies, global rate limits and production monitoring before scaling.
- Run `npm test` for local PostgreSQL policy tests with PGlite and API workflow tests with a mocked Supabase transport. Run `npm run build` for a production compile. Test provider delivery separately in your environment.

## Protected Vercel demo branch

Use only an isolated empty Supabase project with email signups disabled. Apply schema.sql once and seed from a private terminal using the Local demo procedure above. Do not use Supabase production credentials. Authenticated preview operators see simulated codes and single-use customer links. Treat access as confidential.

Scope SUPABASE_URL, DEMO_PROJECT_URL (same URL), SUPABASE_ANON_KEY, LTI_PREVIEW_WORKER_PASSWORD, LTI_SECRET and LTI_DEMO=true to Preview and the demo/lti-connect branch only. Mark secrets Sensitive. Vercel supplies VERCEL_ENV and VERCEL_URL. Links use the protected deployment origin. No live delivery keys, external storage bucket or payment provider are needed. Supabase stores agreements in PostgreSQL. Use the Vercel authentication gate for staff and customer portal testers.

Optimized builds on Vercel Preview require explicit demo mode. Authentication is limited to enabled seeded demo staff. Invitations are blocked. Production must have a separate database and no demo flag. GET /api reports configuration presence only, not service health. Confirm connectivity by signing in and reloading a saved record. A new deployment is needed after changing Vercel variables.

For a fresh preview database, also run preview-access.sql. Create a confirmed Supabase Auth user worker@lti-server.example with a unique random password of at least 32 bytes. Put this password in the Sensitive preview worker variable. Insert its UUID into lti_private.preview_worker(id). Never grant the worker a staff profile. Only the preview server uses it for restricted record operations. Do not give Vercel Preview the project service key. The local seed process still requires an administrator key.
