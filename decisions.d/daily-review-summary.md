## 4 Dec 2026: daily review summary email

Craig asked for a daily summary of review feedback, comments, approvals and flags. Not in SPEC.md or TECH_SPEC.md. Simplest options chosen:

- **Scheduled GitHub Actions job, not a Cloudflare or Supabase cron.** Cloudflare Pages has no cron triggers, and a Supabase cron needs a live database change plus an Edge Function. The job reads Supabase with the service role key and sends through the Resend API, both as GitHub secrets. No database change.
- **The last 24 hours, sent at 07:00 UTC** (6 pm AEDT, 5 pm AEST). GitHub cron runs in UTC only, so the time moves by an hour outside daylight saving.
- **Quiet days send nothing.** The email footer says so, so a missing email means nothing happened.
- **Recipients are the admin accounts** in the database, so no email address is written into the repo. `DIGEST_TO` overrides it.
- **Flagged and "not approved, major changes" are the same thing** since PR 75, so they are one section. Teacher feedback is included as counts plus written comments; error report text is left out (it is on /admin/feedback).
