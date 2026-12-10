import { z } from 'zod';

// Maths diagrams drawn from a small spec, never freehand, so they are always mathematically
// right: bar models, number lines, arrays, area models, ten frames and coordinate graphs.
//
// In Markdown a diagram is a fenced block with the language "visual" holding JSON, e.g.
//
//   ```visual
//   { "type": "number_line", "min": -3, "max": 5, "jumps": [{ "from": -2, "to": 3, "label": "+5" }] }
//   ```
//
// `visualSvg` returns an SVG string. Colours come in as a palette so the screen can use the
// tokens (var(--ink) and so on) and the Word download can use the computed values.
// Pure, so the browser, the review export and the tests all share it.

const label = z.string().max(40);
const num = z.number().finite();

const BarModel = z.object({
  type: z.literal('bar_model'),
  bars: z
    .array(
      z.object({
        label: label.optional(),
        parts: z
          .array(
            z.object({
              /** Relative width; parts in every bar share one scale. */
              size: num.positive().max(1000).default(1),
              label: label.optional(),
              shaded: z.boolean().optional(),
            }),
          )
          .min(1)
          .max(12),
      }),
    )
    .min(1)
    .max(4),
  /** A brace under the whole diagram, e.g. "35 students". */
  total: label.optional(),
});

const NumberLine = z
  .object({
    type: z.literal('number_line'),
    min: num,
    max: num,
    step: num.positive().default(1),
    points: z
      .array(z.object({ value: num, label: label.optional() }))
      .max(8)
      .default([]),
    jumps: z
      .array(z.object({ from: num, to: num, label: label.optional() }))
      .max(8)
      .default([]),
  })
  .refine((v) => v.max > v.min && (v.max - v.min) / v.step <= 24, 'Up to 24 steps');

const ArrayModel = z.object({
  type: z.literal('array'),
  rows: z.number().int().min(1).max(12),
  cols: z.number().int().min(1).max(12),
  caption: label.optional(),
});

const AreaModel = z.object({
  type: z.literal('area_model'),
  /** Parts of the side lengths, e.g. [20, 3] by [10, 4] for 23 × 14. */
  rows: z
    .array(z.union([num, label]))
    .min(1)
    .max(4),
  cols: z
    .array(z.union([num, label]))
    .min(1)
    .max(4),
  showProducts: z.boolean().default(true),
  /** Text for each cell, row by row, e.g. [["x²", "2x"], ["5x", "10"]]. Algebra needs this. */
  cells: z.array(z.array(label).max(4)).max(4).optional(),
});

/**
 * A triangle drawn to scale from its three angles (degrees, summing to 180), so it is always
 * a true shape. Labels are optional: vertices A, B, C; the side opposite each vertex; and the
 * angle at each vertex. Use "" to leave one out.
 */
const Triangle = z
  .object({
    type: z.literal('triangle'),
    angles: z.tuple([num.positive(), num.positive(), num.positive()]),
    vertices: z.tuple([label, label, label]).optional(),
    sides: z.tuple([label, label, label]).optional(),
    angleLabels: z.tuple([label, label, label]).optional(),
    /** Turn the whole triangle (degrees, anticlockwise), so the base is not always flat. */
    rotate: num.min(-180).max(180).default(0),
    /** A dashed perpendicular height from this vertex (0, 1 or 2) to the opposite side. */
    height: z.number().int().min(0).max(2).optional(),
    heightLabel: label.optional(),
    /**
     * True relative size, 0.2 to 1. When set, the longest side is drawn at this fraction of a
     * fixed length whatever the rotation, so two similar triangles show their real size
     * difference (e.g. 0.4 next to 1 for a scale factor of 2.5). Left out, the triangle fills
     * the space.
     */
    scale: num.min(0.2).max(1).optional(),
  })
  .refine(
    (v) => Math.abs(v.angles[0] + v.angles[1] + v.angles[2] - 180) < 0.01,
    'Angles must add to 180',
  );

const TenFrame = z.object({
  type: z.literal('ten_frame'),
  /** Counters shown, filled left to right, top row first. Up to 20 uses two frames. */
  filled: z.number().int().min(0).max(20),
});

const Balance = z.object({
  type: z.literal('balance'),
  /** What sits in each pan, e.g. ["7", "5"] and ["□", "8"]. */
  left: z.array(label).min(1).max(5),
  right: z.array(label).min(1).max(5),
});

const Graph = z
  .object({
    type: z.literal('graph'),
    xMin: num.default(-5),
    xMax: num.default(5),
    yMin: num.default(-5),
    yMax: num.default(10),
    lines: z
      .array(z.object({ m: num, c: num, label: label.optional() }))
      .max(3)
      .default([]),
    points: z
      .array(z.object({ x: num, y: num, label: label.optional() }))
      .max(10)
      .default([]),
    /**
     * Curves, drawn from their rule: quadratic y = ax² + bx + c, cubic y = ax³ + bx² + cx + d,
     * exponential y = a × bˣ + c (b > 0) and reciprocal (hyperbola) y = a / (x − b) + c.
     */
    curves: z
      .array(
        z.object({
          kind: z.enum(['quadratic', 'cubic', 'exponential', 'reciprocal']),
          a: num,
          b: num.default(0),
          c: num.default(0),
          d: num.default(0),
          label: label.optional(),
        }),
      )
      .max(3)
      .default([]),
    /** Straight pieces between two points, for travel graphs and other piecewise graphs. */
    segments: z
      .array(z.object({ x1: num, y1: num, x2: num, y2: num }))
      .max(8)
      .default([]),
    xLabel: label.optional(),
    yLabel: label.optional(),
  })
  .refine(
    (g) => g.xMax > g.xMin && g.yMax > g.yMin && g.xMax - g.xMin <= 30 && g.yMax - g.yMin <= 40,
    'Axes must be small enough to read',
  )
  .refine(
    (g) => g.curves.every((c) => c.kind !== 'exponential' || c.b > 0),
    'An exponential curve needs a base b greater than 0',
  );

/**
 * A ratio table with the moves between columns shown as labelled arrows (÷3, ×5). Each arrow is
 * drawn above and below the table, because the same move happens to both rows.
 */
const RatioTable = z
  .object({
    type: z.literal('ratio_table'),
    rows: z.array(z.object({ label: label, values: z.array(label).min(2).max(6) })).length(2),
    arrows: z
      .array(z.object({ from: z.number().int().min(0), to: z.number().int().min(0), label: label }))
      .max(5)
      .default([]),
  })
  .refine(
    (v) => v.rows[0]!.values.length === v.rows[1]!.values.length,
    'Both rows need the same number of values',
  )
  .refine(
    (v) =>
      v.arrows.every((a) => a.from !== a.to && Math.max(a.from, a.to) < v.rows[0]!.values.length),
    'Arrows join two different columns',
  );

/**
 * A solid drawn in oblique projection, with hidden edges dashed. `size` sets the proportions:
 * a rectangular prism is [length, depth, height], a triangular prism (a right-angled triangle
 * at the front) is [base, length, height], and a cylinder is [radius, height]. `labels` follow
 * the same order; use "" to leave one out.
 */
/** What each size of a solid means, in order. */
export const SOLID_SIZES = {
  rectangular_prism: ['length', 'depth', 'height'],
  triangular_prism: ['base', 'length', 'height'],
  cylinder: ['radius', 'height'],
  cone: ['radius', 'height', 'slant height'],
  square_pyramid: ['base', 'height'],
  sphere: ['radius'],
} as const;

const Solid = z
  .object({
    type: z.literal('solid'),
    shape: z.enum([
      'rectangular_prism',
      'triangular_prism',
      'cylinder',
      'cone',
      'square_pyramid',
      'sphere',
    ]),
    size: z.array(num.positive().max(1000)).min(1).max(3),
    labels: z.array(label).max(3).optional(),
  })
  .refine(
    (v) => v.size.length === Math.min(SOLID_SIZES[v.shape].length, v.shape === 'cone' ? 2 : 3),
    'Give the sizes the shape needs: a prism takes three, a cylinder, cone or pyramid two, a sphere one',
  )
  .refine(
    (v) => Math.max(...v.size) / Math.min(...v.size) <= 8,
    'Sizes must be within 8 times of each other to draw',
  );

const Circle = z
  .object({
    type: z.literal('circle'),
    /** Points on the circle: where (degrees anticlockwise from the right) and a short label. */
    points: z
      .array(z.object({ at: num, label }))
      .max(6)
      .default([]),
    /** The centre's label, e.g. "O". Leave it out to hide the centre. */
    centre: label.optional(),
    /** Straight lines between named points (or the centre): chords, radii and diameters. */
    segments: z
      .array(z.tuple([label, label]))
      .max(8)
      .default([]),
    /** A tangent line touching the circle at this named point. */
    tangentAt: label.optional(),
    /** Marked angles: the angle at one named point between the lines to two others. */
    angles: z
      .array(z.object({ at: label, from: label, to: label, text: label }))
      .max(3)
      .default([]),
  })
  .refine((v) => {
    const names = new Set([...v.points.map((q) => q.label), ...(v.centre ? [v.centre] : [])]);
    return (
      v.segments.every(([a, b]) => names.has(a) && names.has(b)) &&
      v.angles.every((a) => names.has(a.at) && names.has(a.from) && names.has(a.to)) &&
      (!v.tangentAt || v.points.some((q) => q.label === v.tangentAt))
    );
  }, 'Every line and angle must join named points');

const VENN_REGIONS = ['a', 'b', 'ab', 'none'] as const;
const Venn = z.object({
  type: z.literal('venn'),
  /** The two sets' names, e.g. ["Sport", "Music"]. */
  sets: z.tuple([label, label]),
  /** What to write in each region: a = first set only, b = second only, ab = both, none = neither. */
  regions: z
    .object({
      a: label.optional(),
      b: label.optional(),
      ab: label.optional(),
      none: label.optional(),
    })
    .default({}),
  shade: z.array(z.enum(VENN_REGIONS)).max(4).default([]),
});

const Network = z
  .object({
    type: z.literal('network'),
    /** Vertices with a label and a position on a 0 to 10 grid (x across, y up). */
    vertices: z
      .array(z.object({ label, x: num.min(0).max(10), y: num.min(0).max(10) }))
      .min(2)
      .max(9),
    edges: z
      .array(z.object({ from: label, to: label, label: label.optional() }))
      .min(1)
      .max(16),
  })
  .refine((v) => {
    const names = new Set(v.vertices.map((q) => q.label));
    return v.edges.every((e) => names.has(e.from) && names.has(e.to) && e.from !== e.to);
  }, 'Every edge must join two different named vertices');

export const VisualSpecSchema = z.union([
  BarModel,
  NumberLine,
  ArrayModel,
  AreaModel,
  TenFrame,
  Balance,
  Graph,
  Triangle,
  RatioTable,
  Solid,
  Circle,
  Venn,
  Network,
]);
export type VisualSpec = z.infer<typeof VisualSpecSchema>;

export interface Palette {
  ink: string;
  muted: string;
  grid: string;
  fill: string;
  accent: string;
  line: string;
  paper: string;
  font: string;
}

/** Screen palette: design tokens straight from tokens.css. */
export const SCREEN_PALETTE: Palette = {
  ink: 'var(--ink)',
  muted: 'var(--muted)',
  grid: 'var(--grid)',
  fill: 'var(--plum-100)',
  accent: 'var(--plum-500)',
  line: 'var(--green-700)',
  paper: 'transparent',
  font: 'var(--font-body)',
};

export type ParsedVisual = { ok: true; spec: VisualSpec } | { ok: false; error: string };

export function parseVisual(raw: string): ParsedVisual {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'not JSON' };
  }
  const r = VisualSpecSchema.safeParse(json);
  return r.success ? { ok: true, spec: r.data } : { ok: false, error: r.error.issues[0]!.message };
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Minus signs read better than hyphens in maths. */
const fmt = (v: number | string) =>
  typeof v === 'number' ? String(Math.round(v * 1000) / 1000).replace('-', '−') : v;

const line = (p: string, x1: number, y1: number, x2: number, y2: number, w = 1.5, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p}" stroke-width="${w}"${extra}/>`;

type TextOpts = {
  size?: number;
  anchor?: 'start' | 'middle' | 'end';
  fill?: string;
  bold?: boolean;
};

const plainText = (p: Palette, x: number, y: number, s: number | string, o: TextOpts = {}) =>
  `<text x="${x}" y="${y}" font-family="${p.font}" font-size="${o.size ?? 15}" text-anchor="${o.anchor ?? 'middle'}" fill="${o.fill ?? p.ink}"${o.bold ? ' font-weight="700"' : ''}>${esc(fmt(s))}</text>`;

/** "3/4" on its own is drawn as a stacked fraction with a horizontal bar, as in maths books. */
export const FRACTION_LABEL = /^([−-]?\d+)\/(\d+)$/;

const text = (p: Palette, x: number, y: number, s: number | string, o: TextOpts = {}) => {
  const m = typeof s === 'string' ? FRACTION_LABEL.exec(s.trim()) : null;
  if (!m) return plainText(p, x, y, s, o);
  const size = (o.size ?? 15) - 2;
  const w = Math.max(m[1]!.length, m[2]!.length) * size * 0.62 + 4;
  // Centre of the fraction, whatever the anchor.
  const cx = o.anchor === 'end' ? x - w / 2 : o.anchor === 'start' ? x + w / 2 : x;
  const mid = y - 5;
  const opts = { ...o, size, anchor: 'middle' as const };
  return (
    plainText(p, cx, mid - 3, m[1]!, opts) +
    line(o.fill ?? p.ink, cx - w / 2, mid, cx + w / 2, mid, 1.2) +
    plainText(p, cx, mid + size + 1, m[2]!, opts)
  );
};

interface Drawn {
  width: number;
  height: number;
  body: string;
}

function barModel(v: z.infer<typeof BarModel>, p: Palette): Drawn {
  const labelW = v.bars.some((b) => b.label) ? 90 : 0;
  const maxTotal = Math.max(...v.bars.map((b) => b.parts.reduce((s, x) => s + x.size, 0)));
  const barW = 420;
  const h = 40;
  const gap = 16;
  const parts: string[] = [];
  v.bars.forEach((b, bi) => {
    const y = 10 + bi * (h + gap);
    if (b.label) parts.push(text(p, labelW - 10, y + h / 2 + 5, b.label, { anchor: 'end' }));
    let x = labelW;
    for (const part of b.parts) {
      const w = (part.size / maxTotal) * barW;
      parts.push(
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${part.shaded ? p.fill : p.paper}" stroke="${p.ink}" stroke-width="1.5"/>`,
      );
      if (part.label) parts.push(text(p, x + w / 2, y + h / 2 + 5, part.label));
      x += w;
    }
  });
  let height = 10 + v.bars.length * (h + gap);
  if (v.total) {
    const y = height - 4;
    const x2 = labelW + barW;
    parts.push(
      `<path d="M${labelW} ${y} q0 10 10 10 H${(labelW + x2) / 2 - 8} q8 0 8 8 q0 -8 8 -8 H${x2 - 10} q10 0 10 -10" fill="none" stroke="${p.ink}" stroke-width="1.5"/>`,
      text(p, (labelW + x2) / 2, y + 36, v.total),
    );
    height += 44;
  }
  return { width: labelW + barW + 10, height, body: parts.join('') };
}

function numberLine(v: z.infer<typeof NumberLine>, p: Palette): Drawn {
  const width = 520;
  const pad = 30;
  const y = v.jumps.length ? 80 : 40;
  const sx = (n: number) => pad + ((n - v.min) / (v.max - v.min)) * (width - 2 * pad);
  const out = [
    line(p.ink, pad - 16, y, width - pad + 16, y, 1.5),
    `<path d="M${pad - 16} ${y} l8 -5 v10 z M${width - pad + 16} ${y} l-8 -5 v10 z" fill="${p.ink}"/>`,
  ];
  const steps = Math.round((v.max - v.min) / v.step);
  for (let i = 0; i <= steps; i++) {
    const n = v.min + i * v.step;
    out.push(line(p.ink, sx(n), y - 6, sx(n), y + 6), text(p, sx(n), y + 24, n, { size: 14 }));
  }
  v.jumps.forEach((j, i) => {
    const x1 = sx(j.from);
    const x2 = sx(j.to);
    const top = y - 30 - (i % 2) * 14;
    out.push(
      `<path d="M${x1} ${y - 8} Q${(x1 + x2) / 2} ${top - 20} ${x2} ${y - 8}" fill="none" stroke="${p.accent}" stroke-width="2"/>`,
      `<path d="M${x2} ${y - 8} l${x2 > x1 ? -9 : 9} -5 l${x2 > x1 ? 2 : -2} 9 z" fill="${p.accent}"/>`,
    );
    if (j.label)
      out.push(text(p, (x1 + x2) / 2, top - 14, j.label, { fill: p.accent, bold: true }));
  });
  for (const pt of v.points) {
    out.push(`<circle cx="${sx(pt.value)}" cy="${y}" r="6" fill="${p.line}"/>`);
    if (pt.label) out.push(text(p, sx(pt.value), y + 44, pt.label, { bold: true, fill: p.line }));
  }
  return { width, height: y + (v.points.some((x) => x.label) ? 54 : 36), body: out.join('') };
}

function arrayModel(v: z.infer<typeof ArrayModel>, p: Palette): Drawn {
  const gap = 28;
  const out: string[] = [];
  for (let r = 0; r < v.rows; r++)
    for (let c = 0; c < v.cols; c++)
      out.push(`<circle cx="${20 + c * gap}" cy="${20 + r * gap}" r="9" fill="${p.accent}"/>`);
  const width = Math.max(40 + (v.cols - 1) * gap, v.caption ? 200 : 0);
  let height = 40 + (v.rows - 1) * gap;
  if (v.caption) {
    out.push(text(p, width / 2, height + 14, v.caption));
    height += 26;
  }
  return { width, height, body: out.join('') };
}

function areaModel(v: z.infer<typeof AreaModel>, p: Palette): Drawn {
  const numeric = (xs: (number | string)[]) => xs.every((x) => typeof x === 'number' && x > 0);
  const sizes = (xs: (number | string)[], total: number) => {
    if (!numeric(xs)) return xs.map(() => total / xs.length);
    const s = (xs as number[]).reduce((a, b) => a + b, 0);
    // Keep thin parts readable: at least 60px each.
    const raw = (xs as number[]).map((x) => (x / s) * total);
    const fixed = raw.map((r) => Math.max(r, 60));
    const k = total / fixed.reduce((a, b) => a + b, 0);
    return fixed.map((f) => f * k);
  };
  // Room for the longest row label (e.g. "100 cm"), so it isn't cut off at the edge.
  const left = Math.max(50, 20 + Math.max(...v.rows.map((r) => String(r).length)) * 8);
  const top = 34;
  const W = 380;
  const H = Math.min(260, Math.max(120, v.rows.length * 70));
  const cw = sizes(v.cols, W);
  const rh = sizes(v.rows, H);
  const out: string[] = [];
  let y = top;
  v.rows.forEach((r, ri) => {
    let x = left;
    v.cols.forEach((c, ci) => {
      out.push(
        `<rect x="${x}" y="${y}" width="${cw[ci]}" height="${rh[ri]}" fill="${p.paper}" stroke="${p.ink}" stroke-width="1.5"/>`,
      );
      const cell = v.cells?.[ri]?.[ci];
      if (cell) out.push(text(p, x + cw[ci]! / 2, y + rh[ri]! / 2 + 5, cell, { bold: true }));
      else if (v.showProducts && typeof r === 'number' && typeof c === 'number')
        out.push(text(p, x + cw[ci]! / 2, y + rh[ri]! / 2 + 5, r * c, { bold: true }));
      if (ri === 0) out.push(text(p, x + cw[ci]! / 2, top - 10, c));
      x += cw[ci]!;
    });
    out.push(text(p, left - 10, y + rh[ri]! / 2 + 5, r, { anchor: 'end' }));
    y += rh[ri]!;
  });
  return { width: left + W + 10, height: top + H + 10, body: out.join('') };
}

function tenFrame(v: z.infer<typeof TenFrame>, p: Palette): Drawn {
  const frames = v.filled > 10 ? 2 : 1;
  const cell = 40;
  const out: string[] = [];
  for (let f = 0; f < frames; f++) {
    const ox = 10 + f * (5 * cell + 24);
    for (let i = 0; i < 10; i++) {
      const x = ox + (i % 5) * cell;
      const y = 10 + Math.floor(i / 5) * cell;
      out.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${p.paper}" stroke="${p.ink}" stroke-width="1.5"/>`,
      );
      if (f * 10 + i < v.filled)
        out.push(`<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="13" fill="${p.accent}"/>`);
    }
  }
  return {
    width: 20 + frames * 5 * cell + (frames - 1) * 24,
    height: 20 + 2 * cell,
    body: out.join(''),
  };
}

function balance(v: z.infer<typeof Balance>, p: Palette): Drawn {
  const width = 460;
  const beamY = 40;
  const panY = beamY + 80;
  const out = [
    `<path d="M${width / 2} ${beamY} L${width / 2 - 26} ${panY + 50} H${width / 2 + 26} Z" fill="${p.fill}" stroke="${p.ink}" stroke-width="1.5"/>`,
    line(p.ink, 40, beamY, width - 40, beamY, 3),
  ];
  const pan = (items: string[], cx: number) => {
    const w = 42;
    const total = items.length * w + (items.length - 1) * 6;
    out.push(
      line(p.ink, cx, beamY, cx - 70, panY, 1.2),
      line(p.ink, cx, beamY, cx + 70, panY, 1.2),
      `<path d="M${cx - 84} ${panY} H${cx + 84} l-14 14 H${cx - 70} Z" fill="${p.paper}" stroke="${p.ink}" stroke-width="1.5"/>`,
    );
    items.forEach((it, i) => {
      const x = cx - total / 2 + i * (w + 6);
      out.push(
        `<rect x="${x}" y="${panY - 36}" width="${w}" height="36" fill="${p.fill}" stroke="${p.accent}" stroke-width="1.5"/>`,
        text(p, x + w / 2, panY - 12, it, { bold: true, size: 17 }),
      );
    });
  };
  pan(v.left, 120);
  pan(v.right, width - 120);
  return { width, height: panY + 56, body: out.join('') };
}

/** A short, stable id so two graphs on one page don't share a clip path. */
function idFor(v: unknown): string {
  let h = 0;
  for (const ch of JSON.stringify(v)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return `plot${(h >>> 0).toString(36)}`;
}

type Curve = z.infer<typeof Graph>['curves'][number];

function curveFn(c: Curve): (x: number) => number {
  if (c.kind === 'quadratic') return (x) => c.a * x * x + c.b * x + c.c;
  if (c.kind === 'cubic') return (x) => c.a * x ** 3 + c.b * x * x + c.c * x + c.d;
  if (c.kind === 'exponential') return (x) => c.a * c.b ** x + c.c;
  return (x) => (x === c.b ? NaN : c.a / (x - c.b) + c.c);
}

/** "3x² − 2x + 1" from coefficients, highest power first, leaving out zero terms. */
function polyText(coefs: number[]): string {
  const deg = coefs.length - 1;
  const parts: string[] = [];
  coefs.forEach((k, i) => {
    const pow = deg - i;
    if (k === 0) return;
    const v = pow === 0 ? fmt(Math.abs(k)) : Math.abs(k) === 1 ? '' : fmt(Math.abs(k));
    const term = `${v}${pow === 0 ? '' : pow === 1 ? 'x' : pow === 2 ? 'x²' : 'x³'}`;
    parts.push(parts.length === 0 ? (k < 0 ? `−${term}` : term) : `${k < 0 ? '−' : '+'} ${term}`);
  });
  return parts.join(' ') || '0';
}

function curveText(c: Curve): string {
  if (c.kind === 'quadratic') return `the parabola y = ${polyText([c.a, c.b, c.c])}`;
  if (c.kind === 'cubic') return `the cubic y = ${polyText([c.a, c.b, c.c, c.d])}`;
  const tail = c.c === 0 ? '' : ` ${c.c < 0 ? '−' : '+'} ${fmt(Math.abs(c.c))}`;
  if (c.kind === 'exponential')
    return `the exponential curve y = ${c.a === 1 ? '' : `${fmt(c.a)} × `}${fmt(c.b)}ˣ${tail}`;
  const den = c.b === 0 ? 'x' : `(x ${c.b < 0 ? '+' : '−'} ${fmt(Math.abs(c.b))})`;
  return `the hyperbola y = ${fmt(c.a)} / ${den}${tail}`;
}

function graph(v: z.infer<typeof Graph>, p: Palette): Drawn {
  const cid = idFor(v);
  // Each axis gets its own scale so a steep line still fits a readable, landscape-ish box.
  const xu = Math.max(18, Math.min(48, Math.floor(420 / (v.xMax - v.xMin))));
  // Never much taller than wide, so graphs stay compact on screen and in print.
  const maxPlotH = Math.min(320, Math.max(220, (v.xMax - v.xMin) * xu * 1.1));
  const yu = Math.max(8, Math.min(xu, Math.floor(maxPlotH / (v.yMax - v.yMin))));
  const pad = 34;
  const width = pad * 2 + (v.xMax - v.xMin) * xu;
  const height = pad * 2 + (v.yMax - v.yMin) * yu;
  const sx = (x: number) => pad + (x - v.xMin) * xu;
  const sy = (y: number) => pad + (v.yMax - y) * yu;
  const out: string[] = [];
  // Label every grid line when there's room, otherwise every second or fifth.
  const stepFor = (u: number) => (u >= 22 ? 1 : u >= 11 ? 2 : u >= 5 ? 5 : 10);
  const xEvery = stepFor(xu);
  const yEvery = stepFor(yu);
  for (let x = Math.ceil(v.xMin); x <= v.xMax; x++) {
    out.push(line(p.grid, sx(x), sy(v.yMax), sx(x), sy(v.yMin), 1));
    if (x !== 0 && x % xEvery === 0)
      out.push(text(p, sx(x), sy(Math.max(v.yMin, Math.min(0, v.yMax))) + 18, x, { size: 12 }));
  }
  for (let y = Math.ceil(v.yMin); y <= v.yMax; y++) {
    out.push(line(p.grid, sx(v.xMin), sy(y), sx(v.xMax), sy(y), 1));
    if (y !== 0 && y % yEvery === 0)
      out.push(
        text(p, sx(Math.max(v.xMin, Math.min(0, v.xMax))) - 8, sy(y) + 4, y, {
          size: 12,
          anchor: 'end',
        }),
      );
  }
  const ax = sx(Math.max(v.xMin, Math.min(0, v.xMax)));
  const ay = sy(Math.max(v.yMin, Math.min(0, v.yMax)));
  out.push(
    line(p.ink, sx(v.xMin), ay, sx(v.xMax), ay, 1.5),
    line(p.ink, ax, sy(v.yMin), ax, sy(v.yMax), 1.5),
  );
  out.push(
    text(p, sx(v.xMax) + 14, ay + 5, v.xLabel ?? 'x', { bold: true }),
    text(p, ax, sy(v.yMax) - 12, v.yLabel ?? 'y', { bold: true }),
  );
  if (v.xMin <= 0 && v.xMax >= 0 && v.yMin <= 0 && v.yMax >= 0)
    out.push(text(p, ax - 8, ay + 18, 0, { size: 12, anchor: 'end' }));
  out.push(
    `<clipPath id="${cid}"><rect x="${sx(v.xMin)}" y="${sy(v.yMax)}" width="${sx(v.xMax) - sx(v.xMin)}" height="${sy(v.yMin) - sy(v.yMax)}"/></clipPath>`,
  );
  for (const l of v.lines) {
    out.push(
      line(
        p.line,
        sx(v.xMin),
        sy(l.m * v.xMin + l.c),
        sx(v.xMax),
        sy(l.m * v.xMax + l.c),
        2.5,
        ` clip-path="url(#${cid})"`,
      ),
    );
    if (l.label) {
      // Put the label where the line is inside the grid, near the right-hand end.
      let lx = v.xMax - 0.5;
      while (lx > v.xMin && (l.m * lx + l.c > v.yMax - 0.5 || l.m * lx + l.c < v.yMin + 0.5))
        lx -= 0.5;
      out.push(
        text(p, sx(lx) - 6, sy(l.m * lx + l.c) - 10, l.label, {
          anchor: 'end',
          fill: p.line,
          bold: true,
        }),
      );
    }
  }
  for (const sg of v.segments)
    out.push(
      line(p.line, sx(sg.x1), sy(sg.y1), sx(sg.x2), sy(sg.y2), 2.5, ` clip-path="url(#${cid})"`),
    );
  for (const cv of v.curves) {
    const f = curveFn(cv);
    const n = 240;
    const span = v.yMax - v.yMin;
    let d = '';
    let prev: number | null = null;
    let labelAt: { x: number; y: number } | null = null;
    for (let i = 0; i <= n; i++) {
      const x = v.xMin + ((v.xMax - v.xMin) * i) / n;
      const y = f(x);
      // Break the path at an asymptote or where the curve leaves the grid by a long way.
      const gap =
        !Number.isFinite(y) ||
        y > v.yMax + span ||
        y < v.yMin - span ||
        (cv.kind === 'reciprocal' &&
          prev !== null &&
          Math.sign(x - cv.b) !== Math.sign(prev - cv.b));
      if (gap) {
        prev = null;
        continue;
      }
      d += `${prev === null ? 'M' : 'L'}${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`;
      prev = x;
      if (y <= v.yMax - 0.5 && y >= v.yMin + 0.5 && x <= v.xMax - 0.5) labelAt = { x, y };
    }
    out.push(
      `<path d="${d}" fill="none" stroke="${p.line}" stroke-width="2.5" clip-path="url(#${cid})"/>`,
    );
    if (cv.label && labelAt)
      out.push(
        text(p, sx(labelAt.x) - 6, sy(labelAt.y) - 10, cv.label, {
          anchor: 'end',
          fill: p.line,
          bold: true,
        }),
      );
  }
  for (const pt of v.points) {
    out.push(`<circle cx="${sx(pt.x)}" cy="${sy(pt.y)}" r="5" fill="${p.accent}"/>`);
    if (pt.label)
      out.push(text(p, sx(pt.x) + 8, sy(pt.y) - 8, pt.label, { anchor: 'start', size: 13 }));
  }
  return { width: width + 14, height, body: out.join('') };
}

function triangle(v: z.infer<typeof Triangle>, p: Palette): Drawn {
  type Pt = { x: number; y: number };
  const rad = (d: number) => (d * Math.PI) / 180;
  const [A, B, C] = v.angles;
  // Sides by the sine rule (any scale), A at the origin and B along the base, then turned.
  const c = Math.sin(rad(C));
  const b = Math.sin(rad(B));
  const flat: Pt[] = [
    { x: 0, y: 0 },
    { x: c, y: 0 },
    { x: b * Math.cos(rad(A)), y: b * Math.sin(rad(A)) },
  ];
  const t = rad(v.rotate);
  const turn = (q: Pt): Pt => ({
    x: q.x * Math.cos(t) - q.y * Math.sin(t),
    y: q.x * Math.sin(t) + q.y * Math.cos(t),
  });
  const raw = flat.map(turn);
  // Foot of the height on the line through the other two vertices (it may fall outside the side).
  let foot: Pt | undefined;
  if (v.height !== undefined) {
    const from = raw[v.height]!;
    const q1 = raw[(v.height + 1) % 3]!;
    const q2 = raw[(v.height + 2) % 3]!;
    const dx = q2.x - q1.x;
    const dy = q2.y - q1.y;
    const k = ((from.x - q1.x) * dx + (from.y - q1.y) * dy) / (dx * dx + dy * dy);
    foot = { x: q1.x + k * dx, y: q1.y + k * dy };
  }
  const all = foot ? [...raw, foot] : raw;
  const minX = Math.min(...all.map((q) => q.x));
  const maxX = Math.max(...all.map((q) => q.x));
  const minY = Math.min(...all.map((q) => q.y));
  const maxY = Math.max(...all.map((q) => q.y));
  const fit = Math.min(340 / (maxX - minX || 1), 220 / (maxY - minY || 1));
  // A triangle is never wider than its longest side in any direction, so this always fits.
  const longest = Math.max(
    ...raw.map((q, i) => Math.hypot(q.x - raw[(i + 1) % 3]!.x, q.y - raw[(i + 1) % 3]!.y)),
  );
  const k = v.scale === undefined ? fit : Math.min(fit, (v.scale * 220) / longest);
  const pad = 50;
  const map = (q: Pt): Pt => ({ x: pad + (q.x - minX) * k, y: pad + (maxY - q.y) * k });
  const pts = raw.map(map);
  const width = (maxX - minX) * k + 2 * pad;
  const height = (maxY - minY) * k + 2 * pad;
  const cx = (pts[0]!.x + pts[1]!.x + pts[2]!.x) / 3;
  const cy = (pts[0]!.y + pts[1]!.y + pts[2]!.y) / 3;
  const out = [
    `<polygon points="${pts.map((q) => `${q.x},${q.y}`).join(' ')}" fill="${p.paper}" stroke="${p.ink}" stroke-width="2"/>`,
  ];
  const unit = (from: Pt, to: Pt): Pt => {
    const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return { x: (to.x - from.x) / len, y: (to.y - from.y) / len };
  };
  /** A small square in the corner at `at`, between the directions to `u` and `w`. */
  const square = (at: Pt, u: Pt, w: Pt) => {
    const s1 = unit(at, u);
    const s2 = unit(at, w);
    const r = 12;
    const a = { x: at.x + s1.x * r, y: at.y + s1.y * r };
    const m = { x: a.x + s2.x * r, y: a.y + s2.y * r };
    const d = { x: at.x + s2.x * r, y: at.y + s2.y * r };
    return `<path d="M${a.x} ${a.y} L${m.x} ${m.y} L${d.x} ${d.y}" fill="none" stroke="${p.ink}" stroke-width="1.5"/>`;
  };
  v.angles.forEach((ang, i) => {
    if (Math.abs(ang - 90) < 0.01) out.push(square(pts[i]!, pts[(i + 1) % 3]!, pts[(i + 2) % 3]!));
  });
  if (foot && v.height !== undefined) {
    const f = map(foot);
    const top = pts[v.height]!;
    const q1 = pts[(v.height + 1) % 3]!;
    const q2 = pts[(v.height + 2) % 3]!;
    const dash = ' stroke-dasharray="6 5"';
    out.push(line(p.accent, top.x, top.y, f.x, f.y, 2, dash));
    // When the foot falls outside the side (an obtuse triangle), extend the side to meet it.
    const along = (f.x - q1.x) * (q2.x - q1.x) + (f.y - q1.y) * (q2.y - q1.y);
    const len2 = (q2.x - q1.x) ** 2 + (q2.y - q1.y) ** 2;
    if (along < 0) out.push(line(p.muted, q1.x, q1.y, f.x, f.y, 1.5, dash));
    else if (along > len2) out.push(line(p.muted, q2.x, q2.y, f.x, f.y, 1.5, dash));
    const toSide = along < len2 / 2 ? q2 : q1;
    out.push(square(f, top, Math.hypot(toSide.x - f.x, toSide.y - f.y) > 1 ? toSide : q1));
    if (v.heightLabel) {
      const mx = (top.x + f.x) / 2;
      const my = (top.y + f.y) / 2;
      const n = unit(top, f);
      out.push(
        text(p, mx - n.y * 22, my + n.x * 22 + 5, v.heightLabel, { size: 14, fill: p.accent }),
      );
    }
  }
  const away = (q: Pt, d: number) => {
    const dx = q.x - cx;
    const dy = q.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    return { x: q.x + (dx / len) * d, y: q.y + (dy / len) * d };
  };
  pts.forEach((q, i) => {
    const name = (v.vertices ?? ['A', 'B', 'C'])[i];
    if (name) {
      const at = away(q, 18);
      out.push(text(p, at.x, at.y + 5, name, { bold: true }));
    }
    const ang = v.angleLabels?.[i];
    if (ang) {
      const at = away(q, -30);
      out.push(text(p, at.x, at.y + 5, ang, { size: 13, fill: p.accent, bold: true }));
    }
    const side = v.sides?.[i];
    if (side) {
      const q1 = pts[(i + 1) % 3]!;
      const q2 = pts[(i + 2) % 3]!;
      // Out along the side's normal, far enough that the label's box clears the line even on a
      // small triangle (about 8px a character wide, 14px high).
      const m = { x: (q1.x + q2.x) / 2, y: (q1.y + q2.y) / 2 };
      const t = unit(q1, q2);
      let n = { x: -t.y, y: t.x };
      if (n.x * (m.x - cx) + n.y * (m.y - cy) < 0) n = { x: -n.x, y: -n.y };
      const d = 6 + Math.abs(n.x) * side.length * 4 + Math.abs(n.y) * 8;
      out.push(text(p, m.x + n.x * d, m.y + n.y * d + 5, side, { size: 14 }));
    }
  });
  return { width, height, body: out.join('') };
}

function ratioTable(v: z.infer<typeof RatioTable>, p: Palette): Drawn {
  // Wide enough for the longer row label at about 9px a character.
  const labelW = Math.max(50, ...v.rows.map((r) => r.label.length * 9 + 18));
  const cellW = 72;
  const cellH = 38;
  const cols = v.rows[0]!.values.length;
  const levels = new Map<number, number>();
  // Arrows over the same columns stack, so two moves never draw on top of each other.
  const level = v.arrows.map((a) => {
    const key = Math.min(a.from, a.to);
    const n = levels.get(key) ?? 0;
    levels.set(key, n + 1);
    return n;
  });
  const arc = 34 + 22 * Math.max(0, ...level);
  const top = arc + 10;
  const width = labelW + cols * cellW + 20;
  const height = top + 2 * cellH + arc + 10;
  const out: string[] = [];
  v.rows.forEach((r, ri) => {
    const y = top + ri * cellH;
    out.push(text(p, labelW - 10, y + cellH / 2 + 5, r.label, { anchor: 'end', bold: true }));
    r.values.forEach((val, ci) => {
      out.push(
        `<rect x="${labelW + ci * cellW}" y="${y}" width="${cellW}" height="${cellH}" fill="${p.paper}" stroke="${p.ink}" stroke-width="1.5"/>`,
      );
      out.push(text(p, labelW + ci * cellW + cellW / 2, y + cellH / 2 + 5, val));
    });
  });
  v.arrows.forEach((a, i) => {
    const x1 = labelW + a.from * cellW + cellW / 2;
    const x2 = labelW + a.to * cellW + cellW / 2;
    const lift = 26 + 22 * level[i]!;
    const dir = x2 > x1 ? -1 : 1;
    for (const side of [-1, 1]) {
      const y = side < 0 ? top - 4 : top + 2 * cellH + 4;
      const peak = y + side * lift;
      out.push(
        `<path d="M${x1} ${y} Q${(x1 + x2) / 2} ${peak + side * 8} ${x2} ${y}" fill="none" stroke="${p.accent}" stroke-width="2"/>`,
        `<path d="M${x2} ${y} l${dir * 9} ${side * 5} l${-dir * 2} ${-side * 9} z" fill="${p.accent}"/>`,
      );
      out.push(
        text(p, (x1 + x2) / 2, side < 0 ? peak - 2 : peak + 14, a.label, {
          size: 14,
          fill: p.accent,
          bold: true,
        }),
      );
    }
  });
  return { width, height, body: out.join('') };
}

function solid(v: z.infer<typeof Solid>, p: Palette): Drawn {
  type Pt = { x: number; y: number };
  const lab = (i: number) => v.labels?.[i] ?? '';
  const dash = ' stroke-dasharray="6 5"';
  // Receding edges go back at 30 degrees, drawn at half length (cabinet projection).
  const back = (d: number): Pt => ({
    x: 0.5 * d * Math.cos(Math.PI / 6),
    y: 0.5 * d * Math.sin(Math.PI / 6),
  });
  const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
  const segs: { a: Pt; b: Pt; hidden?: boolean }[] = [];
  const labels: {
    at: Pt;
    text: string;
    dx: number;
    dy: number;
    anchor: 'start' | 'middle' | 'end';
  }[] = [];
  const marks: Pt[] = [];
  /** Circles seen at an angle: "full" is all seen, "base" has its far half hidden. */
  const ellipses: { c: Pt; r: number; mode: 'full' | 'base' }[] = [];
  const dots: Pt[] = [];
  /** Extra points the drawing must fit around (the outline of a sphere). */
  const extents: Pt[] = [];
  const squash = 0.3;
  if (v.shape === 'rectangular_prism') {
    const [L, D, H] = v.size as [number, number, number];
    const o = back(D);
    const f = [
      { x: 0, y: 0 },
      { x: L, y: 0 },
      { x: L, y: H },
      { x: 0, y: H },
    ];
    const b = f.map((q) => add(q, o));
    for (let i = 0; i < 4; i++) segs.push({ a: f[i]!, b: f[(i + 1) % 4]! });
    segs.push({ a: f[1]!, b: b[1]! }, { a: f[2]!, b: b[2]! }, { a: f[3]!, b: b[3]! });
    segs.push({ a: b[1]!, b: b[2]! }, { a: b[2]!, b: b[3]! });
    segs.push(
      { a: f[0]!, b: b[0]!, hidden: true },
      { a: b[0]!, b: b[1]!, hidden: true },
      { a: b[0]!, b: b[3]!, hidden: true },
    );
    labels.push({ at: { x: L / 2, y: 0 }, text: lab(0), dx: 0, dy: 22, anchor: 'middle' });
    labels.push({
      at: add(f[1]!, { x: o.x / 2, y: o.y / 2 }),
      text: lab(1),
      dx: 10,
      dy: 14,
      anchor: 'start',
    });
    labels.push({ at: { x: 0, y: H / 2 }, text: lab(2), dx: -10, dy: 5, anchor: 'end' });
  } else if (v.shape === 'triangular_prism') {
    const [B, L, H] = v.size as [number, number, number];
    const o = back(L);
    const f = [
      { x: 0, y: 0 },
      { x: B, y: 0 },
      { x: 0, y: H },
    ];
    const b = f.map((q) => add(q, o));
    for (let i = 0; i < 3; i++) segs.push({ a: f[i]!, b: f[(i + 1) % 3]! });
    segs.push({ a: f[1]!, b: b[1]! }, { a: f[2]!, b: b[2]! }, { a: b[1]!, b: b[2]! });
    segs.push(
      { a: f[0]!, b: b[0]!, hidden: true },
      { a: b[0]!, b: b[1]!, hidden: true },
      { a: b[0]!, b: b[2]!, hidden: true },
    );
    marks.push({ x: 0, y: 0 });
    labels.push({ at: { x: B / 2, y: 0 }, text: lab(0), dx: 0, dy: 22, anchor: 'middle' });
    labels.push({
      at: add(f[1]!, { x: o.x / 2, y: o.y / 2 }),
      text: lab(1),
      dx: 10,
      dy: 14,
      anchor: 'start',
    });
    labels.push({ at: { x: 0, y: H / 2 }, text: lab(2), dx: -10, dy: 5, anchor: 'end' });
  } else if (v.shape === 'cylinder') {
    const [R, H] = v.size as [number, number];
    segs.push(
      { a: { x: 0, y: 0 }, b: { x: 0, y: H } },
      { a: { x: 2 * R, y: 0 }, b: { x: 2 * R, y: H } },
      { a: { x: R, y: H }, b: { x: 2 * R, y: H } },
    );
    ellipses.push(
      { c: { x: R, y: H }, r: R, mode: 'full' },
      { c: { x: R, y: 0 }, r: R, mode: 'base' },
    );
    dots.push({ x: R, y: H });
    // The radius label sits above the top ellipse, clear of its edge.
    labels.push({
      at: { x: 1.5 * R, y: H + R * squash },
      text: lab(0),
      dx: 0,
      dy: -8,
      anchor: 'middle',
    });
    labels.push({ at: { x: 2 * R, y: H / 2 }, text: lab(1), dx: 10, dy: 5, anchor: 'start' });
  } else if (v.shape === 'cone') {
    const [R, H] = v.size as [number, number];
    const apex = { x: R, y: H };
    segs.push(
      { a: { x: 0, y: 0 }, b: apex },
      { a: { x: 2 * R, y: 0 }, b: apex },
      { a: { x: R, y: 0 }, b: { x: 2 * R, y: 0 } },
      { a: { x: R, y: 0 }, b: apex, hidden: true },
    );
    ellipses.push({ c: { x: R, y: 0 }, r: R, mode: 'base' });
    dots.push({ x: R, y: 0 });
    marks.push({ x: R, y: 0 });
    labels.push({
      at: { x: 1.5 * R, y: -R * squash },
      text: lab(0),
      dx: 0,
      dy: 20,
      anchor: 'middle',
    });
    labels.push({ at: { x: R, y: H / 3 }, text: lab(1), dx: 8, dy: 5, anchor: 'start' });
    labels.push({ at: { x: 1.5 * R, y: H / 2 }, text: lab(2), dx: 12, dy: 0, anchor: 'start' });
  } else if (v.shape === 'square_pyramid') {
    const [B, H] = v.size as [number, number];
    const o = back(B);
    const f0 = { x: 0, y: 0 };
    const f1 = { x: B, y: 0 };
    const b0 = o;
    const b1 = add(f1, o);
    const centre = { x: B / 2 + o.x / 2, y: o.y / 2 };
    const apex = add(centre, { x: 0, y: H });
    segs.push(
      { a: f0, b: f1 },
      { a: f1, b: b1 },
      { a: f0, b: apex },
      { a: f1, b: apex },
      { a: b1, b: apex },
      { a: f0, b: b0, hidden: true },
      { a: b0, b: b1, hidden: true },
      { a: b0, b: apex, hidden: true },
      { a: centre, b: apex, hidden: true },
    );
    marks.push(centre);
    labels.push({ at: { x: B / 2, y: 0 }, text: lab(0), dx: 0, dy: 22, anchor: 'middle' });
    labels.push({
      at: add(centre, { x: 0, y: H / 4 }),
      text: lab(1),
      dx: 6,
      dy: 5,
      anchor: 'start',
    });
  } else {
    const [R] = v.size as [number];
    segs.push({ a: { x: 0, y: 0 }, b: { x: R, y: 0 } });
    ellipses.push({ c: { x: 0, y: 0 }, r: R, mode: 'base' });
    dots.push({ x: 0, y: 0 });
    extents.push({ x: -R, y: -R }, { x: R, y: R });
    labels.push({ at: { x: R / 2, y: 0 }, text: lab(0), dx: 0, dy: -8, anchor: 'middle' });
  }
  // Fit the drawing in about 300 by 200, with room for labels.
  const pts = [
    ...segs.flatMap((sg) => [sg.a, sg.b]),
    ...extents,
    ...ellipses.flatMap((e) => [
      { x: e.c.x - e.r, y: e.c.y - e.r * squash },
      { x: e.c.x + e.r, y: e.c.y + e.r * squash },
    ]),
  ];
  const minX = Math.min(...pts.map((q) => q.x));
  const maxX = Math.max(...pts.map((q) => q.x));
  const minY = Math.min(...pts.map((q) => q.y));
  const maxY = Math.max(...pts.map((q) => q.y));
  const k = Math.min(300 / (maxX - minX || 1), 200 / (maxY - minY || 1));
  const padX = 80;
  const padY = 44;
  const map = (q: Pt): Pt => ({ x: padX + (q.x - minX) * k, y: padY + (maxY - q.y) * k });
  const out: string[] = [];
  if (v.shape === 'sphere') {
    const c = map({ x: 0, y: 0 });
    out.push(
      `<circle cx="${c.x}" cy="${c.y}" r="${(v.size[0] as number) * k}" fill="none" stroke="${p.ink}" stroke-width="2"/>`,
    );
  }
  for (const sg of segs) {
    const a = map(sg.a);
    const b = map(sg.b);
    out.push(
      line(
        sg.hidden ? p.muted : p.ink,
        a.x,
        a.y,
        b.x,
        b.y,
        sg.hidden ? 1.5 : 2,
        sg.hidden ? dash : '',
      ),
    );
  }
  for (const e of ellipses) {
    const c = map(e.c);
    const rx = e.r * k;
    const ry = e.r * squash * k;
    if (e.mode === 'full')
      out.push(
        `<ellipse cx="${c.x}" cy="${c.y}" rx="${rx}" ry="${ry}" fill="none" stroke="${p.ink}" stroke-width="2"/>`,
      );
    else
      // The near half is seen; the far half is hidden.
      out.push(
        `<path d="M${c.x - rx} ${c.y} A${rx} ${ry} 0 0 0 ${c.x + rx} ${c.y}" fill="none" stroke="${p.ink}" stroke-width="2"/>`,
        `<path d="M${c.x - rx} ${c.y} A${rx} ${ry} 0 0 1 ${c.x + rx} ${c.y}" fill="none" stroke="${p.muted}" stroke-width="1.5"${dash}/>`,
      );
  }
  for (const d of dots) {
    const c = map(d);
    out.push(`<circle cx="${c.x}" cy="${c.y}" r="3" fill="${p.ink}"/>`);
  }
  for (const m of marks) {
    const c = map(m);
    out.push(
      `<path d="M${c.x + 12} ${c.y} L${c.x + 12} ${c.y - 12} L${c.x} ${c.y - 12}" fill="none" stroke="${p.ink}" stroke-width="1.5"/>`,
    );
  }
  for (const l of labels) {
    if (!l.text) continue;
    const q = map(l.at);
    // A halo in the paper colour keeps a label readable where it crosses an edge.
    const halo = p.paper === 'transparent' ? 'var(--surface)' : p.paper;
    out.push(
      text(p, q.x + l.dx, q.y + l.dy, l.text, { size: 14, anchor: l.anchor }).replace(
        /<text /g,
        `<text stroke="${halo}" stroke-width="4" paint-order="stroke" `,
      ),
    );
  }
  return {
    width: (maxX - minX) * k + 2 * padX,
    height: (maxY - minY) * k + 2 * padY + 10,
    body: out.join(''),
  };
}

function circle(v: z.infer<typeof Circle>, p: Palette): Drawn {
  const R = 110;
  const pad = 60;
  const cx = pad + R;
  const cy = pad + R;
  const pos = new Map<string, { x: number; y: number }>();
  for (const q of v.points) {
    const t = (q.at * Math.PI) / 180;
    pos.set(q.label, { x: cx + R * Math.cos(t), y: cy - R * Math.sin(t) });
  }
  if (v.centre) pos.set(v.centre, { x: cx, y: cy });
  const out: string[] = [
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${p.ink}" stroke-width="2"/>`,
  ];
  if (v.tangentAt) {
    const q = pos.get(v.tangentAt)!;
    // Perpendicular to the radius at the point.
    const ux = (q.x - cx) / R;
    const uy = (q.y - cy) / R;
    out.push(line(p.ink, q.x - uy * 100, q.y + ux * 100, q.x + uy * 100, q.y - ux * 100, 2));
  }
  for (const [a, b] of v.segments) {
    const A = pos.get(a)!;
    const B = pos.get(b)!;
    out.push(line(p.ink, A.x, A.y, B.x, B.y, 2));
  }
  for (const an of v.angles) {
    const V = pos.get(an.at)!;
    const A = pos.get(an.from)!;
    const B = pos.get(an.to)!;
    let t1 = Math.atan2(A.y - V.y, A.x - V.x);
    let t2 = Math.atan2(B.y - V.y, B.x - V.x);
    // Mark the smaller angle between the two lines.
    let diff = t2 - t1;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    if (diff < 0) [t1, t2, diff] = [t2, t1, -diff];
    const r = 24;
    const x1 = V.x + r * Math.cos(t1);
    const y1 = V.y + r * Math.sin(t1);
    const x2 = V.x + r * Math.cos(t1 + diff);
    const y2 = V.y + r * Math.sin(t1 + diff);
    out.push(
      `<path d="M${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2}" fill="none" stroke="${p.line}" stroke-width="2"/>`,
    );
    const tm = t1 + diff / 2;
    out.push(
      text(p, V.x + 42 * Math.cos(tm), V.y + 42 * Math.sin(tm) + 5, an.text, {
        size: 14,
        fill: p.line,
        bold: true,
      }),
    );
  }
  for (const q of v.points) {
    const P = pos.get(q.label)!;
    out.push(`<circle cx="${P.x}" cy="${P.y}" r="3.5" fill="${p.ink}"/>`);
    const t = (q.at * Math.PI) / 180;
    out.push(
      text(p, cx + (R + 20) * Math.cos(t), cy - (R + 20) * Math.sin(t) + 5, q.label, {
        size: 15,
        bold: true,
      }),
    );
  }
  if (v.centre) {
    out.push(`<circle cx="${cx}" cy="${cy}" r="3.5" fill="${p.ink}"/>`);
    out.push(text(p, cx - 10, cy + 20, v.centre, { size: 15, bold: true, anchor: 'end' }));
  }
  return { width: 2 * (pad + R), height: 2 * (pad + R), body: out.join('') };
}

function venn(v: z.infer<typeof Venn>, p: Palette): Drawn {
  const id = idFor(v);
  const W = 380;
  const H = 240;
  const r = 82;
  const A = { x: 145, y: 130 };
  const B = { x: 235, y: 130 };
  const circ = (c: { x: number; y: number }, fill: string, extra = '') =>
    `<circle cx="${c.x}" cy="${c.y}" r="${r}" fill="${fill}"${extra}/>`;
  const out: string[] = [
    `<defs><clipPath id="${id}a">${circ(A, 'black')}</clipPath><clipPath id="${id}b">${circ(B, 'black')}</clipPath>` +
      `<mask id="${id}ma"><rect width="${W}" height="${H}" fill="black"/>${circ(A, 'white')}${circ(B, 'black')}</mask>` +
      `<mask id="${id}mb"><rect width="${W}" height="${H}" fill="black"/>${circ(B, 'white')}${circ(A, 'black')}</mask>` +
      `<mask id="${id}mn"><rect width="${W}" height="${H}" fill="white"/>${circ(A, 'black')}${circ(B, 'black')}</mask></defs>`,
  ];
  const box = `<rect x="10" y="30" width="${W - 20}" height="${H - 40}"`;
  for (const s of v.shade) {
    if (s === 'a') out.push(`${box} fill="${p.fill}" mask="url(#${id}ma)"/>`);
    if (s === 'b') out.push(`${box} fill="${p.fill}" mask="url(#${id}mb)"/>`);
    if (s === 'none') out.push(`${box} fill="${p.fill}" mask="url(#${id}mn)"/>`);
    if (s === 'ab') out.push(circ(A, p.fill, ` clip-path="url(#${id}b)"`));
  }
  out.push(`${box} fill="none" stroke="${p.ink}" stroke-width="1.5"/>`);
  out.push(circ(A, 'none', ` stroke="${p.ink}" stroke-width="2"`));
  out.push(circ(B, 'none', ` stroke="${p.ink}" stroke-width="2"`));
  out.push(
    text(p, A.x - 40, 22, v.sets[0], { size: 14, bold: true }),
    text(p, B.x + 40, 22, v.sets[1], { size: 14, bold: true }),
  );
  const reg = v.regions;
  if (reg.a) out.push(text(p, A.x - 38, A.y + 6, reg.a, { size: 16 }));
  if (reg.ab) out.push(text(p, (A.x + B.x) / 2, A.y + 6, reg.ab, { size: 16 }));
  if (reg.b) out.push(text(p, B.x + 38, B.y + 6, reg.b, { size: 16 }));
  if (reg.none) out.push(text(p, W - 30, H - 22, reg.none, { size: 16, anchor: 'end' }));
  return { width: W, height: H, body: out.join('') };
}

function network(v: z.infer<typeof Network>, p: Palette): Drawn {
  const u = 34;
  const pad = 36;
  const xs = v.vertices.map((q) => q.x);
  const ys = v.vertices.map((q) => q.y);
  const minX = Math.min(...xs);
  const maxY = Math.max(...ys);
  const at = new Map(
    v.vertices.map((q) => [q.label, { x: pad + (q.x - minX) * u, y: pad + (maxY - q.y) * u }]),
  );
  const out: string[] = [];
  for (const e of v.edges) {
    const A = at.get(e.from)!;
    const B = at.get(e.to)!;
    out.push(line(p.ink, A.x, A.y, B.x, B.y, 2));
    if (e.label) {
      // Beside the middle of the edge, on its upper or left side.
      const len = Math.hypot(B.x - A.x, B.y - A.y) || 1;
      let nx = -(B.y - A.y) / len;
      let ny = (B.x - A.x) / len;
      if (ny > 0 || (ny === 0 && nx > 0)) [nx, ny] = [-nx, -ny];
      out.push(
        text(p, (A.x + B.x) / 2 + nx * 12, (A.y + B.y) / 2 + ny * 12 + 5, e.label, {
          size: 13,
          fill: p.line,
          bold: true,
        }),
      );
    }
  }
  for (const [name, q] of at) {
    out.push(
      `<circle cx="${q.x}" cy="${q.y}" r="12" fill="${p.paper === 'transparent' ? 'var(--surface)' : p.paper}" stroke="${p.ink}" stroke-width="2"/>`,
    );
    out.push(text(p, q.x, q.y + 5, name, { size: 13, bold: true }));
  }
  return {
    width: pad * 2 + (Math.max(...xs) - minX) * u,
    height: pad * 2 + (maxY - Math.min(...ys)) * u,
    body: out.join(''),
  };
}

/** A plain description of the diagram, for screen readers and text-only copies. */
export function describeVisual(v: VisualSpec): string {
  switch (v.type) {
    case 'bar_model':
      return `Bar model: ${v.bars
        .map(
          (b) =>
            `${b.label ? `${b.label}, ` : ''}${b.parts.length} part${b.parts.length > 1 ? 's' : ''}${
              b.parts.some((x) => x.label)
                ? ` (${b.parts.map((x) => x.label ?? '').join(', ')})`
                : ''
            }`,
        )
        .join('; ')}${v.total ? `; total ${v.total}` : ''}.`;
    case 'number_line':
      return `Number line from ${fmt(v.min)} to ${fmt(v.max)}${v.jumps
        .map((j) => `, a jump from ${fmt(j.from)} to ${fmt(j.to)}${j.label ? ` (${j.label})` : ''}`)
        .join(
          '',
        )}${v.points.map((x) => `, a point at ${fmt(x.value)}${x.label ? ` (${x.label})` : ''}`).join('')}.`;
    case 'array':
      return `Array of ${v.rows} rows and ${v.cols} columns${v.caption ? `: ${v.caption}` : ''}.`;
    case 'area_model':
      return `Area model: ${v.rows.map(fmt).join(' + ')} by ${v.cols.map(fmt).join(' + ')}.`;
    case 'triangle': {
      const names = v.vertices ?? ['A', 'B', 'C'];
      const bits = names.map((n, i) => {
        const a = v.angleLabels?.[i];
        const side = v.sides?.[i];
        return `${n || `vertex ${i + 1}`}${a ? ` (angle ${a})` : ''}${side ? `, opposite side ${side}` : ''}`;
      });
      const h =
        v.height !== undefined
          ? `; a dashed perpendicular height from ${names[v.height] || `vertex ${v.height + 1}`}${v.heightLabel ? ` (${v.heightLabel})` : ''}`
          : '';
      return `Triangle: ${bits.join('; ')}${h}.`;
    }
    case 'ten_frame':
      return `Ten frame${v.filled > 10 ? 's' : ''} with ${v.filled} counters.`;
    case 'balance':
      return `Balance with ${v.left.join(' and ')} on the left and ${v.right.join(' and ')} on the right, level.`;
    case 'ratio_table':
      return `Ratio table: ${v.rows
        .map((r) => `${r.label} ${r.values.join(', ')}`)
        .join('; ')}${v.arrows
        .map((a) => `, ${a.label} from column ${a.from + 1} to column ${a.to + 1} in both rows`)
        .join('')}.`;
    case 'solid': {
      const name = {
        rectangular_prism: 'Rectangular prism',
        triangular_prism: 'Triangular prism with a right-angled triangle at each end',
        cylinder: 'Cylinder',
        cone: 'Cone',
        square_pyramid: 'Square pyramid',
        sphere: 'Sphere',
      }[v.shape];
      const parts: readonly string[] = SOLID_SIZES[v.shape];
      const bits = parts
        .map((n, i) => (v.labels?.[i] ? `${n} ${v.labels[i]}` : ''))
        .filter(Boolean);
      return `${name}${bits.length ? `, ${bits.join(', ')}` : ''}, hidden edges dashed.`;
    }
    case 'graph':
      return `Graph with x from ${fmt(v.xMin)} to ${fmt(v.xMax)} and y from ${fmt(v.yMin)} to ${fmt(v.yMax)}${v.lines
        .map(
          (l) =>
            `, the line y = ${l.m === 1 ? '' : l.m === -1 ? '−' : fmt(l.m)}x ${l.c < 0 ? '−' : '+'} ${fmt(Math.abs(l.c))}`,
        )
        .join('')}${v.curves.map((c) => `, ${curveText(c)}`).join('')}${v.segments
        .map(
          (sg) =>
            `, a segment from (${fmt(sg.x1)}, ${fmt(sg.y1)}) to (${fmt(sg.x2)}, ${fmt(sg.y2)})`,
        )
        .join('')}${v.points.map((x) => `, the point (${fmt(x.x)}, ${fmt(x.y)})`).join('')}.`;
    case 'circle': {
      const pts = v.points.map((q) => q.label).join(', ');
      const segs = v.segments.map(([a, b]) => `${a}${b}`).join(', ');
      const angs = v.angles.map((a) => `angle ${a.from}${a.at}${a.to} marked ${a.text}`).join('; ');
      return `Circle${v.centre ? ` with centre ${v.centre}` : ''}${pts ? `, points ${pts} on the circle` : ''}${segs ? `, lines ${segs}` : ''}${v.tangentAt ? `, a tangent at ${v.tangentAt}` : ''}${angs ? `; ${angs}` : ''}.`;
    }
    case 'venn': {
      const r = v.regions;
      const [A, B] = v.sets;
      const bits = [
        r.a ? `${A} only ${r.a}` : '',
        r.ab ? `both ${r.ab}` : '',
        r.b ? `${B} only ${r.b}` : '',
        r.none ? `neither ${r.none}` : '',
      ].filter(Boolean);
      const names: Record<string, string> = {
        a: `${A} only`,
        b: `${B} only`,
        ab: 'both',
        none: 'neither',
      };
      return `Venn diagram of ${A} and ${B}${bits.length ? `: ${bits.join(', ')}` : ''}${v.shade.length ? `; shaded: ${v.shade.map((x) => names[x]).join(', ')}` : ''}.`;
    }
    case 'network':
      return `Network with vertices ${v.vertices.map((q) => q.label).join(', ')}; edges ${v.edges
        .map((e) => `${e.from}${e.to}${e.label ? ` (${e.label})` : ''}`)
        .join(', ')}.`;
  }
}

/** The diagram as an SVG string, with its natural size. */
export function visualSvg(
  v: VisualSpec,
  p: Palette = SCREEN_PALETTE,
): { svg: string; width: number; height: number } {
  const d =
    v.type === 'bar_model'
      ? barModel(v, p)
      : v.type === 'number_line'
        ? numberLine(v, p)
        : v.type === 'array'
          ? arrayModel(v, p)
          : v.type === 'area_model'
            ? areaModel(v, p)
            : v.type === 'ten_frame'
              ? tenFrame(v, p)
              : v.type === 'balance'
                ? balance(v, p)
                : v.type === 'triangle'
                  ? triangle(v, p)
                  : v.type === 'ratio_table'
                    ? ratioTable(v, p)
                    : v.type === 'solid'
                      ? solid(v, p)
                      : v.type === 'circle'
                        ? circle(v, p)
                        : v.type === 'venn'
                          ? venn(v, p)
                          : v.type === 'network'
                            ? network(v, p)
                            : graph(v, p);
  const w = Math.ceil(d.width);
  const h = Math.ceil(d.height);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(describeVisual(v))}">${p.paper !== 'transparent' ? `<rect width="${w}" height="${h}" fill="${p.paper}"/>` : ''}${d.body}</svg>`;
  return { svg, width: w, height: h };
}

/** Every ```visual block in a piece of Markdown. */
export function visualBlocksIn(md: string): string[] {
  return [...md.matchAll(/```visual\s*\n([\s\S]*?)```/g)].map((m) => m[1]!.trim());
}
