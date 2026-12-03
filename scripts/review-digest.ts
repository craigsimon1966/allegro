import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { reviewItems, type ReviewRow } from '../shared/review';
import {
  buildDigest,
  coloursFromTokens,
  type DigestFeedback,
  type ReviewEvent,
} from './reviewDigest';

// Daily review summary email. Run by .github/workflows/review-digest.yml each evening.
//
//   npm run review:digest              sends the email if anything happened in the last 24 hours
//   npm run review:digest -- --dry-run prints the email instead of sending it
//   npm run review:digest -- --force   sends even when nothing happened (to test the setup)
//
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (to read the review history and feedback),
// and RESEND_API_KEY to send. It goes to every admin's email (profiles.is_admin), unless
// DIGEST_TO lists addresses, comma separated. Nothing from it ever reaches the browser.

const dryRun = process.argv.includes('--dry-run');

// Until the GitHub secrets are added, the scheduled run warns instead of failing every day.
if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() && process.env.GITHUB_ACTIONS) {
  console.log(
    '::warning::Daily review summary is not set up yet. Add the GitHub secrets in docs/review-digest.md.',
  );
  process.exit(0);
}
const force = process.argv.includes('--force');

const env = (name: string, fallback?: string) => {
  const v = process.env[name]?.trim() || fallback;
  if (!v) {
    console.error(
      `Missing ${name}. Add it as a GitHub Actions secret (see docs/review-digest.md).`,
    );
    process.exit(1);
  }
  return v;
};

const supabaseUrl = env('SUPABASE_URL', 'https://ffwasexoqbdjqdsaiuek.supabase.co');
const db = createClient(supabaseUrl, env('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const appUrl = env('APP_URL', 'https://allegro-16u.pages.dev');
const from = env('DIGEST_FROM', 'Allegro <allegro@updates.zomoconsulting.com>');

const now = new Date();
// A little over a day, so a late-running job still sees everything; buildDigest trims to 24 hours.
const since = new Date(now.getTime() - 26 * 60 * 60 * 1000).toISOString();

async function must<T>(
  q: PromiseLike<{ data: T | null; error: { message: string } | null }>,
  what: string,
) {
  const { data, error } = await q;
  if (error) throw new Error(`Could not read ${what}: ${error.message}`);
  return data as T;
}

const events = await must<ReviewEvent[]>(
  db
    .from('content_review_events')
    .select('id, item_kind, item_id, action, comment, actor_name, created_at')
    .gte('created_at', since)
    .order('created_at')
    .limit(2000),
  'review history',
);
const feedback = await must<DigestFeedback[]>(
  db
    .from('feedback')
    .select('target, thumbs, scores, comment, created_at')
    .gte('created_at', since)
    .order('created_at')
    .limit(2000),
  'feedback',
);
const rows = await must<ReviewRow[]>(
  db.from('content_reviews').select('*').limit(5000),
  'review status',
);

const colours = coloursFromTokens(
  readFileSync(join(import.meta.dirname, '..', 'src', 'styles', 'tokens.css'), 'utf8'),
);
const digest = buildDigest({ events, feedback, items: reviewItems(), rows, now, appUrl, colours });

if (digest.empty && !force) {
  console.log('No review activity or feedback in the last 24 hours. No email sent.');
  process.exit(0);
}

async function recipients(): Promise<string[]> {
  const listed = (process.env.DIGEST_TO ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (listed.length) return listed;
  const admins = await must<{ user_id: string }[]>(
    db.from('profiles').select('user_id').eq('is_admin', true),
    'admins',
  );
  const emails: string[] = [];
  for (const a of admins) {
    const { data, error } = await db.auth.admin.getUserById(a.user_id);
    if (error) throw new Error(`Could not read an admin's email: ${error.message}`);
    if (data.user?.email) emails.push(data.user.email);
  }
  if (!emails.length) throw new Error('No admin account found to send the summary to.');
  return emails;
}

if (dryRun) {
  console.log(`Subject: ${digest.subject}\n\n${digest.text}`);
  process.exit(0);
}

const to = await recipients();
const res = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${env('RESEND_API_KEY')}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ from, to, subject: digest.subject, html: digest.html, text: digest.text }),
});
if (!res.ok) {
  console.error(`Resend refused the email (${res.status}): ${await res.text()}`);
  process.exit(1);
}
console.log(`Sent "${digest.subject}" to ${to.length} admin${to.length === 1 ? '' : 's'}.`);
