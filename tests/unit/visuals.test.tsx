import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '@testing-library/react';
import { describeVisual, parseVisual, visualBlocksIn, visualSvg } from '@shared/visuals';
import { MathText } from '@/components/MathText';

describe('maths visuals', () => {
  it('draws a graph from a rule, with a description for screen readers', () => {
    const r = parseVisual(
      '{"type":"graph","xMin":-2,"xMax":3,"yMin":-4,"yMax":8,"lines":[{"m":2,"c":-1}]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { svg } = visualSvg(r.spec);
    expect(svg).toMatch(/^<svg /);
    expect(describeVisual(r.spec)).toBe(
      'Graph with x from −2 to 3 and y from −4 to 8, the line y = 2x − 1.',
    );
  });

  it('escapes labels so a spec cannot inject markup', () => {
    const r = parseVisual(
      '{"type":"bar_model","bars":[{"label":"<script>","parts":[{"label":"a\\"b"}]}]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { svg } = visualSvg(r.spec);
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;');
  });

  it('rejects specs that are not JSON or out of range', () => {
    expect(parseVisual('not json').ok).toBe(false);
    expect(parseVisual('{"type":"array","rows":40,"cols":2}').ok).toBe(false);
    expect(parseVisual('{"type":"spiral"}').ok).toBe(false);
  });

  it('MathText renders a ```visual block as a figure, and a broken one as a note', () => {
    const md =
      'Before.\n\n```visual\n{"type":"number_line","min":-3,"max":4,"jumps":[{"from":-2,"to":3,"label":"+5"}]}\n```\n\nAfter.\n\n```visual\n{oops}\n```';
    const { container } = render(<MathText>{md}</MathText>);
    expect(container.querySelector('figure.math-visual svg[role="img"]')).not.toBeNull();
    expect(container.querySelector('.math-visual-error')).not.toBeNull();
    expect(container.textContent).toContain('After.');
  });

  it('every visual in the static units parses', () => {
    const dir = join(import.meta.dirname, '../../content/units');
    const bad: string[] = [];
    let count = 0;
    for (const f of readdirSync(dir)) {
      const text = readFileSync(join(dir, f), 'utf8');
      // Walk every string, including check question stems.
      const walk = (v: unknown): void => {
        if (typeof v === 'string')
          for (const raw of visualBlocksIn(v)) {
            count++;
            const r = parseVisual(raw);
            if (!r.ok) bad.push(`${f}: ${r.error}`);
          }
        else if (v && typeof v === 'object') Object.values(v).forEach(walk);
      };
      walk(JSON.parse(text));
    }
    expect(bad).toEqual([]);
    expect(count).toBeGreaterThanOrEqual(7);
  });

  it('draws a triangle to scale with side and angle labels, and rejects angles not summing to 180', () => {
    const r = parseVisual(
      '{"type":"triangle","angles":[83.9,44.1,52],"sides":["10 m","7 m","c"],"angleLabels":["","","52°"]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { svg } = visualSvg(r.spec);
    expect(svg).toContain('10 m');
    expect(svg).toContain('52°');
    expect(svg).toContain('<polygon');
    expect(describeVisual(r.spec)).toMatch(/triangle/i);
    expect(parseVisual('{"type":"triangle","angles":[90,60,60]}').ok).toBe(false);
  });

  it('turns a triangle, marks a right angle and draws a dashed perpendicular height', () => {
    const r = parseVisual(
      '{"type":"triangle","angles":[35,115,30],"sides":["","","12 cm"],"height":2,"heightLabel":"h","rotate":25}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { svg } = visualSvg(r.spec);
    expect(svg).toContain('stroke-dasharray');
    expect(svg).toContain('>h<');
    expect(describeVisual(r.spec)).toContain('dashed perpendicular height from C (h)');
    const right = parseVisual('{"type":"triangle","angles":[90,50,40]}');
    expect(right.ok && visualSvg(right.spec).svg).toContain('<path');
    expect(parseVisual('{"type":"triangle","angles":[60,60,60],"rotate":400}').ok).toBe(false);
  });

  it('draws similar triangles at their true relative size, whatever the rotation', () => {
    const longest = (json: string) => {
      const r = parseVisual(json);
      if (!r.ok) throw new Error('bad spec');
      const pts = /points="([^"]+)"/
        .exec(visualSvg(r.spec).svg)![1]!
        .split(' ')
        .map((q) => q.split(',').map(Number));
      return Math.max(
        ...pts.map((q, i) =>
          Math.hypot(q[0]! - pts[(i + 1) % 3]![0]!, q[1]! - pts[(i + 1) % 3]![1]!),
        ),
      );
    };
    const small = longest('{"type":"triangle","angles":[34.77,58.81,86.42],"scale":0.4}');
    const big = longest('{"type":"triangle","angles":[34.77,58.81,86.42],"scale":1,"rotate":35}');
    expect(small / big).toBeCloseTo(0.4, 2);
    expect(parseVisual('{"type":"triangle","angles":[60,60,60],"scale":0.1}').ok).toBe(false);
  });

  it('draws solids with hidden edges dashed and checks their sizes', () => {
    const r = parseVisual(
      '{"type":"solid","shape":"rectangular_prism","size":[8,3,5],"labels":["8 cm","3 cm","5 cm"]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { svg } = visualSvg(r.spec);
    expect(svg).toContain('stroke-dasharray');
    expect(svg).toContain('>8 cm<');
    expect(describeVisual(r.spec)).toBe(
      'Rectangular prism, length 8 cm, depth 3 cm, height 5 cm, hidden edges dashed.',
    );
    const cyl = parseVisual(
      '{"type":"solid","shape":"cylinder","size":[3,7],"labels":["3 cm","7 cm"]}',
    );
    expect(cyl.ok).toBe(true);
    if (cyl.ok) expect(visualSvg(cyl.spec).svg).toContain('<ellipse');
    expect(parseVisual('{"type":"solid","shape":"cylinder","size":[3,7,2]}').ok).toBe(false);
    expect(parseVisual('{"type":"solid","shape":"rectangular_prism","size":[1,9,9]}').ok).toBe(
      false,
    );
  });

  it('draws a ratio table with the moves above and below', () => {
    const r = parseVisual(
      '{"type":"ratio_table","rows":[{"label":"kg","values":["3","1","5"]},{"label":"Cost ($)","values":["7.50","2.50","12.50"]}],"arrows":[{"from":0,"to":1,"label":"÷3"},{"from":1,"to":2,"label":"×5"}]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { svg } = visualSvg(r.spec);
    expect(svg.match(/>÷3</g)).toHaveLength(2);
    expect(describeVisual(r.spec)).toBe(
      'Ratio table: kg 3, 1, 5; Cost ($) 7.50, 2.50, 12.50, ÷3 from column 1 to column 2 in both rows, ×5 from column 2 to column 3 in both rows.',
    );
    expect(
      parseVisual(
        '{"type":"ratio_table","rows":[{"label":"a","values":["1","2"]},{"label":"b","values":["3"]}]}',
      ).ok,
    ).toBe(false);
  });

  it('draws fraction labels stacked, with a horizontal bar', () => {
    const r = parseVisual(
      '{"type":"bar_model","bars":[{"label":"3/4","parts":[{"size":3,"label":"1/4","shaded":true},{"size":3,"label":"1/4"}]}]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { svg } = visualSvg(r.spec);
    expect(svg).not.toContain('>1/4<');
    expect(svg).not.toContain('>3/4<');
    expect(svg).toMatch(/<line[^>]*>/);
  });

  it('area model shows reviewer-set cell labels, unshaded', () => {
    const r = parseVisual(
      '{"type":"area_model","rows":["x","5"],"cols":["x","2"],"cells":[["x²","2x"],["5x","10"]]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { svg } = visualSvg(r.spec);
    for (const c of ['x²', '2x', '5x', '10']) expect(svg).toContain(`>${c}<`);
  });

  it('\\hl highlights terms in maths', () => {
    const { container } = render(<MathText>{'$\\hl{4x} + 3y \\hl{- x}$'}</MathText>);
    expect(container.querySelectorAll('.maths-hl').length).toBe(2);
  });
});
