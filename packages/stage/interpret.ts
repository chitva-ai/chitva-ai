/**
 * The built-in demo interpreter: deterministic, offline, and honest about
 * what it is. It reads the concepts a line carries (lexicon.ts), looks at what
 * the scene already holds, and proposes the same structured ops Gemini would.
 * Different words give different art; the same words always give the same art.
 *
 * Narrative logic, in story order:
 *   a seed for the first idea → roots for sources of intelligence → a sun for
 *   the amplifier and a trunk it helps grow → branches for directions and
 *   people → vines where ideas connect → leaves, blossoms and birds for what
 *   gets made and what opens up → a canopy when the speaker sums up.
 */

import { resolveMood } from './brief';
import { grammarFor } from './compose';
import { CUES, isWeakKeyword, keywords, LEXICON, type ConceptFamily } from './lexicon';
import { LIMITS, type CreativeBrief, type Interpretation, type SceneElement, type SceneGraph, type SymbolId, type VisualOp } from './schema';

export interface FoundConcept {
  label: string;
  family: ConceptFamily;
  symbol?: SymbolId;
  weight: number;
  index: number;
}

/** Concepts in the order the speaker said them; longer phrases win over their parts. */
export function findConcepts(text: string): FoundConcept[] {
  const lower = text.toLowerCase();
  // Every match of every entry, then the longest first, so "artificial
  // intelligence" is the AI and not plain "intelligence". One match per entry.
  const candidates: Array<{ entry: number; start: number; end: number; text: string }> = [];
  LEXICON.forEach((entry, i) => {
    for (const m of lower.matchAll(new RegExp(entry.pattern.source, 'g'))) {
      const start = m.index ?? 0;
      candidates.push({ entry: i, start, end: start + m[0].length, text: m[0] });
    }
  });
  candidates.sort((a, b) => b.end - b.start - (a.end - a.start) || a.entry - b.entry || a.start - b.start);
  const taken: Array<[number, number]> = [];
  const used = new Set<number>();
  const found: FoundConcept[] = [];
  for (const c of candidates) {
    if (used.has(c.entry) || taken.some(([a, b]) => c.start < b && a < c.end)) continue;
    used.add(c.entry);
    taken.push([c.start, c.end]);
    const entry = LEXICON[c.entry];
    found.push({ label: entry.label ?? c.text, family: entry.family, symbol: entry.symbol, weight: entry.weight ?? 1, index: c.start });
  }
  const seen = new Set<string>();
  return found
    .sort((a, b) => a.index - b.index)
    .filter((c) => (seen.has(c.label) ? false : (seen.add(c.label), true)));
}

const list = (items: string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const sentence = (parts: string[]) => {
  const text = parts.filter(Boolean).join(', ');
  const clipped = text.length > LIMITS.caption - 1 ? `${text.slice(0, LIMITS.caption - 2).replace(/[ ,]+\S*$/, '')}…` : text;
  return clipped ? `${clipped.charAt(0).toUpperCase()}${clipped.slice(1)}${clipped.endsWith('…') ? '' : '.'}` : '';
};

const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

/** "branches" → "branch", "streams" → "stream", "stars" → "star". */
const singular = (noun: string) => noun.replace(/(ch|sh|x)es$/, '$1').replace(/([^s])s$/, '$1');

/** The speaker's strongest content words that no recognised concept already covers. */
function strongWords(text: string, found: readonly FoundConcept[], max: number, strict = false): string[] {
  if (max <= 0) return [];
  const covered = (w: string) => found.some((c) => c.label.toLowerCase().includes(w) || w.includes(c.label.toLowerCase()));
  const words = keywords(text, max + 4).filter((w) => !covered(w));
  const strong = words.filter((w) => !isWeakKeyword(w));
  return (strong.length || strict ? strong : words).slice(0, max);
}

/** Ops under construction, with refs for elements this turn creates. */
class Plan {
  readonly ops: VisualOp[] = [];
  readonly caption: string[] = [];
  private n = 0;
  constructor(private readonly budget: number) {}
  get full() {
    return this.ops.length >= this.budget;
  }
  push(op: VisualOp): boolean {
    if (this.full) return false;
    this.ops.push(op);
    return true;
  }
  ref(prefix: string) {
    return `${prefix}${++this.n}`;
  }
}

function existing(scene: SceneGraph) {
  const els = scene.order.map((id) => scene.elements[id]).filter((e): e is SceneElement => !!e);
  const of = (role: SceneElement['role']) => els.filter((e) => e.role === role);
  const words = (v: string) => ` ${v.toLowerCase()} `;
  // An existing concept covers a new one when the new words sit inside it ("intelligence" in "human intelligence").
  const same = (existingConcept: string, fresh: string) => existingConcept === fresh || words(existingConcept).includes(words(fresh));
  const find = (label: string) => {
    const l = label.toLowerCase();
    return els.find((e) => e.role !== 'ground' && (same(e.concept.toLowerCase(), l) || (!!e.label && same(e.label.toLowerCase(), l))));
  };
  const connected = (a: string, b: string) => scene.connections.some((c) => (c.from === a && c.to === b) || (c.from === b && c.to === a));
  return {
    origin: of('origin')[0],
    spine: of('spine')[0],
    limbs: of('limb'),
    roots: of('foundation'),
    sun: of('sky').find((e) => e.motif === 'sun' || e.motif === 'moon'),
    canopy: of('canopy')[0],
    find,
    connected,
  };
}

export function interpretLocally(text: string, brief: CreativeBrief, scene: SceneGraph): Interpretation {
  const nouns = grammarFor(scene.metaphor).nouns;
  const mood = resolveMood(brief.mood);
  const has = existing(scene);
  const all = findConcepts(text);
  const known = all.filter((c) => has.find(c.label));
  const fresh = all.filter((c) => !has.find(c.label));
  const of = (family: ConceptFamily) => fresh.filter((c) => c.family === family);
  const plan = new Plan(LIMITS.opsPerTurn - 1);
  const used = new Set<FoundConcept>();
  const take = (c: FoundConcept | undefined) => (c ? (used.add(c), c) : undefined);

  let originRef: string | undefined = has.origin?.id;
  let spineRef: string | undefined = has.spine?.id;
  let sunRef: string | undefined = has.sun?.id;
  const newLimbs: string[] = [];
  const frontier = () => newLimbs[newLimbs.length - 1] ?? has.limbs[has.limbs.length - 1]?.id ?? spineRef ?? originRef;

  // 1. The seed: the first idea of the story, never drawn up front.
  if (!originRef) {
    const lead = [...of('spark'), ...of('source')].sort((a, b) => b.weight - a.weight || a.index - b.index)[0] ?? fresh[0];
    const concept = take(lead)?.label ?? (brief.theme.toLowerCase() || keywords(text, 1)[0] || 'a first idea');
    originRef = plan.ref('o');
    plan.push({ op: 'add', ref: originRef, role: 'origin', concept, label: concept });
    const sparks = of('spark').filter((c) => !used.has(c)).slice(0, 3);
    for (const s of sparks) {
      take(s);
      plan.push({ op: 'add', role: 'symbol', symbol: s.symbol ?? 'spark', concept: s.label, label: s.label, anchor: originRef });
    }
    plan.caption.push(`${article(nouns.origin)} ${nouns.origin} of ${concept}${sparks.length ? ` with ${list(sparks.map((s) => s.label))} beside it` : ''}`);
  }

  // 2. Sources of intelligence become roots, and so does whatever the speaker calls roots.
  // A closing line that names the source sums up; it does not plant new roots.
  const rooted = CUES.rooted.test(text) && !CUES.summary.test(text);
  const ROOTABLE: ConceptFamily[] = ['source', 'emotion', 'learning', 'purpose', 'spark', 'people'];
  const rootConcepts = (rooted ? fresh.filter((c) => ROOTABLE.includes(c.family)) : of('source')).filter((c) => !used.has(c)).slice(0, 4);
  const rootLabels = rootConcepts.map((c) => take(c)!.label);
  if (rooted && rootLabels.length < 3) rootLabels.push(...strongWords(text, all, 3 - rootLabels.length, true));
  for (const label of rootLabels) plan.push({ op: 'add', role: 'foundation', concept: label, label, anchor: originRef });
  if (rootLabels.length) plan.caption.push(`${nouns.foundation} of ${list(rootLabels)} spread out`);
  const sources = rootLabels;

  // 3. The amplifier: a sun whose light helps the main structure grow.
  let wantsLight = false;
  const sourcesNow = sources.length > 0;
  const amplifier = [...of('amplifier'), ...known.filter((c) => c.family === 'amplifier')][0];
  const growth = of('growth');
  if (amplifier || (CUES.light.test(text) && !has.sun)) {
    if (!sunRef) {
      const label = take(amplifier)?.label ?? 'light';
      sunRef = plan.ref('sun');
      plan.push({ op: 'add', ref: sunRef, role: 'sky', symbol: 'sun', concept: label, label });
      plan.caption.push(`the ${nouns.sky} of ${label} rises`);
    } else if (amplifier) take(amplifier);
    if (!spineRef) {
      const source = all.find((c) => c.family === 'source');
      const concept = source ? `amplified ${source.label.replace(/^human /, '')}` : take(growth[0])?.label ?? 'growth';
      spineRef = plan.ref('trunk');
      plan.push({ op: 'add', ref: spineRef, role: 'spine', concept, label: concept });
      plan.caption.push(`${article(nouns.spine)} ${nouns.spine} of ${concept} begins to grow`);
    } else if (!growth.length) {
      plan.push({ op: 'extend', target: spineRef, amount: 0.5 });
    }
    wantsLight = true;
  }

  // 4. Growth: the main structure grows and the story branches.
  const generic = growth.filter((c) => c.label === 'growth' && !used.has(c));
  generic.forEach(take);
  const growthLeft = growth.filter((c) => !used.has(c)).slice(0, 2);
  if (generic.length && spineRef && !growthLeft.length) plan.push({ op: 'extend', target: spineRef, amount: 0.6 });
  // Growth words in a line about roots describe the roots, not a trunk.
  if (growthLeft.length && !(sourcesNow && !spineRef)) {
    if (!spineRef) {
      const first = take(growthLeft.shift())!;
      spineRef = plan.ref('trunk');
      plan.push({ op: 'add', ref: spineRef, role: 'spine', concept: first.label, label: first.label });
      plan.caption.push(`${article(nouns.spine)} ${nouns.spine} of ${first.label} rises`);
    } else {
      plan.push({ op: 'extend', target: spineRef, amount: 0.6 });
    }
    for (const g of growthLeft) {
      take(g);
      const ref = plan.ref('l');
      if (plan.push({ op: 'add', ref, role: 'limb', concept: g.label, label: g.label })) newLimbs.push(ref);
    }
    if (growthLeft.length) plan.caption.push(`${nouns.limb} reach out: ${list(growthLeft.map((g) => g.label))}`);
    const ideas = fresh.find((c) => c.family === 'spark' && !used.has(c));
    if (ideas && newLimbs.length) {
      take(ideas);
      plan.push({ op: 'detail', target: newLimbs[0], symbol: 'leaf', count: 3, concept: ideas.label });
    }
  }

  // 5. People: each group brings its own branch, marked with its symbol.
  const people = of('people').filter((c) => !used.has(c)).slice(0, 3);
  if (people.length && !spineRef) {
    // No trunk yet: people gather around the seed instead of becoming a trunk themselves.
    for (const p of people) {
      take(p);
      plan.push({ op: 'add', role: 'symbol', symbol: p.symbol ?? 'figure', concept: p.label, label: p.label, anchor: originRef });
    }
    plan.caption.push(`${list(people.map((p) => p.label))} gather around it`);
  } else if (people.length) {
    for (const p of people) {
      take(p);
      const ref = plan.ref('p');
      if (!plan.push({ op: 'add', ref, role: 'limb', concept: p.label, label: p.label })) break;
      newLimbs.push(ref);
      plan.push({ op: 'add', role: 'symbol', symbol: p.symbol ?? 'figure', concept: p.label, anchor: ref });
    }
    plan.caption.push(`${nouns.limb} for ${list(people.map((p) => p.label))}`);
  }

  // The amplifier's light reaches the newest growth (once per pair).
  const lights = scene.connections.filter((c) => c.kind === 'light').length;
  if (wantsLight && sunRef && lights < 2) {
    const target = newLimbs[newLimbs.length - 1] ?? spineRef;
    if (target && !has.connected(sunRef, target)) plan.push({ op: 'connect', from: sunRef, to: target, kind: 'light', label: lights === 0 ? 'amplifies' : undefined });
  }

  // 6. Connections: where ideas meet, draw a vine.
  const connection = of('connection')[0] ?? known.find((c) => c.family === 'connection');
  const together = CUES.together.test(text);
  if (connection || together) {
    take(connection);
    const ends: string[] = [...newLimbs];
    for (const l of [...has.limbs].reverse()) if (ends.length < 3) ends.push(l.id);
    for (const l of has.limbs) if (!ends.includes(l.id)) ends.push(l.id);
    // One vine per turn, two when the speaker talks about connecting; never a web.
    const vines = scene.connections.filter((c) => c.kind === 'vine').length;
    const allowed = vines >= 4 ? 0 : connection ? 2 : 1;
    let made = 0;
    const pairs = new Set<string>();
    for (let i = 0; i < ends.length && made < allowed; i++) {
      for (let j = i + 1; j < ends.length && made < allowed; j++) {
        if (has.connected(ends[i], ends[j]) || pairs.has(ends[i]) || pairs.has(ends[j])) continue;
        pairs.add(ends[i]);
        pairs.add(ends[j]);
        plan.push({ op: 'connect', from: ends[i], to: ends[j], kind: 'vine', label: made === 0 ? connection?.label : undefined });
        made++;
      }
    }
    if (made) plan.caption.push(`vines connect them${connection ? ` (${connection.label})` : ''}`);
  }

  // 7. Collaboration: hands and figures on the main structure.
  const collab = of('collaboration').slice(0, 2);
  for (const c of collab) {
    take(c);
    plan.push({ op: 'add', role: 'symbol', symbol: c.symbol ?? 'hand', concept: c.label, label: c.label, anchor: spineRef ?? originRef });
  }
  if (collab.length) plan.caption.push(`${list(collab.map((c) => c.label))} ${collab.length === 1 && !/s$/.test(collab[0].label) ? 'joins' : 'join'} in`);

  // 8. Creation and possibility: leaves, blossoms and companions.
  const creation = of('creation');
  const possibility = of('possibility');
  const blooming = CUES.bloom.test(text) || possibility.length > 0;
  if (creation.length) {
    const host = frontier();
    if (blooming && host) {
      for (const c of creation.slice(0, 3)) {
        take(c);
        plan.push({ op: 'add', role: 'bloom', symbol: 'blossom', concept: c.label, label: c.label });
      }
      plan.caption.push(`${list(creation.slice(0, 3).map((c) => c.label))} blossom`);
    } else if (host) {
      const first = take(creation[0])!;
      for (const limb of [...newLimbs, ...has.limbs.map((l) => l.id)].slice(0, 3)) {
        plan.push({ op: 'detail', target: limb, symbol: 'leaf', count: 2, concept: first.label });
      }
      plan.push({ op: 'add', role: 'symbol', symbol: first.symbol ?? 'brush', concept: first.label, label: first.label, anchor: spineRef ?? host });
      const limbs = newLimbs.length + has.limbs.length;
      plan.caption.push(limbs ? `${nouns.detail} of ${first.label} fill the ${nouns.limb}` : `${first.label} takes shape`);
    }
  }
  const flying = possibility.filter((p) => p.symbol === 'bird' || p.symbol === 'butterfly').slice(0, 2);
  const objects = possibility.filter((p) => !flying.includes(p)).slice(0, 2);
  if (blooming && !creation.length && frontier()) {
    plan.push({ op: 'add', role: 'bloom', symbol: 'blossom', concept: possibility[0]?.label ?? 'blossoming' });
    plan.push({ op: 'add', role: 'bloom', symbol: 'bud', concept: possibility[0]?.label ?? 'blossoming' });
  }
  for (const p of flying) {
    take(p);
    plan.push({ op: 'add', role: 'companion', symbol: p.symbol, concept: p.label, label: p.label });
  }
  for (const p of objects) {
    take(p);
    if (p.symbol === 'butterfly' || p.symbol === 'bird') continue;
    plan.push({ op: 'add', role: 'companion', symbol: 'butterfly', concept: p.label, label: p.label });
  }
  if (flying.length || objects.length) plan.caption.push(`${list([...flying, ...objects].map((p) => p.label))} take flight`);

  // 9. Remaining sparks, challenges, warmth, purpose and learning.
  for (const s of of('spark').filter((c) => !used.has(c)).slice(0, 2)) {
    take(s);
    plan.push({ op: 'add', role: 'symbol', symbol: s.symbol ?? 'spark', concept: s.label, label: s.label, anchor: frontier() });
    plan.caption.push(`${s.label} spark${s.label.endsWith('s') ? '' : 's'} nearby`);
  }
  for (const c of of('challenge').filter((c) => !used.has(c)).slice(0, 1)) {
    take(c);
    if (c.symbol === 'cloud') plan.push({ op: 'add', role: 'sky', symbol: 'cloud', concept: c.label, label: c.label });
    else plan.push({ op: 'add', role: 'symbol', symbol: 'mountain', concept: c.label, label: c.label, anchor: frontier() });
    plan.caption.push(`${c.label} appears on the horizon`);
  }
  for (const c of [...of('emotion'), ...of('learning')].filter((c) => !used.has(c)).slice(0, 2)) {
    take(c);
    plan.push({ op: 'add', role: 'symbol', symbol: c.symbol ?? 'heart', concept: c.label, label: c.label, anchor: spineRef ?? originRef });
    plan.caption.push(`${c.label} takes its place`);
  }
  for (const c of of('purpose').filter((c) => !used.has(c)).slice(0, 1)) {
    take(c);
    if (spineRef) plan.push({ op: 'emphasise', target: spineRef, tone: 'glow' });
    plan.push({ op: 'add', role: 'symbol', symbol: 'eye', concept: c.label, label: c.label, anchor: spineRef ?? originRef });
    plan.caption.push(`${c.label} comes into focus`);
  }

  // 9b. Scaffold: a line that adds no structure still moves the picture one stage on,
  // so any talk grows seed → roots → trunk → branches → blossoms, in the speaker's words.
  const limbCount = has.limbs.length + newLimbs.length;
  const isStructural = (o: VisualOp) => o.op === 'extend' || (o.op === 'add' && ['foundation', 'spine', 'limb', 'bloom', 'canopy'].includes(o.role));
  const summingUp = CUES.summary.test(text);
  // Only for sparse lines: a rich line already moved the picture on.
  if (originRef && !plan.ops.some(isStructural) && plan.ops.length <= 3 && !summingUp) {
    const words = strongWords(text, all, 2, true);
    const theme = brief.theme.toLowerCase();
    const before = scene.turns.length;
    if (!has.roots.length && before >= 1 && words.length) {
      for (const w of words) plan.push({ op: 'add', role: 'foundation', concept: w, label: w, anchor: originRef });
      plan.caption.push(`${nouns.foundation} of ${list(words)} spread out`);
    } else if (!spineRef && has.roots.length && before >= 2) {
      const concept =
        words[0] ?? [...used].find((c) => ['creation', 'source', 'learning', 'purpose'].includes(c.family))?.label ?? strongWords(text, all, 1)[0] ?? (theme || 'growth');
      spineRef = plan.ref('t');
      plan.push({ op: 'add', ref: spineRef, role: 'spine', concept, label: concept });
      plan.caption.push(`${article(nouns.spine)} ${nouns.spine} of ${concept} rises`);
    } else if (spineRef && limbCount < 7 && words.length) {
      const ref = plan.ref('b');
      plan.push({ op: 'add', ref, role: 'limb', concept: words[0], label: words[0], anchor: limbCount >= 4 ? frontier() : undefined });
      newLimbs.push(ref);
      plan.push({ op: 'detail', target: ref, symbol: 'leaf', count: 2, concept: words[0] });
      plan.caption.push(`${article(nouns.limb)} ${singular(nouns.limb)} of ${words[0]} reaches out`);
    } else if (limbCount >= 3 && words.length) {
      plan.push({ op: 'add', role: 'bloom', symbol: 'blossom', concept: words[0], label: words[0] });
      plan.caption.push(`${words[0]} blossoms`);
    }
  }

  // 10. Summing up: the canopy embraces everything, and the essentials glow.
  const summing = scene.turns.length >= 3 && (CUES.summary.test(text) || (CUES.whole.test(text) && limbCount >= 3));
  if (summing) {
    const named = text.match(/tree of [a-z]+/i)?.[0]?.toLowerCase();
    const whole = named || brief.theme.toLowerCase() || brief.title.toLowerCase();
    plan.push({ op: 'add', role: 'canopy', concept: whole || 'the whole story', label: whole || undefined });
    plan.caption.push(whole ? `the ${nouns.canopy} of ${named ? `the ${named}` : whole} embraces the whole story` : `the ${nouns.canopy} embraces the whole story`);
  }
  const glow = known.filter((c) => !used.has(c)).slice(0, summing ? 3 : 2);
  for (const c of glow) {
    const el = has.find(c.label);
    if (el) plan.push({ op: 'emphasise', target: el.id, tone: 'glow' });
  }
  if (glow.length && !summing) plan.caption.push(`${list(glow.map((c) => c.label))} glow${glow.length === 1 ? 's' : ''} again`);

  // 11. The mood: a curious, playful brief adds a few sparks of its own.
  if (mood.sparkle >= 0.7 && all.some((c) => c.family === 'spark' || c.family === 'possibility') && newLimbs.length) {
    plan.push({ op: 'detail', target: newLimbs[newLimbs.length - 1], symbol: 'spark', count: 2 });
  }

  // 12. Nothing recognised: still respond, with the speaker's own words.
  if (plan.ops.length === 0) {
    const [word] = keywords(text, 1);
    const concept = word ?? 'a passing thought';
    if (!originRef) plan.push({ op: 'add', role: 'origin', concept, label: concept });
    else if (CUES.rooted.test(text)) plan.push({ op: 'add', role: 'foundation', concept, label: concept, anchor: originRef });
    else if (has.limbs.length || spineRef) {
      plan.push({ op: 'add', role: 'symbol', symbol: 'spark', concept, label: concept, anchor: frontier() });
      plan.push({ op: 'detail', target: frontier()!, symbol: 'leaf', count: 2, concept });
    } else plan.push({ op: 'add', role: 'symbol', symbol: 'spark', concept, label: concept, anchor: originRef });
    plan.caption.push(`${concept} finds a small place in the picture`);
  }

  return {
    caption: sentence(plan.caption),
    themes: all.map((c) => c.label).slice(0, LIMITS.themes),
    ops: plan.ops,
  };
}
