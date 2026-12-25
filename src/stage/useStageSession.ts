/**
 * Session state for the Live Art Stage: the brief, the persistent scene graph,
 * the input queue and the interpreter. Inputs are interpreted one at a time,
 * in order; while the stage is paused they wait in the queue.
 *
 * The scene graph is immutable, so undo keeps earlier scenes, and the whole
 * session persists to localStorage (restored scenes draw instantly).
 */

import { track } from '../../packages/analytics/events';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  LIMITS,
  applyInterpretation,
  createScene,
  normalizeBrief,
  revealScene,
  type CreativeBrief,
  type InterpreterMode,
  type SceneGraph,
  type StageTurn,
} from '../../packages/stage';
import { interpretInput, type AiAvailability } from './interpreter';

export const STAGE_STORAGE_KEY = 'chitva-ai-stage-v1';
/** About 1 MB: a 60-line talk saves ~100 KB; browsers allow ~5 MB per origin, shared with the map. */
const MAX_SAVED_CHARS = 1_000_000;
const UNDO_DEPTH = 30;

export type StagePhase = 'ready' | 'live' | 'paused';

export interface StageNotice {
  id: number;
  tone: 'info' | 'warn';
  text: string;
}

export interface StageSession {
  brief: CreativeBrief;
  scene: SceneGraph;
  mode: InterpreterMode;
  phase: StagePhase;
  /** How the canvas should show the latest scene change. */
  motion: 'animate' | 'instant';
  past: SceneGraph[];
  queue: string[];
  thinking: boolean;
  ai: AiAvailability;
  lastSource?: 'ai' | 'demo';
  notice?: StageNotice;
}

type Action =
  | { type: 'start'; brief: CreativeBrief; mode: InterpreterMode }
  | { type: 'close' }
  | { type: 'phase'; phase: StagePhase }
  | { type: 'submit'; text: string }
  | { type: 'take' }
  | { type: 'applied'; scene: SceneGraph; source: 'ai' | 'demo'; notice?: string; disableAi?: boolean; aiOk?: boolean }
  | { type: 'failed'; text: string }
  | { type: 'undo' }
  | { type: 'reveal' }
  | { type: 'mode'; mode: InterpreterMode }
  | { type: 'notify'; text: string }
  | { type: 'dismissNotice' }
  | { type: 'adopt'; brief: CreativeBrief; scene: SceneGraph; mode: InterpreterMode };

let noticeId = 0;
const notice = (text: string, tone: StageNotice['tone'] = 'info'): StageNotice => ({ id: ++noticeId, tone, text });

function reducer(state: StageSession | null, action: Action): StageSession | null {
  if (action.type === 'start') {
    return {
      brief: action.brief,
      scene: createScene(action.brief),
      mode: action.mode,
      phase: 'ready',
      motion: 'instant',
      past: [],
      queue: [],
      thinking: false,
      ai: 'unknown',
    };
  }
  if (action.type === 'close') return null;
  if (!state) return state;
  switch (action.type) {
    case 'adopt':
      // Another tab saved this session: follow it, so neither tab overwrites the other's work.
      return {
        ...state,
        brief: action.brief,
        scene: action.scene,
        mode: action.mode,
        past: [],
        motion: 'instant',
        notice: notice('This session changed in another tab, so this tab now shows the latest artwork.'),
      };
    case 'phase':
      return { ...state, phase: action.phase };
    case 'submit': {
      const text = action.text.trim().slice(0, LIMITS.inputText);
      if (!text) return state;
      // Typing the first line starts the session.
      return { ...state, queue: [...state.queue, text], phase: state.phase === 'ready' ? 'live' : state.phase };
    }
    case 'take':
      return { ...state, queue: state.queue.slice(1), thinking: true };
    case 'applied':
      return {
        ...state,
        scene: action.scene,
        past: [...state.past, state.scene].slice(-UNDO_DEPTH),
        motion: 'animate',
        thinking: false,
        lastSource: action.source,
        ai: action.disableAi ? 'unavailable' : action.aiOk ? 'available' : state.ai,
        notice: action.notice ? notice(action.notice, 'warn') : state.notice,
      };
    case 'failed':
      return { ...state, thinking: false, notice: notice(action.text, 'warn') };
    case 'undo': {
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;
      return { ...state, scene: previous, past: state.past.slice(0, -1), motion: 'instant', notice: notice('Undid the last change.') };
    }
    case 'reveal':
      return {
        ...state,
        scene: revealScene(state.scene, state.brief.title, state.brief.message || undefined),
        past: [...state.past, state.scene].slice(-UNDO_DEPTH),
        motion: 'animate',
      };
    case 'mode':
      return { ...state, mode: action.mode, ai: action.mode === 'auto' && state.ai === 'unavailable' ? 'unknown' : state.ai };
    case 'notify':
      return { ...state, notice: notice(action.text, 'warn') };
    case 'dismissNotice':
      return { ...state, notice: undefined };
  }
}

interface Persisted {
  v: 1;
  brief: CreativeBrief;
  scene: SceneGraph;
  mode: InterpreterMode;
}

function load(): StageSession | null {
  try {
    return parse(localStorage.getItem(STAGE_STORAGE_KEY));
  } catch {
    return null;
  }
}

function parse(raw: string | null): StageSession | null {
  try {
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<Persisted>;
    if (data.v !== 1 || !data.scene || data.scene.version !== 1 || !Array.isArray(data.scene.order)) return null;
    return {
      brief: normalizeBrief(data.brief),
      scene: data.scene,
      mode: data.mode === 'demo' ? 'demo' : 'auto',
      phase: data.scene.turns.length > 0 ? 'live' : 'ready',
      motion: 'instant',
      past: [],
      queue: [],
      thinking: false,
      ai: 'unknown',
    };
  } catch {
    return null;
  }
}

function save(state: StageSession | null) {
  try {
    if (!state) {
      localStorage.removeItem(STAGE_STORAGE_KEY);
      return;
    }
    const data: Persisted = { v: 1, brief: state.brief, scene: state.scene, mode: state.mode };
    const json = JSON.stringify(data);
    // Unchanged (for example, just adopted from another tab): nothing to write.
    if (localStorage.getItem(STAGE_STORAGE_KEY) === json) return;
    // This origin's storage is shared with the map. A very long session stops
    // being saved rather than crowd out the map's own save.
    if (json.length > MAX_SAVED_CHARS) {
      localStorage.removeItem(STAGE_STORAGE_KEY);
      return;
    }
    localStorage.setItem(STAGE_STORAGE_KEY, json);
  } catch {
    // Storage full or blocked: the session still works for this visit.
  }
}

export function useStageSession() {
  const [state, dispatch] = useReducer(reducer, null, load);
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => save(state), [state?.brief, state?.scene, state?.mode, state === null]);

  // Two stage tabs share one saved session: each follows the other's saves.
  // (A removal is ignored: the other tab started over, this one carries on.)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STAGE_STORAGE_KEY || !e.newValue) return;
      const next = parse(e.newValue);
      if (next) dispatch({ type: 'adopt', brief: next.brief, scene: next.scene, mode: next.mode });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // The interpreter loop: one input at a time, in order, only while live.
  useEffect(() => {
    if (!state || state.phase !== 'live' || state.thinking || state.queue.length === 0) return;
    const text = state.queue[0];
    dispatch({ type: 'take' });
    const { brief, scene, mode, ai } = state;
    const controller = new AbortController();
    interpretInput(text, brief, scene, mode, ai, controller.signal)
      .then((outcome) => {
        // Apply to the latest scene: an undo may have happened meanwhile.
        const current = latest.current?.scene ?? scene;
        const { scene: next } = applyInterpretation(current, outcome.interpretation, { text, source: outcome.source, at: Date.now() });
        dispatch({
          type: 'applied',
          scene: next,
          source: outcome.source,
          notice: outcome.fallback,
          disableAi: outcome.disableAi,
          aiOk: outcome.source === 'ai',
        });
      })
      .catch(() => dispatch({ type: 'failed', text: 'That line could not be drawn. Try rephrasing it.' }));
  }, [state?.phase, state?.thinking, state?.queue]);

  return {
    session: state,
    start: useCallback((brief: CreativeBrief, mode: InterpreterMode) => {
      dispatch({ type: 'start', brief: normalizeBrief(brief), mode });
      track('feature_use', { feature: 'stage_session' });
    }, []),
    close: useCallback(() => dispatch({ type: 'close' }), []),
    submit: useCallback((text: string) => dispatch({ type: 'submit', text }), []),
    begin: useCallback(() => dispatch({ type: 'phase', phase: 'live' }), []),
    pause: useCallback(() => dispatch({ type: 'phase', phase: 'paused' }), []),
    resume: useCallback(() => dispatch({ type: 'phase', phase: 'live' }), []),
    undo: useCallback(() => dispatch({ type: 'undo' }), []),
    reveal: useCallback(() => dispatch({ type: 'reveal' }), []),
    setMode: useCallback((mode: InterpreterMode) => dispatch({ type: 'mode', mode }), []),
    notify: useCallback((text: string) => dispatch({ type: 'notify', text }), []),
    dismissNotice: useCallback(() => dispatch({ type: 'dismissNotice' }), []),
  };
}

export type StageControls = ReturnType<typeof useStageSession>;

export const lastTurn = (scene: SceneGraph): StageTurn | undefined => scene.turns[scene.turns.length - 1];
