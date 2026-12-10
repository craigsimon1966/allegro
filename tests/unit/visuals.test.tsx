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

  it('draws cones, pyramids and spheres, and checks each takes the right sizes', () => {
    for (const json of [
      '{"type":"solid","shape":"cone","size":[3,7],"labels":["3 cm","7 cm"]}',
      '{"type":"solid","shape":"square_pyramid","size":[6,8],"labels":["6 m","8 m"]}',
      '{"type":"solid","shape":"sphere","size":[5],"labels":["5 cm"]}',
    ]) {
      const r = parseVisual(json);
      expect(r.ok, json).toBe(true);
      if (r.ok) expect(visualSvg(r.spec).svg).toContain('stroke-dasharray');
    }
    const cone = parseVisual(
      '{"type":"solid","shape":"cone","size":[3,7],"labels":["3 cm","7 cm"]}',
    );
    if (cone.ok)
      expect(describeVisual(cone.spec)).toBe(
        'Cone, radius 3 cm, height 7 cm, hidden edges dashed.',
      );
    expect(parseVisual('{"type":"solid","shape":"sphere","size":[5,2]}').ok).toBe(false);
    expect(parseVisual('{"type":"solid","shape":"cone","size":[3]}').ok).toBe(false);
  });

  it('draws curves from their rule and describes them', () => {
    const r = parseVisual(
      '{"type":"graph","xMin":-4,"xMax":4,"yMin":-5,"yMax":10,"curves":[{"kind":"quadratic","a":1,"b":-2,"c":-3}]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(visualSvg(r.spec).svg).toContain('<path d="M');
    expect(describeVisual(r.spec)).toContain('the parabola y = x² − 2x − 3');
    const h = parseVisual(
      '{"type":"graph","xMin":-5,"xMax":5,"yMin":-6,"yMax":6,"curves":[{"kind":"reciprocal","a":4}]}',
    );
    expect(h.ok).toBe(true);
    // The hyperbola is drawn in two pieces, either side of the asymptote.
    if (h.ok) expect(visualSvg(h.spec).svg.match(/M\d/g)?.length).toBe(2);
    expect(parseVisual('{"type":"graph","curves":[{"kind":"exponential","a":1,"b":-2}]}').ok).toBe(
      false,
    );
  });

  it('draws straight segments for a travel graph', () => {
    const r = parseVisual(
      '{"type":"graph","xMin":0,"xMax":5,"yMin":0,"yMax":30,"segments":[{"x1":0,"y1":0,"x2":2,"y2":30},{"x1":2,"y1":30,"x2":3,"y2":30}]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(describeVisual(r.spec)).toContain(
      'a segment from (0, 0) to (2, 30), a segment from (2, 30) to (3, 30)',
    );
  });

  it('draws a circle with chords, a tangent and marked angles at named points', () => {
    const r = parseVisual(
      '{"type":"circle","points":[{"at":30,"label":"A"},{"at":150,"label":"B"},{"at":270,"label":"C"}],"centre":"O","segments":[["A","C"],["B","C"],["O","A"],["O","B"]],"angles":[{"at":"O","from":"A","to":"B","text":"2x"},{"at":"C","from":"A","to":"B","text":"x"}]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(visualSvg(r.spec).svg).toContain('>2x<');
    expect(describeVisual(r.spec)).toContain('angle AOB marked 2x; angle ACB marked x');
    expect(
      parseVisual('{"type":"circle","points":[{"at":0,"label":"A"}],"segments":[["A","Z"]]}').ok,
    ).toBe(false);
  });

  it('draws a two-set Venn diagram with counts and shading', () => {
    const r = parseVisual(
      '{"type":"venn","sets":["Sport","Music"],"regions":{"a":"22","ab":"14","b":"9","none":"15"},"shade":["ab"]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(visualSvg(r.spec).svg).toContain('>14<');
    expect(describeVisual(r.spec)).toBe(
      'Venn diagram of Sport and Music: Sport only 22, both 14, Music only 9, neither 15; shaded: both.',
    );
  });

  it('draws a network with weighted edges', () => {
    const r = parseVisual(
      '{"type":"network","vertices":[{"label":"A","x":0,"y":2},{"label":"B","x":3,"y":4},{"label":"C","x":3,"y":0}],"edges":[{"from":"A","to":"B","label":"2"},{"from":"A","to":"C","label":"5"},{"from":"B","to":"C"}]}',
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(describeVisual(r.spec)).toBe('Network with vertices A, B, C; edges AB (2), AC (5), BC.');
    expect(
      parseVisual(
        '{"type":"network","vertices":[{"label":"A","x":0,"y":0},{"label":"B","x":1,"y":1}],"edges":[{"from":"A","to":"A"}]}',
      ).ok,
    ).toBe(false);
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
