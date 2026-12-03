// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { reviewItems } from '../../shared/review';
import {
  buildDigest,
  coloursFromTokens,
  escapeHtml,
  type DigestFeedback,
  type ReviewEvent,
} from '../../scripts/reviewDigest';

const colours = coloursFromTokens(readFileSync('src/styles/tokens.css', 'utf8'));
const now = new Date('2026-12-04T07:00:00Z'); // 6 pm Friday in Sydney (AEDT)
const items = reviewItems();
const unit = items.find((i) => i.kind === 'unit')!;

let id = 0;
const ev = (over: Partial<ReviewEvent>): ReviewEvent => ({
  id: ++id,
  item_kind: unit.kind,
  item_id: unit.id,
  action: 'approved',
  comment: null,
  actor_name: 'Denise Halliday',
  created_at: '2026-12-04T01:00:00Z',
  ...over,
});
const fb = (over: Partial<DigestFeedback>): DigestFeedback => ({
  target: 'lesson',
  thumbs: null,
  scores: null,
  comment: null,
  created_at: '2026-12-04T02:00:00Z',
  ...over,
});
const build = (events: ReviewEvent[], feedback: DigestFeedback[] = []) =>
  buildDigest({ events, feedback, items, rows: [], now, appUrl: 'https://app.test/', colours });

describe('daily review summary', () => {
  it('is empty when nothing happened in the last 24 hours', () => {
    const d = build(
      [ev({ created_at: '2026-12-03T06:59:00Z' })],
      [fb({ created_at: '2026-12-02T00:00:00Z' })],
    );
    expect(d.empty).toBe(true);
  });

  it('groups each outcome with the reviewer, comment and a link to the item', () => {
    const d = build([
      ev({ action: 'approved' }),
      ev({ action: 'approved_minor', comment: 'Fix the second example' }),
      ev({ action: 'flagged', comment: 'Wrong answer in question 2' }),
      ev({ action: 'commented', comment: 'Looks good overall' }),
    ]);
    expect(d.empty).toBe(false);
    expect(d.subject).toBe(
      'Allegro review summary, Fri 4 Dec: 2 approved, 1 not approved, 3 comments',
    );
    expect(d.text).toContain('Not approved or flagged, major changes (1)');
    expect(d.text).toContain('Approved, minor changes (1)');
    expect(d.text).toContain('Approved, no changes (1)');
    expect(d.text).toContain('"Wrong answer in question 2"');
    expect(d.text).toContain(`https://app.test/review/unit/${unit.id}`);
    expect(d.text).toContain('Denise Halliday');
    expect(d.text).toMatch(/Overall: 0 of \d+ items approved/);
  });

  it('lists general comments in their own section, linked to the general comments page', () => {
    const d = build([
      ev({
        item_kind: 'general',
        item_id: 'general',
        action: 'commented',
        comment: 'Units are too long overall',
      }),
      ev({ action: 'commented', comment: 'On this unit' }),
    ]);
    expect(d.text).toContain('General comments (1)');
    expect(d.text).toContain('"Units are too long overall"');
    expect(d.text).toContain('https://app.test/review/general');
    expect(d.text).toContain('Comments (1)');
    expect(d.subject).toContain('2 comments');
  });

  it('summarises app feedback without listing error report text', () => {
    const d = build(
      [],
      [
        fb({ thumbs: 1 }),
        fb({ thumbs: -1, comment: 'Too long for my Year 7s' }),
        fb({ target: 'error', comment: 'TypeError: x is undefined' }),
        fb({ target: 'survey', scores: { q1: 4 } }),
      ],
    );
    expect(d.empty).toBe(false);
    expect(d.text).toContain('Thumbs: 1 up, 1 down');
    expect(d.text).toContain('1 survey answered');
    expect(d.text).toContain('1 error report');
    expect(d.text).toContain('Too long for my Year 7s');
    expect(d.text).not.toContain('TypeError');
  });

  it('escapes what reviewers type before putting it in the HTML', () => {
    const d = build([ev({ action: 'commented', comment: '<script>alert(1)</script>' })]);
    expect(d.html).not.toContain('<script>');
    expect(d.html).toContain(escapeHtml('<script>alert(1)</script>'));
  });

  it('has no em dashes', () => {
    const d = build([ev({ action: 'flagged', comment: 'x' })], [fb({ thumbs: 1 })]);
    expect(d.html + d.text + d.subject).not.toMatch(/—/);
  });
});
