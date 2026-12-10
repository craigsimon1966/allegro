// The official maths curriculum lists, and the checks every code passes before a teacher sees it.
// content/curriculum/*.json come from ACARA and NESA via scripts/curriculum-import.ts, from the
// VCAA and SCSA Word documents via scripts/state-curriculum-import.ts, never typed by hand.
// A code is shown only when it is in the official list AND it belongs to the teacher's year
// (or, for NSW outcomes, the stage that covers that year). Anything else, including -TODO
// placeholders and codes a model might make up, is dropped.
import ac9File from '../content/curriculum/ac9-maths.json';
import nswFile from '../content/curriculum/nsw-maths.json';
import seniorFile from '../content/curriculum/senior-maths.json';
import seniorPdfFile from '../content/curriculum/senior-maths-pdf.json';
import vicFile from '../content/curriculum/vic-maths.json';
import waFile from '../content/curriculum/wa-maths.json';
import { TAGS, tagById } from './tags';
import { stateById } from './states';

export interface Ac9Code {
  code: string;
  year: string;
  strand: string;
  text: string;
}
export interface NswOutcome {
  code: string;
  stage: string;
  years: string[];
  text: string;
}

/** A checked code, ready to show: the code, where it sits, and its official wording. */
export interface CheckedCode {
  code: string;
  /** "Year 8" for AC v9, "Stage 4" for NSW. */
  level: string;
  text: string;
}

export interface CurriculumRefs {
  ac9: string[];
  nsw: string[];
  /** Senior general maths outside NSW (SACE, TASC), named by each document's own numbering. */
  senior?: string[];
  /** Victorian Curriculum 2.0 Mathematics content descriptions (VC2M codes). */
  vic?: string[];
  /**
   * WA Curriculum Mathematics (SCSA). The WA document has no codes, so each entry is named the
   * way the document organises it: year level and sub-strand, e.g. "Year 8 Algebraic techniques".
   */
  wa?: string[];
}
export interface VicCode {
  code: string;
  year: string;
  strand: string;
  text: string;
}
export interface WaEntry {
  code: string;
  year: string;
  strand: string;
  substrand: string;
  text: string;
}
export interface SeniorOutcome {
  code: string;
  states: string[];
  course: string;
  years: string[];
  text: string;
}

export const AC9: Ac9Code[] = ac9File;
export const NSW: NswOutcome[] = nswFile;
const AC9_BY_CODE = new Map(AC9.map((c) => [c.code, c]));
const NSW_BY_CODE = new Map(NSW.map((c) => [c.code, c]));
export const SENIOR: SeniorOutcome[] = [...seniorFile, ...seniorPdfFile];
const SENIOR_BY_CODE = new Map(SENIOR.map((c) => [c.code, c]));
export const VIC: VicCode[] = vicFile;
export const WA: WaEntry[] = waFile;
const VIC_BY_CODE = new Map(VIC.map((c) => [c.code, c]));
const WA_BY_CODE = new Map(WA.map((c) => [c.code, c]));

export const YEAR_LEVELS = ['F', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] as const;

/** Years 11 and 12 follow each state's own senior course, not AC v9. */
export const SENIOR_YEARS = ['11', '12'] as const;
/** Every year a teacher can plan a lesson for. */
export const PLAN_YEARS = [...YEAR_LEVELS, ...SENIOR_YEARS] as const;
export const isSeniorYear = (year: string) => (SENIOR_YEARS as readonly string[]).includes(year);

/** The senior general maths course Allegro has for each state so far. */
const SENIOR_COURSES: Record<string, string> = {
  NSW: 'NSW Mathematics Standard',
  SA: 'SACE General Mathematics',
  NT: 'SACE General Mathematics',
  TAS: 'TASC General Mathematics',
  QLD: 'QCAA General Mathematics',
  WA: 'SCSA Mathematics Applications ATAR',
  ACT: 'BSSS Mathematical Applications',
  VIC: 'VCE General Mathematics',
};
export function seniorCourseFor(state: string | null | undefined): string | null {
  return SENIOR_COURSES[stateById(state)?.id ?? 'NSW'] ?? null;
}

export const yearLabel = (year: string) => (year === 'F' ? 'Foundation' : `Year ${year}`);

/** Several years for a heading: "Year 8", "Years 8, 9", "Foundation and Year 1". */
export function yearsLabel(years: string[]): string {
  const ys = [...new Set(years)].sort(
    (a, b) => PLAN_YEARS.indexOf(a as never) - PLAN_YEARS.indexOf(b as never),
  );
  const rest = ys.filter((y) => y !== 'F');
  const nums =
    rest.length === 1 ? `Year ${rest[0]}` : rest.length ? `Years ${rest.join(', ')}` : '';
  if (!ys.includes('F')) return nums;
  return nums ? `Foundation and ${nums}` : 'Foundation';
}

/** The NSW stage that covers a school year, e.g. "8" is Stage 4. */
export function nswStageFor(year: string): string | null {
  const o = NSW.find((n) => n.years.includes(year));
  return o ? o.stage : null;
}

/** Years in the same NSW stage, e.g. "8" gives ["7", "8"]. */
export function stageYears(year: string): string[] {
  return NSW.find((n) => n.years.includes(year))?.years ?? [year];
}

const fitsYears = (codeYears: string[], years: string[] | null) =>
  !years || years.length === 0 || codeYears.some((y) => years.includes(y));

/** An AC v9 code, checked against the official list and (when given) the teacher's years. */
export function checkAc9(code: string, years: string[] | null): CheckedCode | null {
  const c = AC9_BY_CODE.get(code);
  if (!c || !fitsYears([c.year], years)) return null;
  return { code: c.code, level: yearLabel(c.year), text: c.text };
}

/** A NSW outcome, checked against the NESA list and the stage that covers the teacher's years. */
export function checkNsw(code: string, years: string[] | null): CheckedCode | null {
  const c = NSW_BY_CODE.get(code);
  if (!c || !fitsYears(c.years, years)) return null;
  return { code: c.code, level: c.stage, text: c.text };
}

/** A Victorian Curriculum 2.0 code, checked against the VCAA list and the teacher's years. */
export function checkVic(code: string, years: string[] | null): CheckedCode | null {
  const c = VIC_BY_CODE.get(code);
  if (!c || !fitsYears([c.year], years)) return null;
  return { code: c.code, level: yearLabel(c.year), text: c.text };
}

/** A WA Curriculum entry (year and sub-strand), checked against the SCSA list and the years. */
export function checkWa(code: string, years: string[] | null): CheckedCode | null {
  const c = WA_BY_CODE.get(code);
  if (!c || !fitsYears([c.year], years)) return null;
  return { code: c.code, level: c.year === 'F' ? 'Pre-primary' : `Year ${c.year}`, text: c.text };
}

/** A senior outcome outside NSW, checked against the official list, the state and the year. */
export function checkSenior(
  code: string,
  years: string[] | null,
  state?: string | null,
): CheckedCode | null {
  const c = SENIOR_BY_CODE.get(code);
  if (!c || !fitsYears(c.years, years)) return null;
  if (state !== undefined && !c.states.includes(stateById(state)?.id ?? 'NSW')) return null;
  return { code: c.code, level: c.course, text: c.text };
}

/** Keeps only the codes that pass both checks, in order, without repeats. */
export function checkRefs(
  refs: CurriculumRefs,
  years: string[] | null,
): {
  ac9: CheckedCode[];
  nsw: CheckedCode[];
  senior: CheckedCode[];
  vic: CheckedCode[];
  wa: CheckedCode[];
} {
  const keep = (codes: string[], check: (c: string, y: string[] | null) => CheckedCode | null) => {
    const seen = new Set<string>();
    return codes.flatMap((c) => {
      const r = seen.has(c) ? null : check(c, years);
      seen.add(c);
      return r ? [r] : [];
    });
  };
  return {
    ac9: keep(refs.ac9, checkAc9),
    nsw: keep(refs.nsw, checkNsw),
    senior: keep(refs.senior ?? [], checkSenior),
    vic: keep(refs.vic ?? [], checkVic),
    wa: keep(refs.wa ?? [], checkWa),
  };
}

/**
 * The curriculum rows to show. AC v9 for every state (it is what every state's maths builds on);
 * then the state's own curriculum for NSW (NESA syllabus), Victoria (Victorian Curriculum 2.0)
 * and WA (WA Curriculum). Only checked entries show, so no placeholder ever reaches the screen.
 * Rows with nothing valid are left out.
 */
export function curriculumRows(
  refs: CurriculumRefs,
  state: string | null | undefined,
  years: string[] | null,
): { label: string; codes: CheckedCode[] }[] {
  const checked = checkRefs(refs, years);
  const rows = [{ label: 'AC v9', codes: checked.ac9 }];
  // With no state chosen, NSW, as before (the demo teachers are all in NSW).
  const s = stateById(state)?.id ?? 'NSW';
  if (s === 'NSW') rows.push({ label: 'NSW syllabus', codes: checked.nsw });
  if (s === 'VIC') rows.push({ label: 'Victorian Curriculum 2.0', codes: checked.vic });
  if (s === 'WA') rows.push({ label: 'WA Curriculum', codes: checked.wa });
  const senior = checked.senior.filter((c) => SENIOR_BY_CODE.get(c.code)?.states.includes(s));
  if (senior.length) rows.push({ label: seniorCourseFor(s) ?? 'Senior course', codes: senior });
  return rows.filter((r) => r.codes.length > 0);
}

/** Does this topic belong in this year? Topics with no year list (teaching practice) fit any year. */
export function topicFitsYear(tagId: string, year: string): boolean {
  const t = tagById(tagId);
  if (!t) return false;
  return t.yearLevels.length === 0 || t.yearLevels.includes(year);
}

/**
 * Lesson topics for a year: maths topics (CK) and topic-specific teaching (PCK) that are tied to
 * the years they are taught in (content/tags.json, checked against AC v9). Years 11 and 12 offer
 * the topics of the state's senior course, checked against that state's official outcomes.
 */
export function lessonTopicsFor(year: string, state?: string | null) {
  if (isSeniorYear(year)) {
    const s = stateById(state)?.id ?? 'NSW';
    return TAGS.filter(
      (t) =>
        t.domain === 'CK' &&
        (t.states ?? []).includes(s) &&
        topicFitsYear(t.id, year) &&
        (s === 'NSW'
          ? topicRefs(t.id).nsw.some((c) => checkNsw(c, [year]))
          : (topicRefs(t.id).senior ?? []).some((c) => checkSenior(c, [year], s))),
    );
  }
  return TAGS.filter(
    (t) =>
      (t.domain === 'CK' || t.domain === 'PCK') &&
      t.yearLevels.length > 0 &&
      !t.states &&
      topicFitsYear(t.id, year) &&
      // A lesson topic is maths content with official codes. A general teaching approach
      // (such as differentiation) is learnt in the week, not planned as a lesson topic.
      topicRefs(t.id).ac9.length > 0 &&
      // Victoria and WA have their own lists. A topic shows there only once it has an
      // official code for that year, so a teacher never plans from an unmatched topic.
      stateCodesFit(t.id, year, stateById(state)?.id),
  );
}

function stateCodesFit(tagId: string, year: string, state?: string) {
  if (state === 'VIC') return (topicRefs(tagId).vic ?? []).some((c) => checkVic(c, [year]));
  if (state === 'WA') return (topicRefs(tagId).wa ?? []).some((c) => checkWa(c, [year]));
  return true;
}

/** A topic's codes (content/tags.json), for lessons. Checking against the year happens on display. */
export function topicRefs(tagId: string): CurriculumRefs {
  const c = (tagById(tagId) as { curriculum?: CurriculumRefs } | undefined)?.curriculum;
  return {
    ac9: c?.ac9 ?? [],
    nsw: c?.nsw ?? [],
    senior: c?.senior ?? [],
    vic: c?.vic ?? [],
    wa: c?.wa ?? [],
  };
}

/** "Year 8, NSW Stage 4" or "Year 8, Queensland": the line that says who a plan was built for. */
export function builtForLine(opts: {
  years: string[];
  state?: string | null;
  role?: string | null;
}): string {
  const parts: string[] = [];
  const ys = [...new Set(opts.years)].sort(
    (a, b) => PLAN_YEARS.indexOf(a as never) - PLAN_YEARS.indexOf(b as never),
  );
  if (ys.length) parts.push(yearsLabel(ys));
  const s = stateById(opts.state);
  if (s?.id === 'NSW' && ys.length) {
    const stages = [...new Set(ys.map(nswStageFor).filter(Boolean))];
    if (stages.length) parts.push(`NSW ${stages.join(' and ')}`);
  } else if (s) parts.push(s.name);
  if (opts.role) parts.push(opts.role);
  return parts.join(', ');
}
