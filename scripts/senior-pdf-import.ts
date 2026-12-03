// Reads senior general maths syllabuses that can only be downloaded by hand (their sites block
// automated downloads), and writes content/curriculum/senior-maths-pdf.json.
//   QCAA General Mathematics 2025 (Queensland)
//   SCSA Mathematics Applications ATAR, Year 11 (from 2026) and Year 12 (from 2027) (WA)
//   BSSS Mathematical Applications T (ACT)
//   VCAA VCE Mathematics Study Design 2023 (.docx), General Mathematics Units 1 to 4 (Victoria),
//   from https://www.vcaa.vic.edu.au/sites/default/files/2025-10/2023MathematicsSD.docx
// Run with: npx tsx scripts/senior-pdf-import.ts <file> [<file> ...]   (PDFs need pdftotext)
// Only the states of the documents given are replaced; other states' entries are kept.
// Each document is recognised by its own title. Entries use the document's own numbering, since
// none of these syllabuses has outcome codes. Nothing here is typed by hand.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { join } from 'node:path';

interface SeniorOutcome {
  code: string;
  states: string[];
  course: string;
  years: string[];
  text: string;
}

const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/[’]/g, "'").trim();
const yearOfUnit = (unit: number) => (unit <= 2 ? '11' : '12');

/** "Unit N" headings followed by "Topic N: Title" headings (QCAA and BSSS layouts). */
function unitTopics(text: string, prefix: string, states: string[], course: string) {
  const out: SeniorOutcome[] = [];
  let unit = 0;
  for (const line of text.split('\n')) {
    const u = /^\s*Unit ([1-4])[ab]?:/.exec(line);
    if (u) unit = Number(u[1]);
    const t = /^\s*Topic ([1-9]): (.+?)\s*$/.exec(line);
    if (!t || !unit || /\.{5,}/.test(line)) continue;
    const code = `${prefix} Unit ${unit} Topic ${t[1]}`;
    if (out.some((o) => o.code === code)) continue;
    out.push({ code, states, course, years: [yearOfUnit(unit)], text: tidy(t[2]!) });
  }
  return out;
}

/** "Topic 1.1: Title (20 hours)" headings (SCSA layout). */
function scsaTopics(text: string) {
  const out: SeniorOutcome[] = [];
  for (const m of text.matchAll(/^\s*Topic ([1-4])\.(\d+): (.+?)(?:\s*\(\d+ hours\))?\s*$/gm)) {
    const unit = Number(m[1]);
    const code = `SCSA Topic ${m[1]}.${m[2]}`;
    if (out.some((o) => o.code === code)) continue;
    out.push({
      code,
      states: ['WA'],
      course: 'SCSA Mathematics Applications ATAR',
      years: [yearOfUnit(unit)],
      text: `${tidy(m[3]!)} (Unit ${unit})`,
    });
  }
  return out;
}

/** VCE General Mathematics: Units 1 and 2 by area of study, Units 3 and 4 by named topic. */
function vceGeneral(docx: Buffer) {
  const xml = strFromU8(unzipSync(new Uint8Array(docx))['word/document.xml']!);
  const paras = [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((m) => ({
    style: /<w:pStyle w:val="([^"]+)"/.exec(m[0])?.[1] ?? '',
    text: tidy(m[0].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')),
  }));
  const course = 'VCE General Mathematics';
  const out: SeniorOutcome[] = [];
  let unit = 0;
  let area = 0;
  let areaTitle = '';
  for (const [i, p] of paras.entries()) {
    const u = /^Unit ([12]): (.+)$/.exec(p.text);
    if (p.style === 'VCAAHeading1') unit = u && u[2] === 'General Mathematics' ? Number(u[1]) : 0;
    if (!unit) continue;
    const a = /^Area of Study (\d)$/.exec(p.text);
    if (a) area = Number(a[1]);
    if (p.style === 'VCAAHeading3' && area) areaTitle = p.text;
    if (p.style === 'VCAAHeading4' && area) {
      const code = `VCE Unit ${unit} Area of Study ${area}`;
      if (!out.some((o) => o.code === code))
        out.push({
          code,
          states: ['VIC'],
          course,
          years: ['11'],
          text: `${p.text} (${areaTitle})`,
        });
      area = 0;
    }
    if (i > 0 && /^Outcomes?$/.test(p.text)) area = 0;
  }
  // "Unit 3 comprises Data analysis and Recursion and financial modelling, and Unit 4 comprises
  // Matrices and Networks and decision mathematics." The topic names are the four Heading 4s.
  const at = paras.findIndex((p) => p.text === 'Units 3 and 4: General Mathematics');
  const intro = paras.slice(at).find((p) => p.text.startsWith('Unit 3 comprises'))?.text ?? '';
  const topics = paras
    .slice(at)
    .filter((p) => p.style === 'VCAAHeading4' && intro.includes(p.text))
    .map((p) => p.text);
  for (const t of [...new Set(topics)]) {
    const n = intro.indexOf(t) < intro.indexOf('Unit 4') ? 3 : 4;
    out.push({ code: `VCE Unit ${n} ${t}`, states: ['VIC'], course, years: ['12'], text: t });
  }
  return out;
}

const OUT = join(process.cwd(), 'content', 'curriculum', 'senior-maths-pdf.json');
const found: SeniorOutcome[] = [];
for (const file of process.argv.slice(2)) {
  if (file.endsWith('.docx')) {
    const v = vceGeneral(readFileSync(file));
    if (v.length < 10) throw new Error(`Too few VCE topics: ${v.length}`);
    found.push(...v);
    continue;
  }
  const text = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' });
  const head = tidy(text.slice(0, 3000));
  let doc: SeniorOutcome[];
  if (/General Mathematics 2025/.test(head))
    doc = unitTopics(text, 'QCAA', ['QLD'], 'QCAA General Mathematics');
  else if (/MATHEMATICS APPLICATIONS ATAR course/i.test(head)) doc = scsaTopics(text);
  else if (/Mathematical Applications T/.test(head))
    doc = unitTopics(text, 'BSSS', ['ACT'], 'BSSS Mathematical Applications');
  else throw new Error(`Not a known syllabus: ${file}`);
  if (doc.length < 6) throw new Error(`Too few topics in ${file}: ${doc.length}`);
  found.push(...doc);
}
// Keep other states' entries, so one document can be re-read without the others.
const replaced = new Set(found.flatMap((o) => o.states));
const kept = existsSync(OUT)
  ? (JSON.parse(readFileSync(OUT, 'utf8')) as SeniorOutcome[]).filter(
      (o) => !o.states.some((s) => replaced.has(s)),
    )
  : [];
const all = [...kept, ...found];
writeFileSync(OUT, JSON.stringify(all, null, 2) + '\n');
console.log(`Senior (from documents): ${all.length} topics, ${found.length} updated.`);
