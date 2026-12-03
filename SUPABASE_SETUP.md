# Supabase setup

The site uses Supabase Auth for registration and login, and the `app_workspaces` table for shared course/content data and private learner data. The browser client uses the project's publishable key; never put a `service_role` or secret key in this project.

## 1. Create the database objects

The app uses shared workspace tables plus protected course-access and payment tables:

- `profiles` stores each Auth user's name, email, and role. A database trigger creates every new profile with the `learner` role, regardless of signup metadata. The only roles are `learner` and `admin`.
- `app_workspaces` stores the public course/content workspace, admin workspace, and each learner's private workspace as JSONB. Separate tables are not needed for those app records.
- `course_access` stores trusted full-course grants, and `course_payments` stores Paystack transactions. Learners can read their own records but cannot create or change them in the browser.
- `course_bundle_access` stores the trusted all-course entitlement. `referral_payout_accounts` and `referral_withdrawals` keep payout details and requests behind learner/admin row-level security.

The role is read from the protected `profiles` table. Authenticated users can update their own name but cannot change their role. New registrations automatically become learners; admin accounts must be promoted manually by a trusted project owner in the SQL Editor.

To provision these objects with the Supabase CLI, run this from PowerShell in the project folder:

```text
powershell -ExecutionPolicy Bypass -File .\setup-supabase.ps1
```

The script signs in to Supabase CLI, links the project, and applies the migration in [`supabase/migrations/`](./supabase/migrations/). Supabase will ask you to authenticate and may ask for the project's database password. The migration creates the tables, signup trigger, helper function, and row-level security policies. Do not put a database password, access token, or service-role key in the website.

Alternatively, in the Supabase dashboard open **SQL Editor**, paste the contents of [`supabase-schema.sql`](./supabase-schema.sql), and run it. Then run the security/privacy migration from [`supabase/migrations/20261108001000_add_security_privacy_controls.sql`](./supabase/migrations/20261108001000_add_security_privacy_controls.sql) in the SQL Editor as well.

If privacy settings report that a table is missing from the API schema cache, the migration has not been applied to that project. If `supabase db push` is blocked because the remote database has older migration versions missing from this checkout, do not mark those unrelated versions as reverted. Run the privacy migration SQL in the linked project's SQL Editor, then mark only this migration as applied with `npx supabase migration repair --remote --status applied 20261108001000`. The app uses that migration to create both privacy tables, apply row-level security, and enable Realtime.

For live referral tracking, apply [`supabase/migrations/20261107230000_enable_real_referrals.sql`](./supabase/migrations/20261107230000_enable_real_referrals.sql) and [`supabase/migrations/20261107234200_enable_live_referral_updates.sql`](./supabase/migrations/20261107234200_enable_live_referral_updates.sql) after the core schema. Referral links attribute new registrations; referral commissions are managed separately from course-payment verification.

## 2. Configure authentication

In **Authentication → URL Configuration**, set the Site URL to the deployed HTTPS website URL and allow that site's `auth.html` callback URL for email confirmation and password recovery.

```text
https://your-deployed-domain.example/**
```

In **Authentication → Providers → Email**, enable email/password sign-in and require email confirmation. New users must open the confirmation link before they can sign in. The auth page lets unverified users request a replacement link.

### Send confirmation links with Resend

1. In Resend, add and verify the domain you will send from, then create an API key with permission to send email.
2. In **Supabase Dashboard → Project Settings → Auth → SMTP Settings** (or **Authentication → SMTP Settings**, depending on the dashboard layout), enable custom SMTP and enter:
   - Host: `smtp.resend.com`
   - Port: `465` (SSL)
   - Username: `resend`
   - Password: your Resend API key
   - Sender email: an address on your verified Resend domain
   - Sender name: `Skill Up Hub`
3. In **Authentication → Email Templates → Confirm signup**, use `{{ .ConfirmationURL }}` so the email contains a link that confirms the account. For example:

   ```html
   <h2>Confirm your Skill Up Hub email</h2>
   <p>Follow this link to confirm your email address and finish signing up:</p>
   <p><a href="{{ .ConfirmationURL }}">Confirm email address</a></p>
   <p>If you did not create an account, you can ignore this email.</p>
   ```

The browser uses Supabase Auth's `signUp` and `resend` methods; Supabase generates and validates confirmation links, then sends the messages through Resend's SMTP service. The Resend API key belongs only in Supabase's SMTP password setting. Do not add it to `.env`, browser code, or the repository. No Resend package or server-side key is needed in this static site.

The site sets the confirmation redirect to `auth.html?mode=confirmed` when it is served over HTTP or HTTPS. For local testing, serve the site from a local web server (for example, `http://localhost:5500`) and allow that local origin and callback path in **Authentication → URL Configuration → Redirect URLs** (for example, `http://localhost:5500/**`). A page opened directly as `file://` cannot be used as an email redirect; in that case Supabase redirects to the configured Site URL instead.

Learner settings and the admin dashboard's **Security & Privacy** page use Auth for password changes, password recovery and TOTP two-factor authentication. Configure the Authenticator Assurance Level and TOTP factor settings in **Authentication → Multi-Factor Authentication**. The privacy migration creates the preference and request tables with row-level security and enables their Realtime updates. Admins review learner requests from the combined **Security & Privacy** page. Apply the migration before using privacy settings or requests.

Session-wide logout is supported by Auth. Per-device login history, IP/location audit, suspicious-login detection, custom security alert delivery, automatic data correction/deletion, and a retention schedule require additional server-side services and are not provided by the static client. Notification and consent choices are saved as preferences; they do not activate delivery or tracking services on their own.

## 3. Assign an administrator

Register the administrator account through the same sign-up page as other learners. After that account appears in **Authentication → Users** and its profile is created, run this in the SQL Editor, replacing the email:

```sql
update public.profiles
set role = 'admin'
where lower(email) = lower('admin@example.com')
returning id, email, role;
```

Confirm the returned row shows `admin`. To return the account to learner access, use `set role = 'learner'` with the same email filter. Only assign admin to accounts you control. Never put an admin password or privileged key in browser code.

To let admins delete registered learner accounts from **Admin → Students**, deploy the server-side account deletion function:

```powershell
npx supabase functions deploy admin-delete-learner
```

The function verifies the signed-in user's admin role before deleting a learner from Supabase Auth. Deletion is permanent; database records linked to that account are removed according to their foreign-key rules. The service-role key remains in the Supabase function environment and is never exposed to the browser.

## 4. Run the site

Deploy the static files to an HTTPS web host and open the deployed `index.html`. Supabase keeps the active sign-in session in tab-scoped session storage so it survives navigation between the site's pages; application data is fetched from and saved to Supabase.

The Vercel deployment uses [`vercel.json`](./vercel.json) to set a Content Security Policy, frame/content-type protections, a strict referrer policy, HSTS, and the canonical site CORS origin (`https://www.skilluphub.online`). Redeploy the site for these response headers to take effect. Vercel's live response currently has no `X-Powered-By` header and reports only `Server: Vercel` without a version; that platform-managed server banner cannot be changed by this static site's configuration.

Supabase Auth applies IP-based limits to sign-in, signup, verification, and recovery endpoints; review these in **Authentication → Rate Limits**. Supabase Edge Functions are hosted separately from Vercel, so Vercel Firewall rules do not limit those function requests. The [`edge_function_rate_limits` migration](./supabase/migrations/20261129100000_add_edge_function_rate_limits.sql) and shared Edge Function code enforce 10 calls per user per function per minute for user-authenticated Edge Functions. Apply database migrations before deploying updated functions. The limiter fails closed if its database function is missing or unavailable.

After applying migrations, deploy the updated user-authenticated Edge Functions so the CORS and rate-limit changes take effect:

```powershell
npx supabase functions deploy admin-delete-learner
npx supabase functions deploy course-payments
npx supabase functions deploy dropbox-sync-content
npx supabase functions deploy dropbox-list-lessons
npx supabase functions deploy dropbox-sync-status
npx supabase functions deploy dropbox-get-content-link
npx supabase functions deploy dropbox-oauth-start
```

Copy `.env.example` to `.env` and set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, then generate the browser configuration:

```powershell
powershell -ExecutionPolicy Bypass -File .\generate-supabase-config.ps1
```

Static hosting does not read `.env` files. The generator reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` and writes `supabase-config.js`, which the browser loads. Deploy that generated file, but never deploy `.env`. Only use a publishable key in browser configuration. Never place a service-role or secret key in this project.

Existing accounts and application data are read from Supabase. Browser-local application data is not used.

If registration reports **“Database error saving new user”**, apply all pending migrations with `powershell -ExecutionPolicy Bypass -File .\setup-supabase.ps1`. If registration still fails, inspect **Supabase Dashboard → Logs → Auth** for the database trigger error.

## 5. Course modules, free previews, and lesson materials

Legacy course modules can have one MP4, MOV, WebM or PDF, stored in the private `course-videos` Supabase Storage bucket. Video files can be up to 512 MB and PDFs up to 25 MB. Dropbox-managed courses use the Dropbox lesson access rules in section 6; existing payment and access records are retained.

Previously hosted video files are not copied automatically. Re-upload original video files through Course management to store them in Supabase Storage.

Apply the lesson-media migration to the linked Supabase project:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup-supabase.ps1
```

The migration recreates or updates the private bucket, limits accepted file types and sizes, and restores the administrator upload/delete policy. Signed-in learners may read first-module materials for published courses as a free preview; materials in other modules require active course or bundle access. The forward migration [`20261130120000_restrict_course_material_previews.sql`](./supabase/migrations/20261130120000_restrict_course_material_previews.sql) enforces this rule in Storage, including when a learner requests a signed URL directly. Existing access grants remain valid for unpublished courses. The pending course-media retirement migration only removes its obsolete Storage policy; it no longer deletes course lesson references before this migration restores media access.

The setup script applies pending migrations to the configured remote project. It may prompt for your Supabase access token or database password; enter credentials only in the terminal, never in the website or chat. If the CLI reports migration-history mismatches, stop and inspect the remote migration list before repairing migration history. Apply only migrations that are present in this checkout and have been reviewed. The course-access and payment tables are used for verified Paystack purchases.

## 6. Dropbox course videos

The admin dashboard connects Dropbox using OAuth authorization-code flow with offline access. Refresh tokens are stored in the service-role-only `dropbox_connections` table and are never returned to the browser. The Dropbox app needs the `files.metadata.read` and `files.content.read` scopes. Configure `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`, and `DROPBOX_CONTENT_ROOT` in **Supabase Dashboard → Project Settings → Edge Functions → Secrets**. The default content root is `/Skill up`. The OAuth redirect URI registered in Dropbox is:

```text
https://dhwntrdxhtueqqteuemg.supabase.co/functions/v1/dropbox-oauth-callback
```

Every top-level folder under the configured content root is discovered during synchronization and becomes a published course. New courses are created with stable IDs; a folder matching an existing course title reuses that course. Only Dropbox-managed courses are shown in the admin and learner catalogs; older manually created courses are retained in storage but hidden. Keep only course folders under the content root, since every folder there is treated as a course. Supported videos and learning files are published automatically during sync. Videos may be stored directly in each course folder or in module subfolders. Supported video formats include MP4, MOV, WebM, M4V, and OGV; the sync also recognizes supported PDF, office document, and ZIP files. For reliable browser playback, encode videos as H.264 MP4 with AAC audio; a supported file extension alone does not guarantee codec support.

Apply the pending migrations using the setup instructions above, then deploy the Dropbox functions:

```powershell
npx supabase functions deploy dropbox-oauth-start
npx supabase functions deploy dropbox-oauth-callback
npx supabase functions deploy dropbox-sync-content
npx supabase functions deploy dropbox-list-lessons
npx supabase functions deploy dropbox-get-content-link
npx supabase functions deploy dropbox-sync-status
```

In **Admin → Dropbox courses**, choose **Connect Dropbox**, approve access, return to the dashboard, then choose **Sync Dropbox**. The sync publishes all supported Dropbox course folders and lessons automatically. It is idempotent, paginates Dropbox results, retains lesson/progress records for missing files, and reports partial errors.

Learners can open a published course from **Explore courses** and watch its first available, published, synced video for free. Access to other videos and materials requires an active individual course purchase or all-course bundle. Playback URLs are short-lived and generated only after server-side lesson authorization. The `dropbox_lesson_progress` table saves playback position and completion under per-user RLS; progress is resumed when a learner reopens an accessible lesson.

Dropbox temporary links are used for playback. Seeking/range-request behavior, large-file streaming, and actual account playback have not been verified in this environment. A successful link response does not guarantee reliable seeking or CDN-level delivery. Test with real Dropbox files after configuration; if range playback is unreliable, use a video streaming/CDN provider for delivery rather than exposing Dropbox credentials.

The migration `20261126100000_remove_dropbox_integration.sql` is intentionally a no-op so existing Dropbox lessons and progress are not dropped. The following forward migration restores/extends the schema and adds secure progress tracking. If the removal migration was already applied to a remote database before this change, restore its Dropbox data from a database backup before syncing; the schema migration cannot reconstruct deleted lesson rows.

## 7. Course payments

Paystack checkout is verified by the `course-payments` Edge Function. Configure `PAYSTACK_SECRET_KEY` in **Supabase Dashboard → Project Settings → Edge Functions → Secrets**; never put it in `.env`, browser configuration, or frontend code. New payments are charged in NGN at ₦5,000 per course or ₦25,000 for all-course access. Historical USD payment records remain unchanged and continue to be shown in their original currency. The referral commission rate is 20%, and referral balances and withdrawals remain in NGN. A pending historical USD purchase may still require the saved USD/NGN rate for referral conversion. Paystack must verify the transaction before access or referral commission is granted.

The payment return URL is fixed server-side to `https://www.skilluphub.online/student.html`; the request cannot choose a callback origin or redirect destination. Deploy the payment verifier after changing it:

```powershell
npx supabase functions deploy course-payments
```

Learners can save bank details in Referral programme and request any amount up to their available balance. After submitting a withdrawal request, the confirmation message says it will be processed within 4-5 hours. Bank transfers are completed manually. No minimum withdrawal applies.

Troubleshooting:

- **PDF preview says “Object not found”:** apply the lesson-media and course-material migrations so the private bucket and access policy exist, then re-upload the PDF if it was uploaded to a different project or before the bucket was configured. Dropbox materials other than the first free video require course or bundle access.
- **Authenticator code is rejected:** use the current 6-digit code for this account's Skill Up Hub entry; enable automatic date/time on the phone and try a fresh code.
- **Course material upload or preview fails:** confirm the `course-videos` bucket migration is applied and the file is within the configured type and size limits. Large file uploads depend on the administrator's network connection.
- **A lesson plays audio without video or will not start:** re-encode the source as H.264 MP4 with AAC audio, sync the Dropbox course again, and retry the lesson.
