// Automatic checks for the content rules in docs/content-rules.md (approved 10 Dec 2026).
//
// Only the rules a script can test reliably are here; the rest are on the reviewer checklist.
// Each issue names its rule (R1, R2 ...) so a reviewer can look it up. A unit test runs these over
// every unit and misconception, against a list of known issues that shrinks as content is fixed,
// so new content can't add a failure. Pure and small: it runs in the browser, Functions and tests.
import type { Misconception, MicroUnit } from './types';
import { parseVisual, visualBlocksIn, type VisualSpec } from './visuals';

export interface RuleIssue {
  rule: string;
  /** Unit or misconception id, with the field, e.g. "sec-trig-01 workedExampleMd". */
  where: string;
  message: string;
}

/** Topics where the maths depends on a picture (R1). */
export const DIAGRAM_TOPICS = [
  'measurement.trigonometry',
  'measurement.solids',
  'measurement.area-volume-angles',
  'measurement.length-area-angles',
  'primary.shape-position',
];

/** Topics where a number line shows an operation, so it needs its jumps (R4). */
const OPERATION_TOPICS = ['number.integers'];

/** Text with maths, visuals and code taken out, so only the plain words are checked. */
export function wordsOnly(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/(?<!\\)\$(?:\\\$|[^$])*?(?<!\\)\$/g, ' ')
    .replace(/`[^`]*`/g, ' ');
}

/** R8: maths written in plain type instead of textbook notation. */
export function notationIssues(md: string): string[] {
  const text = wordsOnly(md);
  const found: string[] = [];
  for (const m of text.matchAll(/(?<![\d/.])\(?[−-]?\d+\)?\s?\/\s?\(?\d+\)?(?![\d/])/g))
    found.push(m[0]);
  for (const m of text.matchAll(/[a-z\d)]\s?\^\s?\(?[\w-]+/gi)) found.push(m[0]);
  // x² or (x + 4)², but not units such as m² and cm².
  for (const m of text.matchAll(/\)\s?[²³]|\b(?!m[²³])[a-z][²³]/g)) found.push(m[0]);
  // Pronumerals in plain type: 3a, 2x, y = 4, x + 2.
  for (const m of text.matchAll(/\b\d+(?!s\b)[a-z]\b/g)) found.push(m[0]);
  for (const m of text.matchAll(/\b[a-z]\s?[=+×÷]\s?[−-]?[\da-z]\b/g)) found.push(m[0]);
  for (const m of text.matchAll(/\b[a-z] squared\b/gi)) found.push(m[0]);
  return found;
}

/** R13: a comparison asked as "bigger or smaller?" instead of "which is bigger?". */
export function comparisonIssues(md: string): string[] {
  return [
    ...wordsOnly(md).matchAll(
      /\b(bigger|larger|greater|more|longer|heavier|taller)\s+or\s+(smaller|less|fewer|shorter|lighter)\s*\?/gi,
    ),
  ].map((m) => m[0]);
}

const visualsIn = (md: string): VisualSpec[] =>
  visualBlocksIn(md).flatMap((raw) => {
    const p = parseVisual(raw);
    return p.ok ? [p.spec] : [];
  });

const firstNumber = (s: string) => {
  const m = s.replace(/−/g, '-').match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : undefined;
};

/** R2: numbered side labels must be in the same order as the angles opposite them. */
export function triangleOrderIssues(md: string): string[] {
  const out: string[] = [];
  for (const v of visualsIn(md)) {
    if (v.type !== 'triangle' || !v.sides) continue;
    const known = v.sides.flatMap((s, i) => {
      const n = s ? firstNumber(s) : undefined;
      return n === undefined ? [] : [{ n, angle: v.angles[i]!, label: s }];
    });
    for (const a of known)
      for (const b of known)
        if (a.angle > b.angle + 0.01 && a.n < b.n)
          out.push(
            `side ${a.label} is opposite a larger angle (${a.angle}°) than side ${b.label} (${b.angle}°) but is shorter`,
          );
  }
  return out;
}

/** The text fields of a unit, with their names, including every question and parallel. */
export function unitTexts(u: MicroUnit): { field: string; md: string }[] {
  const out = [
    { field: 'hook', md: u.hook },
    { field: 'coreIdeaMd', md: u.coreIdeaMd },
    { field: 'workedExampleMd', md: u.workedExampleMd ?? '' },
    { field: 'tryTomorrow', md: u.tryTomorrow },
    { field: 'reflectPrompt', md: u.reflectPrompt },
  ];
  for (const q of u.checkItems) {
    const qs = [q, ...(q.parallels ?? [])];
    for (const item of qs) {
      const at = `${item.id}`;
      out.push({ field: `${at} stem`, md: item.stemMd });
      out.push({
        field: `${at} feedback`,
        md: [item.feedbackCorrect, item.feedbackIncorrect].join('\n'),
      });
      for (const w of item.wrongAnswers ?? [])
        out.push({ field: `${at} wrong answer`, md: w.feedback });
      if (item.workedSolutionMd) out.push({ field: `${at} solution`, md: item.workedSolutionMd });
      for (const o of item.options ?? []) out.push({ field: `${at} option`, md: o });
    }
  }
  return out.filter((t) => t.md);
}

export function checkUnit(u: MicroUnit): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const add = (rule: string, field: string, message: string) =>
    issues.push({ rule, where: `${u.id} ${field}`, message });

  // R1: a diagram in the worked example and in at least one question.
  if (u.tags.some((t) => DIAGRAM_TOPICS.includes(t))) {
    if (!visualBlocksIn(u.workedExampleMd ?? '').length)
      add('R1', 'workedExampleMd', 'needs a diagram: the maths depends on one');
    if (!u.checkItems.some((q) => visualBlocksIn(q.stemMd).length))
      add('R1', 'checkItems', 'no question has a diagram: the maths depends on one');
  }

  for (const { field, md } of unitTexts(u)) {
    for (const f of notationIssues(md)) add('R8', field, `write "${f}" in maths notation`);
    for (const f of comparisonIssues(md))
      add('R13', field, `"${f}": name both things and ask which`);
    for (const f of triangleOrderIssues(md)) add('R2', field, f);
    // R4: a number line showing an operation shows its moves.
    if (u.tags.some((t) => OPERATION_TOPICS.includes(t)))
      for (const v of visualsIn(md))
        if (v.type === 'number_line' && !v.jumps.length)
          add('R4', field, 'number line with no jumps: show the moves');
  }

  // R10: every misconception the unit lists explains a wrong answer in one of its questions.
  // PCK units ask the teacher about the error itself, so their questions have no student answers.
  const explained = new Set(
    u.checkItems
      .flatMap((q) => [q, ...(q.parallels ?? [])])
      .flatMap((q) => (q.wrongAnswers ?? []).map((w) => w.misconceptionId)),
  );
  for (const id of u.domain === 'PCK' ? [] : u.misconceptionIds)
    if (!explained.has(id))
      add('R10', 'misconceptionIds', `${id} is not linked to any wrong answer`);

  return issues;
}

export function checkMisconception(m: Misconception): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const fields = ['studentSays', 'whyItHappens', 'howToRespond', 'diagnosticQuestion'] as const;
  for (const field of fields) {
    for (const f of notationIssues(m[field]))
      issues.push({
        rule: 'R8',
        where: `${m.id} ${field}`,
        message: `write "${f}" in maths notation`,
      });
    for (const f of comparisonIssues(m[field]))
      issues.push({
        rule: 'R13',
        where: `${m.id} ${field}`,
        message: `"${f}": name both things and ask which`,
      });
  }
  return issues;
}

export function checkAllContent(units: MicroUnit[], misconceptions: Misconception[]): RuleIssue[] {
  return [...units.flatMap(checkUnit), ...misconceptions.flatMap(checkMisconception)];
}

/** The rules a reviewer checks by eye, as questions, shown beside the review (docs/content-rules.md). */
export const REVIEW_CHECKLIST: { rule: string; ask: string }[] = [
  {
    rule: 'R1',
    ask: 'Is there a diagram wherever the maths depends on one, in the example and the question?',
  },
  {
    rule: 'R2',
    ask: 'Do the diagrams look roughly right (angles, longest side opposite the largest angle)?',
  },
  {
    rule: 'R3',
    ask: 'Are shapes regular only when they need to be, and shown in more than one orientation?',
  },
  { rule: 'R4', ask: 'Do number lines and area models show the moves, step by step?' },
  {
    rule: 'R5',
    ask: 'Are ratio and pattern tables annotated (÷3, ×5, +1), without giving a question away?',
  },
  { rule: 'R6', ask: 'Is each representation introduced in a sentence before it is used?' },
  { rule: 'R7', ask: 'Is an idea said in words once, then written in notation from then on?' },
  { rule: 'R9', ask: 'Do letters always stand for numbers, never objects?' },
  {
    rule: 'R10',
    ask: 'Is each misconception one students genuinely and commonly have, on this exact task?',
  },
  {
    rule: 'R11',
    ask: 'Do feedback and try tomorrow use only the method the unit teaches (or say what must come first)?',
  },
  {
    rule: 'R12',
    ask: 'Do the examples start simple and build, and does the question match the last example?',
  },
  { rule: 'R13', ask: 'Does every comparison name both things and ask "which"?' },
  { rule: 'R14', ask: 'Is the language of maths used (substitute, rate of change, part to part)?' },
  { rule: 'R15', ask: 'Is the reflect prompt about this unit’s idea, not teaching in general?' },
  { rule: 'R16', ask: 'For a context unit: is there a scene and one concrete resource or person?' },
];
