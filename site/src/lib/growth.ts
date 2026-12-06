/**
 * Origins growth model: a small, deterministic program that grows the
 * "Nature → Intelligence → Imagination → Engineering → Collaboration →
 * Evolution" illustration from a handful of rules.
 *
 * One model, two projections:
 *   - 2D: the build renders the front view (x, y) as static SVG, no JS.
 *   - 3D: the optional renderer draws the same elements with their depth (z).
 *
 * The output is a function of RULES only (seeded PRNG, no Math.random), so a
 * person or an AI agent can read the rules, change one, and predict that the
 * structure grows differently. Coordinates use SVG conventions: origin at the
 * centre of an 800 × 500 frame, y pointing down, z towards the viewer.
 *
 * This is an illustration of an idea, not a simulation of biology or society.
 */

export type CapabilityId = 'curiosity' | 'craft' | 'rigour' | 'care';
export type StageId = 1 | 2 | 3 | 4 | 5 | 6;

export type StrokeKind =
  | 'branch' // nature: organic branching (stage 1)
  | 'link' // intelligence: tips noticing and connecting (stage 2)
  | 'possibility' // imagination: dotted paths not yet real (stage 3)
  | 'scaffold' // engineering: a possibility made precise (stage 4)
  | 'proposal' // engineering: AI proposals, drafts until a person decides (stage 4)
  | 'bridge' // collaboration: structures connecting (stage 5)
  | 'sprout' // evolution: new growth where contributions meet (stage 6)
  | 'invite'; // evolution: the open path to the next contributor (stage 6)

export type DotKind = 'seed' | 'tip' | 'possibility-end' | 'proposal-end' | 'emergent' | 'bud' | 'invite';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Element {
  id: string;
  stage: StageId;
  /**
   * Capabilities this element belongs to. One owner: it fades to a ghost when
   * that capability is switched off. Several owners: it exists only while all
   * of them are on (it needed every one of them).
   */
  by: CapabilityId[];
}

export interface Stroke extends Element {
  kind: StrokeKind;
  /** Polyline or curve points. 2 points = line; 3 = quadratic; 4 = cubic. */
  points: Vec3[];
  /** 'curve' interprets points as Bézier control points; 'polyline' joins them. */
  shape: 'curve' | 'polyline';
  /** Branch generation (1 = trunk); drives stroke width and growth order. */
  depth?: number;
}

export interface Dot extends Element {
  kind: DotKind;
  at: Vec3;
  r: number;
}

export interface CapabilityLabel {
  id: CapabilityId;
  text: string;
  /** Corner of the frame the label sits in (2D), and the root it names (3D). */
  at: Vec3;
  anchor: 'start' | 'end';
  root: Vec3;
}

export interface Scene {
  strokes: Stroke[];
  dots: Dot[];
  labels: CapabilityLabel[];
}

/** The whole program: plain data, so people and AI agents can read and change it. */
export interface Rules {
  seed: number;
  frame: { width: number; height: number };
  capabilities: { id: CapabilityId; label: string; root: [number, number, number] }[];
  nature: {
    arms: number;
    generations: number;
    armLength: number;
    lengthRatio: number;
    spreadDegrees: number;
    splitChance: number;
    maxLift: number;
  };
  intelligence: { linkWithin: number };
  imagination: { pathsPerCapability: number; reach: number };
  engineering: { span: number; proposals: number; proposalLength: number };
  collaboration: { pairs: [number, number][] };
  evolution: { sprouts: number; sproutLength: number };
}

/** Shown on the page as data; change a value and the structure regrows. */
export const RULES: Rules = {
  seed: 1206,
  frame: { width: 800, height: 500 },
  capabilities: [
    { id: 'curiosity', label: 'Curiosity', root: [-228, -128, -70] },
    { id: 'craft', label: 'Craft', root: [228, -124, 50] },
    { id: 'rigour', label: 'Rigour', root: [222, 132, -40] },
    { id: 'care', label: 'Care', root: [-224, 128, 80] },
  ],
  nature: { arms: 3, generations: 3, armLength: 44, lengthRatio: 0.74, spreadDegrees: 30, splitChance: 0.86, maxLift: 0.55 },
  intelligence: { linkWithin: 58 },
  imagination: { pathsPerCapability: 3, reach: 54 },
  engineering: { span: 62, proposals: 2, proposalLength: 30 },
  collaboration: { pairs: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]] },
  evolution: { sprouts: 3, sproutLength: 20 },
};

export const STAGES: StageId[] = [1, 2, 3, 4, 5, 6];
export const CAPABILITY_IDS: CapabilityId[] = RULES.capabilities.map((c) => c.id);

/* ── Small, dependency-free math ─────────────────────────────────────── */

/** mulberry32: tiny seeded PRNG, so the same rules always grow the same structure. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (v: number) => Math.round(v * 10) / 10;
const v3 = (x: number, y: number, z: number): Vec3 => ({ x: round(x), y: round(y), z: round(z) });
const add = (a: Vec3, b: Vec3): Vec3 => v3(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const scale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
const dist2d = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y);

/** Direction from a heading (radians, in the x–y plane) and a lift out of that plane. */
const direction = (heading: number, lift: number): Vec3 => ({
  x: Math.cos(heading) * Math.cos(lift),
  y: Math.sin(heading) * Math.cos(lift),
  z: Math.sin(lift),
});

/** Bounds every element must stay inside (frame minus a margin for strokes and labels). */
export const SAFE = { x: 380, y: 222 };
const inside = (p: Vec3) => Math.abs(p.x) <= SAFE.x && Math.abs(p.y) <= SAFE.y;
const clampToFrame = (p: Vec3): Vec3 =>
  v3(Math.max(-SAFE.x, Math.min(SAFE.x, p.x)), Math.max(-SAFE.y, Math.min(SAFE.y, p.y)), p.z);

/** Point on a cubic Bézier, used for midpoints of bridges. */
function cubicAt(p: Vec3[], t: number): Vec3 {
  const [a, b, c, d] = p;
  const u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return v3(
    w[0] * a.x + w[1] * b.x + w[2] * c.x + w[3] * d.x,
    w[0] * a.y + w[1] * b.y + w[2] * c.y + w[3] * d.y,
    w[0] * a.z + w[1] * b.z + w[2] * c.z + w[3] * d.z,
  );
}

/* ── The grower ──────────────────────────────────────────────────────── */

interface Tip {
  at: Vec3;
  heading: number;
  lift: number;
}

export function grow(rules: Rules = RULES): Scene {
  const rand = prng(rules.seed);
  const jitter = (amount: number) => (rand() * 2 - 1) * amount;
  const strokes: Stroke[] = [];
  const dots: Dot[] = [];
  const builtEnds: Vec3[] = [];
  const tipsByCapability: Tip[][] = [];
  const { nature, intelligence, imagination, engineering, collaboration, evolution } = rules;
  const spread = (nature.spreadDegrees * Math.PI) / 180;

  rules.capabilities.forEach((cap) => {
    const id = cap.id;
    const by = [id];
    const root = v3(cap.root[0], cap.root[1], cap.root[2]);
    const tips: Tip[] = [];
    let n = 0;

    /* Stage 1 · Nature: the same branching rule, repeated. */
    dots.push({ id: `${id}-seed`, kind: 'seed', stage: 1, by, at: root, r: 5 });

    const branch = (from: Vec3, heading: number, lift: number, length: number, depth: number) => {
      /* Growth is bounded by its surroundings: a branch shortens at the edge of its space. */
      let to = add(from, scale(direction(heading, lift), length));
      for (let k = 0; k < 6 && !inside(to); k++) {
        length *= 0.8;
        to = add(from, scale(direction(heading, lift), length));
      }
      const mid = lerp(from, to, 0.5);
      const bend = jitter(length * 0.2);
      const ctrl = clampToFrame(v3(mid.x - Math.sin(heading) * bend, mid.y + Math.cos(heading) * bend, mid.z));
      strokes.push({ id: `${id}-b${n++}`, kind: 'branch', stage: 1, by, depth, shape: 'curve', points: [from, ctrl, to] });

      if (depth >= nature.generations) {
        tips.push({ at: to, heading, lift });
        return;
      }
      const next = length * nature.lengthRatio * (0.9 + rand() * 0.2);
      if (rand() < nature.splitChance) {
        const fork = spread * (0.7 + rand() * 0.6);
        branch(to, heading - fork, lift + jitter(0.3), next, depth + 1);
        branch(to, heading + fork, lift + jitter(0.3), next, depth + 1);
      } else {
        branch(to, heading + jitter(0.25), lift + jitter(0.2), next, depth + 1);
      }
    };

    const start = rand() * Math.PI * 2;
    for (let a = 0; a < nature.arms; a++) {
      const heading = start + (a * Math.PI * 2) / nature.arms + jitter(0.35);
      branch(root, heading, jitter(nature.maxLift), nature.armLength * (0.85 + rand() * 0.3), 1);
    }

    /* Stage 2 · Intelligence: tips become points of attention and link to what is near. */
    tips.forEach((t, i) => dots.push({ id: `${id}-t${i}`, kind: 'tip', stage: 2, by, at: t.at, r: 2.6 }));
    const linked = new Set<string>();
    tips.forEach((t, i) => {
      let best = -1;
      let bestD = Infinity;
      tips.forEach((u, j) => {
        const key = i < j ? `${i}:${j}` : `${j}:${i}`;
        const d = dist2d(t.at, u.at);
        if (j !== i && !linked.has(key) && d < bestD) {
          best = j;
          bestD = d;
        }
      });
      if (best >= 0 && bestD <= intelligence.linkWithin) {
        linked.add(i < best ? `${i}:${best}` : `${best}:${i}`);
        strokes.push({ id: `${id}-l${i}`, kind: 'link', stage: 2, by, shape: 'polyline', points: [t.at, tips[best].at] });
      }
    });

    /* Stage 3 · Imagination: dotted paths into open space. One faces the others. */
    const centreward = Math.atan2(-root.y, -root.x);
    const inner = tips.reduce((best, t) =>
      Math.hypot(t.at.x, t.at.y) < Math.hypot(best.at.x, best.at.y) ? t : best,
    );
    const possibilities: { from: Vec3; heading: number; lift: number; built: boolean }[] = [
      { from: inner.at, heading: centreward, lift: inner.lift * 0.3, built: true },
    ];
    const outer = tips
      .filter((t) => t !== inner)
      .sort((a, b) => Math.hypot(b.at.x, b.at.y) - Math.hypot(a.at.x, a.at.y));
    for (const t of outer) {
      if (possibilities.length >= imagination.pathsPerCapability) break;
      const end = add(t.at, scale(direction(t.heading, t.lift), imagination.reach));
      const crowded = possibilities.some((p) => dist2d(p.from, t.at) < 30);
      if (inside(end) && !crowded) possibilities.push({ from: t.at, heading: t.heading, lift: t.lift, built: false });
    }

    possibilities.forEach((p, i) => {
      const reach = p.built ? engineering.span : imagination.reach;
      const end = add(p.from, scale(direction(p.heading, p.lift), reach));
      const ctrl = add(lerp(p.from, end, 0.5), v3(jitter(8), jitter(8), 0));
      strokes.push({ id: `${id}-p${i}`, kind: 'possibility', stage: 3, by, shape: 'curve', points: [p.from, ctrl, end] });
      dots.push({ id: `${id}-pe${i}`, kind: 'possibility-end', stage: 3, by, at: end, r: 3.4 });

      if (!p.built) return;

      /* Stage 4 · Engineering: the shared-facing possibility, made precise (a truss)… */
      const axis = sub(end, p.from);
      const len = Math.hypot(axis.x, axis.y) || 1;
      const normal = v3((-axis.y / len) * 4.5, (axis.x / len) * 4.5, 0);
      const railA = [add(p.from, normal), add(end, normal)];
      const railB = [add(p.from, scale(normal, -1)), add(end, scale(normal, -1))];
      const bays = 6;
      const truss: Vec3[] = [];
      for (let k = 0; k <= bays; k++) {
        const along = lerp(p.from, end, k / bays);
        truss.push(add(along, k % 2 === 0 ? normal : scale(normal, -1)));
      }
      strokes.push({ id: `${id}-sa`, kind: 'scaffold', stage: 4, by, shape: 'polyline', points: railA });
      strokes.push({ id: `${id}-sb`, kind: 'scaffold', stage: 4, by, shape: 'polyline', points: railB });
      strokes.push({ id: `${id}-st`, kind: 'scaffold', stage: 4, by, shape: 'polyline', points: truss });
      builtEnds.push(end);

      /* …and AI proposals that extend it: drafts until a person decides. */
      for (let k = 0; k < engineering.proposals; k++) {
        const side = k % 2 === 0 ? -1 : 1;
        const heading = p.heading + side * (0.9 + rand() * 0.3);
        const tip = add(end, scale(direction(heading, jitter(0.4)), engineering.proposalLength));
        strokes.push({ id: `${id}-ai${k}`, kind: 'proposal', stage: 4, by, shape: 'polyline', points: [end, tip] });
        dots.push({ id: `${id}-aie${k}`, kind: 'proposal-end', stage: 4, by, at: tip, r: 3 });
      }
    });

    tipsByCapability.push(tips);
  });

  /* Stage 5 · Collaboration: neighbours connect through their nearest tips;
     opposite structures connect through what they built. */
  const emergentAt: { at: Vec3; by: CapabilityId[] }[] = [];
  collaboration.pairs.forEach(([a, b], i) => {
    const capA = rules.capabilities[a].id;
    const capB = rules.capabilities[b].id;
    const by = [capA, capB];
    const diagonal = Math.abs(a - b) === 2;
    let from: Vec3;
    let to: Vec3;
    if (diagonal) {
      from = builtEnds[a];
      to = builtEnds[b];
    } else {
      let best = Infinity;
      from = to = builtEnds[a];
      for (const s of tipsByCapability[a]) {
        for (const t of tipsByCapability[b]) {
          const d = dist2d(s.at, t.at);
          if (d < best) {
            best = d;
            from = s.at;
            to = t.at;
          }
        }
      }
    }
    const span = sub(to, from);
    const wobble = Math.hypot(span.x, span.y) * 0.18;
    const c1 = add(lerp(from, to, 0.33), v3(jitter(wobble), jitter(wobble), jitter(20)));
    const c2 = add(lerp(from, to, 0.66), v3(jitter(wobble), jitter(wobble), jitter(20)));
    const points = [from, c1, c2, to];
    strokes.push({ id: `bridge-${i}`, kind: 'bridge', stage: 5, by, shape: 'curve', points });
    if (!diagonal) emergentAt.push({ at: cubicAt(points, 0.5), by });
  });

  /* Stage 6 · Evolution: where contributions meet, something new appears.
     The centre needs everyone: it sits where the built structures cross. */
  const centre = builtEnds.reduce((acc, p) => v3(acc.x + p.x / builtEnds.length, acc.y + p.y / builtEnds.length, acc.z + p.z / builtEnds.length), v3(0, 0, 0));
  emergentAt.push({ at: centre, by: [...CAPABILITY_IDS] });

  emergentAt.forEach((e, i) => {
    const r = e.by.length > 2 ? 8 : 6.5;
    dots.push({ id: `emergent-${i}`, kind: 'emergent', stage: 6, by: e.by, at: e.at, r });
    const start = rand() * Math.PI * 2;
    for (let k = 0; k < evolution.sprouts; k++) {
      const heading = start + (k * Math.PI * 2) / evolution.sprouts + jitter(0.4);
      const from = add(e.at, scale(direction(heading, 0), r + 1.5));
      const length = evolution.sproutLength * (0.8 + rand() * 0.5);
      const to = add(from, scale(direction(heading + jitter(0.3), 0.15 + rand() * 0.3), length));
      const ctrl = add(lerp(from, to, 0.5), v3(jitter(5), jitter(5), 0));
      strokes.push({ id: `sprout-${i}-${k}`, kind: 'sprout', stage: 6, by: e.by, shape: 'curve', points: [from, ctrl, to] });
      dots.push({ id: `bud-${i}-${k}`, kind: 'bud', stage: 6, by: e.by, at: to, r: 2 });
    }
  });

  /* The invitation: an open path from the shared centre into unclaimed space,
     for whoever contributes next. */
  const lowest = emergentAt.reduce((a, b) => (b.at.y > a.at.y ? b : a));
  const inviteAt = add(lerp(centre, lowest.at, 0.52), v3(54, 0, 50));
  strokes.push({
    id: 'invite-path',
    kind: 'invite',
    stage: 6,
    by: [],
    shape: 'curve',
    points: [centre, add(lerp(centre, inviteAt, 0.5), v3(-14, 6, 20)), inviteAt],
  });
  dots.push({ id: 'invite', kind: 'invite', stage: 6, by: [], at: inviteAt, r: 11 });

  const labels: CapabilityLabel[] = rules.capabilities.map((cap) => {
    const root = v3(cap.root[0], cap.root[1], cap.root[2]);
    const right = root.x > 0;
    const below = root.y > 0;
    return {
      id: cap.id,
      text: cap.label,
      root,
      anchor: right ? 'end' : 'start',
      at: v3(right ? SAFE.x + 10 : -SAFE.x - 10, below ? SAFE.y + 20 : -SAFE.y - 6, root.z),
    };
  });

  return { strokes, dots, labels };
}

/* ── State: what is visible for a stage and a set of active capabilities ── */

export const GHOST = 0.16;

/** 1 = shown, GHOST = its capability is off, 0 = not reached yet or it needed a missing capability. */
export function visibility(el: { stage: StageId; by: CapabilityId[] }, stage: number, active: ReadonlySet<CapabilityId>): number {
  if (el.stage > stage) return 0;
  const missing = el.by.filter((c) => !active.has(c)).length;
  if (missing === 0) return 1;
  return el.by.length > 1 ? 0 : GHOST;
}

/** Counts a caption can state truthfully for the current state. */
export function summarise(scene: Scene, stage: number, active: ReadonlySet<CapabilityId>) {
  const shown = (el: { stage: StageId; by: CapabilityId[] }) => visibility(el, stage, active) === 1;
  return {
    capabilities: active.size,
    connections: scene.strokes.filter((s) => s.kind === 'bridge' && shown(s)).length,
    emergent: scene.dots.filter((d) => d.kind === 'emergent' && shown(d)).length,
  };
}

/* ── 2D projection helpers (front view: drop z) ──────────────────────── */

const f = (n: number) => String(round(n));

export function svgPath(s: Stroke): string {
  const p = s.points;
  if (s.shape === 'polyline' || p.length === 2) {
    return p.map((q, i) => `${i === 0 ? 'M' : 'L'}${f(q.x)} ${f(q.y)}`).join(' ');
  }
  if (p.length === 3) return `M${f(p[0].x)} ${f(p[0].y)} Q${f(p[1].x)} ${f(p[1].y)} ${f(p[2].x)} ${f(p[2].y)}`;
  return `M${f(p[0].x)} ${f(p[0].y)} C${f(p[1].x)} ${f(p[1].y)} ${f(p[2].x)} ${f(p[2].y)} ${f(p[3].x)} ${f(p[3].y)}`;
}

export const viewBox = (rules: Rules = RULES) =>
  `${-rules.frame.width / 2} ${-rules.frame.height / 2} ${rules.frame.width} ${rules.frame.height}`;
