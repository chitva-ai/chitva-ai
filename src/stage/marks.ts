/**
 * Flattens a scene into keyed marks (strokes, washes, lettering) for the SVG
 * renderer, and orders them twice: once for painting (layers) and once for
 * drawing (creation order, the way the pen moves). Pure, so it is tested
 * without a DOM.
 */

import {
  sketchConnection,
  sketchElement,
  sketchEmphasis,
  type SceneConnection,
  type SceneElement,
  type SceneGraph,
  type Sketch,
  type SketchLabel,
  type SketchStroke,
  type SketchWash,
  type StyleProfile,
} from '../../packages/stage';

export type MarkLayer = 'under' | 'main' | 'over' | 'text';

export type Mark =
  | { kind: 'stroke'; key: string; layer: MarkLayer; group: number; seq: number; sig: string; stroke: SketchStroke }
  | { kind: 'wash'; key: string; layer: MarkLayer; group: number; seq: number; sig: string; wash: SketchWash }
  | { kind: 'label'; key: string; layer: MarkLayer; group: number; seq: number; sig: string; label: SketchLabel };

/** Sketches are pure functions of immutable elements: cache them by identity. */
export class SketchCache {
  private elements = new WeakMap<SceneElement, Sketch>();
  private emphases = new WeakMap<SceneElement, Sketch | null>();
  private connections = new WeakMap<SceneConnection, Sketch>();
  constructor(readonly style: StyleProfile) {}

  element(el: SceneElement, metaphor: SceneGraph['metaphor']): Sketch {
    let s = this.elements.get(el);
    if (!s) this.elements.set(el, (s = sketchElement(el, this.style, metaphor)));
    return s;
  }

  emphasis(el: SceneElement): Sketch | null {
    if (!this.emphases.has(el)) this.emphases.set(el, sketchEmphasis(el, this.style));
    return this.emphases.get(el) ?? null;
  }

  connection(c: SceneConnection, metaphor: SceneGraph['metaphor']): Sketch {
    let s = this.connections.get(c);
    if (!s) this.connections.set(c, (s = sketchConnection(c, this.style, metaphor)));
    return s;
  }
}

/** Creation order: element and connection ids share one counter, so `el_7` was made before `cn_8`. */
export const creationIndex = (id: string) => Number(id.slice(id.indexOf('_') + 1)) || 0;
const EMPHASIS_OFFSET = 1_000_000;

function push(marks: Mark[], prefix: string, group: number, sketch: Sketch) {
  let seq = 0;
  for (const stroke of sketch.strokes) {
    marks.push({ kind: 'stroke', key: `${prefix}/${stroke.key}`, layer: stroke.layer, group, seq: seq++, sig: stroke.d, stroke });
  }
  for (const wash of sketch.washes) {
    marks.push({ kind: 'wash', key: `${prefix}/w:${wash.key}`, layer: wash.layer, group, seq: seq++, sig: wash.d, wash });
  }
  for (const label of sketch.labels) {
    marks.push({ kind: 'label', key: `${prefix}/t:${label.key}`, layer: 'text', group, seq: seq++, sig: `${label.text}@${label.x},${label.y}`, label });
  }
}

export function collectMarks(scene: SceneGraph, cache: SketchCache): Mark[] {
  const marks: Mark[] = [];
  for (const id of scene.order) {
    const el = scene.elements[id];
    if (!el) continue;
    push(marks, id, creationIndex(id), cache.element(el, scene.metaphor));
    const emph = cache.emphasis(el);
    // Each emphasis is its own mark set, so emphasising again draws a fresh highlight.
    if (emph) push(marks, `${id}/e${el.emphasis}`, EMPHASIS_OFFSET + creationIndex(id), emph);
  }
  for (const c of scene.connections) push(marks, c.id, creationIndex(c.id), cache.connection(c, scene.metaphor));
  return marks;
}

const LAYER_ORDER: Record<MarkLayer, number> = { under: 0, main: 1, over: 2, text: 3 };

/** Painter's order: layers, then creation order; within a group washes sit under strokes. */
export function paintOrder(marks: readonly Mark[]): Mark[] {
  return [...marks].sort(
    (a, b) =>
      LAYER_ORDER[a.layer] - LAYER_ORDER[b.layer] ||
      a.group - b.group ||
      (a.kind === 'wash' ? 0 : 1) - (b.kind === 'wash' ? 0 : 1) ||
      a.seq - b.seq
  );
}

/** The pen's order: by creation, each group's strokes first, then its washes and lettering. */
export function drawOrder(marks: readonly Mark[]): Mark[] {
  const rank = (m: Mark) => (m.kind === 'stroke' ? 0 : m.kind === 'wash' ? 1 : 2);
  return [...marks].sort((a, b) => a.group - b.group || rank(a) - rank(b) || a.seq - b.seq);
}
