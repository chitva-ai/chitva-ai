/**
 * The compact view of a scene an AI interpreter needs: what exists (ids,
 * roles, concepts), what was said recently, and how far the story has come.
 * No geometry: the model chooses meaning, the grammar chooses positions.
 *
 * Built in the browser, re-validated on the server (it is untrusted input).
 */

import { cleanText } from './validate';
import { LIMITS, METAPHORS, ROLES, type MetaphorId, type Role, type SceneGraph } from './schema';

export interface SceneSummaryElement {
  id: string;
  role: Role;
  motif: string;
  concept: string;
  label?: string;
}

export interface SceneSummary {
  metaphor: MetaphorId;
  turn: number;
  elements: SceneSummaryElement[];
  connections: Array<{ from: string; to: string; kind: string }>;
  recentCaptions: string[];
  recentInputs: string[];
  hasCanopy: boolean;
}

export const SUMMARY_LIMITS = { elements: 80, connections: 40, captions: 4, inputs: 3, input: 280 } as const;

export function summarizeScene(scene: SceneGraph): SceneSummary {
  const elements = scene.order
    .map((id) => scene.elements[id])
    .filter((e) => e && e.role !== 'ground')
    .slice(-SUMMARY_LIMITS.elements)
    .map((e) => ({ id: e.id, role: e.role, motif: e.motif, concept: e.concept, ...(e.label ? { label: e.label } : {}) }));
  return {
    metaphor: scene.metaphor,
    turn: scene.turns.length,
    elements,
    connections: scene.connections.slice(-SUMMARY_LIMITS.connections).map((c) => ({ from: c.from, to: c.to, kind: c.kind })),
    recentCaptions: scene.turns.slice(-SUMMARY_LIMITS.captions).map((t) => t.caption),
    recentInputs: scene.turns.slice(-SUMMARY_LIMITS.inputs).map((t) => t.text.slice(0, SUMMARY_LIMITS.input)),
    hasCanopy: scene.order.some((id) => scene.elements[id]?.role === 'canopy'),
  };
}

const ID = /^(el|cn)_\d{1,5}$/;
const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);

/** Server-side: rebuilds a summary from untrusted JSON, dropping anything malformed. */
export function sanitizeSceneSummary(raw: unknown): SceneSummary {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const list = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(-max) : []);
  const elements: SceneSummaryElement[] = [];
  for (const e of list(o.elements, SUMMARY_LIMITS.elements)) {
    if (!e || typeof e !== 'object') continue;
    const r = e as Record<string, unknown>;
    if (typeof r.id !== 'string' || !ID.test(r.id) || !isOneOf(ROLES, r.role)) continue;
    const concept = cleanText(r.concept, LIMITS.concept);
    if (!concept) continue;
    const label = cleanText(r.label, LIMITS.label);
    elements.push({ id: r.id, role: r.role, motif: cleanText(r.motif, 16) || 'spark', concept, ...(label ? { label } : {}) });
  }
  const ids = new Set(elements.map((e) => e.id));
  const connections = list(o.connections, SUMMARY_LIMITS.connections)
    .filter((c): c is Record<string, unknown> => !!c && typeof c === 'object')
    .filter((c) => typeof c.from === 'string' && typeof c.to === 'string' && ids.has(c.from) && ids.has(c.to))
    .map((c) => ({ from: c.from as string, to: c.to as string, kind: cleanText(c.kind, 8) || 'vine' }));
  const texts = (v: unknown, max: number, len: number) => list(v, max).map((t) => cleanText(t, len)).filter(Boolean);
  const turn = typeof o.turn === 'number' && Number.isFinite(o.turn) ? Math.max(0, Math.min(999, Math.floor(o.turn))) : 0;
  return {
    metaphor: isOneOf(METAPHORS, o.metaphor) ? o.metaphor : 'tree',
    turn,
    elements,
    connections,
    recentCaptions: texts(o.recentCaptions, SUMMARY_LIMITS.captions, LIMITS.caption),
    recentInputs: texts(o.recentInputs, SUMMARY_LIMITS.inputs, SUMMARY_LIMITS.input),
    hasCanopy: o.hasCanopy === true,
  };
}
