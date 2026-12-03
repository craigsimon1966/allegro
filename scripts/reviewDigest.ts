// Daily review summary email (Craig, 4 Dec 2026). Pure functions only, so they can be unit
// tested: group the last day's content review actions and app feedback into an email.
// scripts/review-digest.ts fetches the rows from Supabase and sends the result with Resend.
import {
  KIND_LABELS,
  effectiveStatus,
  progressOf,
  type ReviewItem,
  type ReviewKind,
  type ReviewRow,
} from '../shared/review';

/** One row of content_review_events (migrations 0005 and 0006). */
export interface ReviewEvent {
  id: number;
  /** 'general' is a comment on the review as a whole (migration 0008), not on one item. */
  item_kind: ReviewKind | 'general';
  item_id: string;
  action: 'approved' | 'approved_minor' | 'flagged' | 'edited' | 'commented' | 'reopened';
  comment: string | null;
  actor_name: string;
  created_at: string;
}

/** One row of the feedback table (0001_init.sql), as /admin/feedback reads it. */
export interface DigestFeedback {
  target: string;
  thumbs: number | null;
  scores: Record<string, number> | null;
  comment: string | null;
  created_at: string;
}

export interface DigestColours {
  ink: string;
  muted: string;
  rule: string;
  accent: string;
  error: string;
}

export interface DigestInput {
  events: ReviewEvent[];
  feedback: DigestFeedback[];
  items: ReviewItem[];
  rows: ReviewRow[];
  /** When the run happened; the summary covers the 24 hours before it. */
  now: Date;
  appUrl: string;
  colours: DigestColours;
}

export interface Digest {
  /** Nothing happened in the window, so no email is sent. */
  empty: boolean;
  subject: string;
  text: string;
  html: string;
}

interface Line {
  title: string;
  kind: string;
  link: string;
  who: string;
  when: string;
  comment: string | null;
}

interface Section {
  heading: string;
  lines: Line[];
}

const COMMENT_MAX = 4000;

const sydneyDate = (d: Date) =>
  new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Sydney',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
    .format(d)
    .replace(',', '');

const sydneyTime = (d: Date) =>
  new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Sydney',
    weekday: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clip(s: string | null): string | null {
  const t = s?.trim();
  if (!t) return null;
  return t.length > COMMENT_MAX
    ? `${t.slice(0, COMMENT_MAX - 1).trimEnd()}… (the full comment is in the app)`
    : t;
}

/** Titles can be long questions in Markdown; keep the first line, without maths markup. */
function shortTitle(s: string): string {
  const first = s.split('\n').find((l) => l.trim()) ?? s;
  const plain = first
    .replace(/\$+/g, '')
    .replace(/[*_`#]/g, '')
    .trim();
  return plain.length > 90 ? `${plain.slice(0, 89).trimEnd()}…` : plain;
}

export function inWindow<T extends { created_at: string }>(rows: T[], now: Date): T[] {
  const end = now.getTime();
  const start = end - 24 * 60 * 60 * 1000;
  return rows.filter((r) => {
    const t = Date.parse(r.created_at);
    return t > start && t <= end;
  });
}

export function buildDigest(input: DigestInput): Digest {
  const { now, appUrl, colours } = input;
  const events = inWindow(input.events, now).sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );
  const feedback = inWindow(input.feedback, now);
  const byKey = new Map(input.items.map((i) => [`${i.kind}:${i.id}`, i]));
  const base = appUrl.replace(/\/+$/, '');

  const line = (e: ReviewEvent): Line => {
    if (e.item_kind === 'general')
      return {
        title: 'General comment',
        kind: 'Not about one item',
        link: `${base}/review/general`,
        who: e.actor_name,
        when: sydneyTime(new Date(e.created_at)),
        comment: clip(e.comment),
      };
    const item = byKey.get(`${e.item_kind}:${e.item_id}`);
    return {
      title: shortTitle(item?.title ?? e.item_id),
      kind: KIND_LABELS[e.item_kind].one,
      link: `${base}/review/${encodeURIComponent(e.item_kind)}/${encodeURIComponent(e.item_id)}`,
      who: e.actor_name,
      when: sydneyTime(new Date(e.created_at)),
      comment: clip(e.comment),
    };
  };
  const general = (e: ReviewEvent) => e.item_kind === 'general';
  const of = (...actions: ReviewEvent['action'][]) =>
    events.filter((e) => !general(e) && actions.includes(e.action)).map(line);

  const sections: Section[] = [
    { heading: 'General comments', lines: events.filter(general).map(line) },
    { heading: 'Not approved or flagged, major changes', lines: of('flagged') },
    { heading: 'Approved, minor changes', lines: of('approved_minor') },
    { heading: 'Approved, no changes', lines: of('approved') },
    { heading: 'Comments', lines: of('commented') },
    { heading: 'Edits made', lines: of('edited') },
    { heading: 'Sent back to draft', lines: of('reopened') },
  ];

  const comments = feedback.filter((f) => f.target !== 'error' && f.comment?.trim());
  const errors = feedback.filter((f) => f.target === 'error');
  const up = feedback.filter((f) => f.thumbs === 1).length;
  const down = feedback.filter((f) => f.thumbs === -1).length;
  const surveys = feedback.filter((f) => f.scores && Object.keys(f.scores).length).length;

  const statuses = input.items.map((i) =>
    effectiveStatus(
      i,
      input.rows.find((r) => r.item_kind === i.kind && r.item_id === i.id),
    ),
  );
  const progress = progressOf(statuses);

  const count = (h: string) => sections.find((s) => s.heading === h)!.lines.length;
  const flagged = count('Not approved or flagged, major changes');
  const approved = count('Approved, minor changes') + count('Approved, no changes');
  const commented =
    count('General comments') +
    count('Comments') +
    events.filter((e) => e.action !== 'commented' && e.comment?.trim()).length;
  const empty = events.length === 0 && feedback.length === 0;

  const headline = [
    plural(approved, 'approved', 'approved'),
    plural(flagged, 'not approved', 'not approved'),
    plural(commented, 'comment'),
  ];
  if (feedback.length)
    headline.push(plural(feedback.length, 'piece of feedback', 'pieces of feedback'));
  const subject = `Allegro review summary, ${sydneyDate(now)}: ${headline.join(', ')}`;
  const progressLine = `Overall: ${progress.approved} of ${progress.total} items approved, ${progress.flagged} not approved, ${progress.todo} still to review.`;
  const intro = `Review activity in Allegro in the 24 hours to ${sydneyTime(now)} (Sydney time).`;

  // Plain text version.
  const text: string[] = [intro, '', progressLine, ''];
  for (const s of sections) {
    if (!s.lines.length) continue;
    text.push(`${s.heading} (${s.lines.length})`);
    for (const l of s.lines) {
      text.push(`- ${l.title} (${l.kind}), ${l.who}, ${l.when}`);
      if (l.comment) text.push(`  "${l.comment}"`);
      text.push(`  ${l.link}`);
    }
    text.push('');
  }
  if (feedback.length) {
    text.push('Feedback from the app');
    if (up || down) text.push(`- Thumbs: ${up} up, ${down} down`);
    if (surveys) text.push(`- ${plural(surveys, 'survey', 'surveys')} answered`);
    if (errors.length) text.push(`- ${plural(errors.length, 'error report')}`);
    for (const f of comments) text.push(`- On ${f.target}: "${clip(f.comment)}"`);
    text.push(`  ${base}/admin/feedback`, '');
  }
  text.push(`Open the review queue: ${base}/review`);

  // HTML version: ruled lines, no cards, to match the app.
  const e = escapeHtml;
  const font = 'font-family: Arial, sans-serif; font-size: 15px; line-height: 1.5;';
  const h = (t: string) =>
    `<h3 style="margin: 24px 0 4px; font-size: 16px; color: ${colours.ink}; border-bottom: 2px solid ${colours.ink}; padding-bottom: 4px">${e(t)}</h3>`;
  const html: string[] = [
    `<div style="${font} color: ${colours.ink}; max-width: 640px">`,
    `<h2 style="margin: 0 0 8px; font-size: 20px">Allegro review summary, ${e(sydneyDate(now))}</h2>`,
    `<p style="margin: 0 0 4px; color: ${colours.muted}">${e(intro)}</p>`,
    `<p style="margin: 0 0 8px"><strong>${e(progressLine)}</strong></p>`,
  ];
  for (const s of sections) {
    if (!s.lines.length) continue;
    html.push(h(`${s.heading} (${s.lines.length})`));
    for (const l of s.lines) {
      const colour = s.heading.startsWith('Not approved') ? colours.error : colours.accent;
      html.push(
        `<div style="padding: 8px 0; border-bottom: 1px solid ${colours.rule}">`,
        `<a href="${e(l.link)}" style="color: ${colour}; font-weight: bold">${e(l.title)}</a>`,
        `<div style="color: ${colours.muted}; font-size: 13px">${e(l.kind)}, ${e(l.who)}, ${e(l.when)}</div>`,
        l.comment
          ? `<div style="margin-top: 4px; white-space: pre-wrap">${e(l.comment)}</div>`
          : '',
        `</div>`,
      );
    }
  }
  if (feedback.length) {
    html.push(h('Feedback from the app'));
    const bits: string[] = [];
    if (up || down) bits.push(`Thumbs: ${up} up, ${down} down`);
    if (surveys) bits.push(`${plural(surveys, 'survey', 'surveys')} answered`);
    if (errors.length) bits.push(plural(errors.length, 'error report'));
    if (bits.length) html.push(`<p style="margin: 8px 0">${e(bits.join('. '))}.</p>`);
    for (const f of comments) {
      html.push(
        `<div style="padding: 8px 0; border-bottom: 1px solid ${colours.rule}">`,
        `<div style="color: ${colours.muted}; font-size: 13px">On ${e(f.target)}, ${e(sydneyTime(new Date(f.created_at)))}</div>`,
        `<div style="white-space: pre-wrap">${e(clip(f.comment) ?? '')}</div>`,
        `</div>`,
      );
    }
    html.push(
      `<p style="margin: 8px 0"><a href="${e(base)}/admin/feedback" style="color: ${colours.accent}">All feedback</a></p>`,
    );
  }
  html.push(
    `<p style="margin: 24px 0 0"><a href="${e(base)}/review" style="color: ${colours.accent}; font-weight: bold">Open the review queue</a></p>`,
    `<p style="margin: 16px 0 0; color: ${colours.muted}; font-size: 13px">Sent each evening when there has been review activity or feedback. Days with nothing new get no email.</p>`,
    `</div>`,
  );

  return { empty, subject, text: text.join('\n'), html: html.filter(Boolean).join('\n') };
}

/** Reads the email colours from src/styles/tokens.css, so the email matches the app. */
export function coloursFromTokens(css: string): DigestColours {
  const get = (name: string) => {
    const m = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
    if (!m) throw new Error(`tokens.css has no --${name}`);
    return (m[1] ?? '').trim();
  };
  return {
    ink: get('ink'),
    muted: get('muted'),
    rule: get('border'),
    accent: get('green-700'),
    error: get('error'),
  };
}
