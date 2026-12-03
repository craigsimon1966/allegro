# Daily review summary email

Each evening a GitHub Actions job (`.github/workflows/review-digest.yml`) emails the admin a summary of the last 24 hours in the content review: items not approved (major changes), approved with minor changes, approved with no changes, general comments (not about one item), comments on items, edits and items sent back to draft, each with the reviewer, their comment and a link to the item. It also counts the app feedback from teachers (thumbs, surveys, error reports) and lists their written comments. Days with nothing new send no email.

When: 07:00 UTC, which is 6 pm in Sydney during daylight saving and 5 pm from April to October.

To: every admin account (`profiles.is_admin`). To send it somewhere else, add a repository variable `DIGEST_TO` (Settings, Secrets and variables, Actions, Variables) with the addresses, comma separated.

From: `allegro@updates.zomoconsulting.com`, through Resend (the same sending domain as the sign-in emails).

## Setup (once)

In GitHub: Settings, Secrets and variables, Actions, New repository secret. Add:

- `SUPABASE_SERVICE_ROLE_KEY`: the same secret key the Cloudflare Pages site uses (Supabase dashboard, Project settings, API keys).
- `RESEND_API_KEY`: a Resend API key with sending access (Resend dashboard, API keys, Create API key, permission "Sending access", domain updates.zomoconsulting.com).

Then test it: Actions, Daily review summary, Run workflow, tick "Send even if nothing happened".

## Running it by hand

```
SUPABASE_SERVICE_ROLE_KEY=... npm run review:digest -- --dry-run   # prints the email
SUPABASE_SERVICE_ROLE_KEY=... RESEND_API_KEY=... npm run review:digest -- --force
```

The service role key never reaches the browser: the script only runs in GitHub Actions or on a developer's machine.
