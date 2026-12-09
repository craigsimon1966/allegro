import { describe, expect, it } from 'vitest';
import { MISCONCEPTIONS, UNITS } from '@shared/catalogue';
import {
  checkAllContent,
  comparisonIssues,
  notationIssues,
  triangleOrderIssues,
} from '@shared/contentRules';
import known from './contentRules.known.json';

describe('content rule checks (docs/content-rules.md)', () => {
  it('R8 flags plain-type maths but not maths in $...$ or units such as m²', () => {
    expect(notationIssues('1/8 is bigger than 1/5')).toEqual(['1/8', '1/5']);
    expect(notationIssues('$\\frac{1}{8}$ and $(x + 4)^2$ and $3a$')).toEqual([]);
    expect(notationIssues('(x + 4)² is x² + 16')).toEqual([')²', 'x²', 'x + 4']);
    expect(notationIssues('An area of 12 m² or 30 cm²')).toEqual([]);
    expect(notationIssues('3a means 3 apples')).toEqual(['3a']);
    expect(notationIssues('count in 5s')).toEqual([]);
    expect(notationIssues('x^2 and x squared')).toEqual(['x^2', 'x squared']);
  });
  it('R13 flags "bigger or smaller?"', () => {
    expect(comparisonIssues('Is each slice bigger or smaller?')).toEqual(['bigger or smaller?']);
    expect(comparisonIssues('Which slice is bigger?')).toEqual([]);
  });
  it('R2 flags a longer side opposite a smaller angle', () => {
    const tri = (sides: string[]) =>
      '```visual\n' + JSON.stringify({ type: 'triangle', angles: [30, 60, 90], sides }) + '\n```';
    expect(triangleOrderIssues(tri(['5 cm', '8 cm', '10 cm']))).toEqual([]);
    expect(triangleOrderIssues(tri(['12 cm', '8 cm', '10 cm']))).toHaveLength(2);
  });
  it('new content adds no issues, and fixed issues come off the known list', () => {
    const found = checkAllContent(UNITS, MISCONCEPTIONS).map(
      (i) => `${i.rule} ${i.where}: ${i.message}`,
    );
    const unique = [...new Set(found)].sort();
    // A failure here lists the new issue: fix the content (see docs/content-rules.md).
    expect(unique.filter((i) => !known.includes(i))).toEqual([]);
    // A failure here means content was fixed: take these lines out of contentRules.known.json.
    expect(known.filter((i) => !unique.includes(i))).toEqual([]);
  });
});
