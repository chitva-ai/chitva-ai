/**
 * The stage: a full-screen canvas where the artwork dominates, with a slim
 * header (session, interpreter, controls), a narration caption, and one input.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  ArrowLeft,
  Crosshair,
  Download,
  ExternalLink,
  Maximize,
  Pause,
  Play,
  Plus,
  ScrollText,
  Send,
  Sparkles,
  Square,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button, IconButton, Kbd, Surface } from '../../packages/ui';
import { DEMO_BRIEF, DEMO_SCRIPT, resolveMood, styleProfile } from '../../packages/stage';
import { StageCanvas, type StageCanvasHandle } from './StageCanvas';
import { exportStagePng } from './exportImage';
import { FEEDBACK_URL } from './feedback';
import { lastTurn, type StageControls, type StageSession } from './useStageSession';

interface StageViewProps {
  session: StageSession;
  controls: StageControls;
  onNewSession(): void;
}

const TYPE_MS = 26;
const AUTOPLAY_GAP_MS = 1400;

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return matches;
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable);

export function StageView({ session, controls, onNewSession }: StageViewProps) {
  const { brief, scene, phase, thinking, queue, mode, ai, notice } = session;
  const canvas = useRef<StageCanvasHandle>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [input, setInput] = useState('');
  const [drawing, setDrawing] = useState(false);
  const [follow, setFollow] = useState(true);
  const [storyOpen, setStoryOpen] = useState(false);
  const [cartouche, setCartouche] = useState(Boolean(scene.reveal));
  const [autoplay, setAutoplay] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  // Matches the stylesheet's phone layout: two-row header, no side insets.
  const compact = useMediaQuery('(width < 40rem)');
  const style = useMemo(() => styleProfile(brief.style, resolveMood(brief.mood)), [brief.style, brief.mood]);
  const turn = lastTurn(scene);
  const turns = scene.turns.length;
  const paused = phase === 'paused';
  const isDemoBrief = brief.title === DEMO_BRIEF.title;
  const { submit, begin, pause, resume, undo, reveal, notify, dismissNotice } = controls;

  useEffect(() => {
    const previous = document.title;
    document.title = `${brief.title} · Live Art Stage · Chitváài`;
    return () => {
      document.title = previous;
    };
  }, [brief.title]);

  // The reveal title card appears with each reveal and steps aside for new drawing.
  const revealTurn = scene.reveal?.turn;
  useEffect(() => {
    if (revealTurn !== undefined) {
      setCartouche(true);
      setFollow(true);
    }
  }, [revealTurn, scene.reveal]);
  useEffect(() => {
    if (thinking) setCartouche(false);
  }, [thinking]);

  // Notices fade on their own.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(dismissNotice, 9000);
    return () => clearTimeout(t);
  }, [notice, dismissNotice]);

  const send = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      submit(text);
      setInput('');
    },
    [submit]
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAutoplay(null);
    send(input);
  };

  const onInputKey = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      setAutoplay(null);
      send(input);
    } else if (e.key === 'Escape') {
      e.currentTarget.blur();
    }
  };

  /* ── demo autoplay: types each line of the script, waits for the pen ───── */

  const idle = phase === 'live' && !thinking && queue.length === 0 && !drawing;
  useEffect(() => {
    if (autoplay === null || !idle) return;
    if (autoplay >= DEMO_SCRIPT.length) {
      const t = setTimeout(() => {
        setAutoplay(null);
        if (!scene.reveal) reveal();
      }, AUTOPLAY_GAP_MS);
      return () => clearTimeout(t);
    }
    const line = DEMO_SCRIPT[autoplay];
    let i = 0;
    let typing: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(
      () => {
        typing = setInterval(() => {
          i = Math.min(line.length, i + 2);
          setInput(line.slice(0, i));
          if (i >= line.length) {
            clearInterval(typing);
            send(line);
            setAutoplay((n) => (n === null ? null : n + 1));
          }
        }, reducedMotion ? 0 : TYPE_MS);
      },
      autoplay === 0 ? 300 : AUTOPLAY_GAP_MS
    );
    return () => {
      clearTimeout(start);
      if (typing) clearInterval(typing);
    };
  }, [autoplay, idle, reducedMotion, send, reveal, scene.reveal]);

  const startDemo = () => {
    if (phase !== 'live') begin();
    setInput('');
    setAutoplay(Math.min(turns, DEMO_SCRIPT.length));
  };

  /* ── actions ─────────────────────────────────────────────────────────── */

  const togglePause = useCallback(() => {
    if (phase === 'live') pause();
    else if (phase === 'paused') resume();
    else begin();
  }, [phase, pause, resume, begin]);

  const doExport = useCallback(async () => {
    const svg = canvas.current?.svg();
    if (!svg) return;
    canvas.current?.flush();
    setExporting(true);
    try {
      await exportStagePng(svg, scene, brief);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'The image could not be exported in this browser.');
    } finally {
      setExporting(false);
    }
  }, [scene, brief, notify]);

  const newSession = useCallback(() => {
    if (turns > 0 && !window.confirm('Start a new session? This artwork will be cleared (export it first to keep it).')) return;
    setAutoplay(null);
    onNewSession();
  }, [turns, onNewSession]);

  // Stage-wide keyboard shortcuts (not while typing, except Escape).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.altKey) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if (mod) return;
      const step = 80;
      switch (e.key) {
        case ' ':
          e.preventDefault();
          togglePause();
          break;
        case '/':
        case 'i':
          e.preventDefault();
          inputRef.current?.focus();
          break;
        case '+':
        case '=':
          canvas.current?.zoom(1.25);
          break;
        case '-':
          canvas.current?.zoom(0.8);
          break;
        case '0':
          canvas.current?.fit();
          break;
        case 'ArrowLeft':
          canvas.current?.pan(step, 0);
          break;
        case 'ArrowRight':
          canvas.current?.pan(-step, 0);
          break;
        case 'ArrowUp':
          canvas.current?.pan(0, step);
          break;
        case 'ArrowDown':
          canvas.current?.pan(0, -step);
          break;
        case 's':
          setStoryOpen((v) => !v);
          break;
        case 'r':
          if (turns > 0) reveal();
          break;
        case 'Escape':
          setStoryOpen(false);
          setCartouche(false);
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, reveal, togglePause, turns]);

  /* ── status ──────────────────────────────────────────────────────────── */

  const status = thinking
    ? { text: 'Interpreting…', dot: 'cv-stage-dot--ai cv-stage-dot--pulse' }
    : drawing && !paused
      ? { text: 'Drawing…', dot: 'cv-stage-dot--ai cv-stage-dot--pulse' }
      : paused
        ? { text: queue.length ? `Paused · ${queue.length} waiting` : 'Paused', dot: 'cv-stage-dot--paused' }
        : phase === 'ready'
          ? { text: 'Ready', dot: '' }
          : { text: queue.length ? `${queue.length} waiting` : 'Live', dot: 'cv-stage-dot--live' };

  const interpreter =
    mode === 'demo'
      ? { text: 'Demo interpreter', title: 'Deterministic, offline interpretation', ai: false }
      : ai === 'unavailable'
        ? { text: 'Demo (Gemini off)', title: 'Gemini is unavailable on this server, so the demo interpreter draws', ai: false }
        : { text: session.lastSource === 'demo' ? 'Gemini · fell back' : 'Gemini', title: 'Gemini interprets each line; the demo interpreter steps in if it is unavailable', ai: true };

  const showCartouche = cartouche && Boolean(scene.reveal);
  // The camera frames the artwork in the space the floating chrome leaves free.
  const insets = useMemo(
    () =>
      compact
        ? { top: showCartouche ? 250 : 116, bottom: 176, left: 12, right: 12 }
        : { top: showCartouche ? 270 : 84, bottom: 190, left: 32, right: storyOpen ? 380 : 80 },
    [compact, storyOpen, showCartouche]
  );
  const label = `${brief.title}: a hand-drawn ${scene.metaphor} artwork with ${scene.order.length - 1} elements after ${turns} ${turns === 1 ? 'line' : 'lines'}.`;

  return (
    <main className="cv-stage" aria-label="Live Art Stage">
      <StageCanvas
        ref={canvas}
        scene={scene}
        style={style}
        motion={session.motion}
        paused={paused}
        reducedMotion={reducedMotion}
        insets={insets}
        label={label}
        follow={follow}
        onFollowChange={setFollow}
        onActivity={setDrawing}
      />

      <header className="cv-stage-header">
        <a className="cv-icon-button" href="/" aria-label="Back to the map" title="Back to the map">
          <ArrowLeft size={16} aria-hidden="true" />
        </a>
        <Surface className="cv-stage-titlebox">
          <div style={{ minInlineSize: 0 }}>
            <div className="cv-stage-eyebrow">Live Art Stage</div>
            <h1 className="cv-stage-title">{brief.title}</h1>
            <div className="cv-stage-subtitle">{[brief.theme, brief.metaphor].filter(Boolean).join(' · ')}</div>
          </div>
        </Surface>
        <div className="cv-stage-spacer" />
        <span className="cv-stage-chip cv-stage-chip--wide" title={interpreter.title}>
          <span className={`cv-stage-dot ${interpreter.ai ? 'cv-stage-dot--ai' : ''}`} aria-hidden="true" />
          {interpreter.text}
        </span>
        <span className="cv-stage-chip" role="status" aria-live="polite">
          <span className={`cv-stage-dot ${status.dot}`} aria-hidden="true" />
          {status.text}
        </span>
        <Surface className="cv-stage-toolbar" role="toolbar" aria-label="Stage controls">
          <IconButton
            label={phase === 'live' ? 'Pause (Space)' : phase === 'paused' ? 'Resume (Space)' : 'Start (Space)'}
            icon={phase === 'live' ? <Pause /> : <Play />}
            onClick={togglePause}
          />
          <IconButton label="Undo (⌘Z)" icon={<Undo2 />} onClick={undo} disabled={session.past.length === 0} />
          <IconButton label="Story so far (S)" icon={<ScrollText />} pressed={storyOpen} onClick={() => setStoryOpen((v) => !v)} />
          <IconButton label="Reveal the artwork (R)" icon={<Sparkles />} onClick={reveal} disabled={turns === 0} />
          <IconButton label="Export image" icon={<Download />} onClick={doExport} disabled={turns === 0 || exporting} />
          <IconButton label="New session" icon={<Plus />} onClick={newSession} />
        </Surface>
      </header>

      {notice && (
        <Surface className="cv-stage-notice" role="status">
          <span>{notice.text}</span>
          <IconButton size="sm" label="Dismiss" icon={<X />} onClick={dismissNotice} showTooltip={false} />
        </Surface>
      )}

      {turns === 0 && !thinking && queue.length === 0 && (
        <div className="cv-stage-empty">
          <h2>The stage is set.</h2>
          <p>
            Type the first line of your talk. The artwork starts small, {scene.metaphor === 'tree' ? 'as a seed' : 'with a single mark'}, and grows with
            every line towards a {brief.metaphor.toLowerCase()}.
          </p>
          {isDemoBrief && (
            <Button variant="primary" icon={<Play />} onClick={startDemo}>
              Play the demo script
            </Button>
          )}
        </div>
      )}

      {showCartouche && scene.reveal && (
        <Surface className="cv-stage-cartouche">
          <span className="cv-stage-eyebrow">{brief.theme || 'Live Art Stage'}</span>
          <h2>{scene.reveal.title}</h2>
          {scene.reveal.message && <p>{scene.reveal.message}</p>}
          <div style={{ display: 'flex', gap: 'var(--space-2)', marginBlockStart: 'var(--space-2)' }}>
            <Button variant="primary" icon={<Download />} onClick={doExport} disabled={exporting}>
              Export image
            </Button>
            <Button variant="ghost" onClick={() => setCartouche(false)}>
              Keep drawing
            </Button>
          </div>
          <a className="cv-stage-link cv-stage-cartouche__feedback" href={FEEDBACK_URL} target="_blank" rel="noreferrer">
            How did it go? Share feedback <ExternalLink size={12} aria-hidden="true" />
            <span className="cv-stage-sr"> (opens GitHub Discussions in a new tab)</span>
          </a>
        </Surface>
      )}

      {storyOpen && (
        <Surface className="cv-stage-panel" role="region" aria-label="The story so far">
          <div className="cv-stage-panel__head">
            <span>The story so far</span>
            <IconButton size="sm" label="Close" icon={<X />} onClick={() => setStoryOpen(false)} showTooltip={false} />
          </div>
          <ol>
            {scene.turns.length === 0 && <li className="cv-stage-turn">Nothing drawn yet.</li>}
            {scene.turns.map((t) => (
              <li key={t.index} className="cv-stage-turn">
                <p className="cv-stage-turn__text">
                  {t.index}. {t.text}
                </p>
                <p className="cv-stage-turn__caption">{t.caption}</p>
                <div className="cv-stage-turn__meta">
                  <span>{t.source === 'ai' ? 'Gemini' : 'Demo interpreter'}</span>
                  <span>
                    {t.ops.length} {t.ops.length === 1 ? 'op' : 'ops'}
                  </span>
                  {t.dropped > 0 && <span>{t.dropped} skipped</span>}
                </div>
              </li>
            ))}
          </ol>
        </Surface>
      )}

      <Surface className="cv-stage-zoom" role="toolbar" aria-label="View">
        <IconButton size="sm" label="Zoom in (+)" icon={<ZoomIn />} onClick={() => canvas.current?.zoom(1.25)} />
        <IconButton size="sm" label="Zoom out (−)" icon={<ZoomOut />} onClick={() => canvas.current?.zoom(0.8)} />
        <IconButton size="sm" label="Fit the artwork (0)" icon={<Maximize />} onClick={() => canvas.current?.fit()} />
        {!follow && <IconButton size="sm" label="Follow the drawing" icon={<Crosshair />} onClick={() => canvas.current?.fit()} />}
      </Surface>

      <div className="cv-stage-dock">
        {turn && (
          <p className="cv-stage-caption" aria-live="polite">
            <span className="cv-stage-caption__source">{turn.source === 'ai' ? 'Gemini' : 'Demo'}</span>
            {turn.caption}
          </p>
        )}
        <form className="cv-surface cv-stage-input" onSubmit={onSubmit}>
          <label htmlFor="stage-input" className="cv-stage-sr">
            Next line of your talk
          </label>
          <textarea
            id="stage-input"
            ref={inputRef}
            rows={1}
            value={input}
            maxLength={1200}
            onChange={(e) => {
              setAutoplay(null);
              setInput(e.target.value);
            }}
            onKeyDown={onInputKey}
            placeholder={turns === 0 ? 'Say the first line of your talk…' : 'Say what comes next…'}
          />
          {autoplay !== null ? (
            <Button variant="secondary" icon={<Square />} onClick={() => setAutoplay(null)}>
              Stop demo
            </Button>
          ) : (
            isDemoBrief &&
            turns > 0 &&
            turns < DEMO_SCRIPT.length && (
              <Button variant="ghost" icon={<Play />} onClick={startDemo}>
                Continue demo
              </Button>
            )
          )}
          <Button type="submit" variant="accent" icon={<Send />} disabled={!input.trim()}>
            Draw
          </Button>
        </form>
        <div className="cv-stage-hints" aria-hidden="true">
          <span>
            <Kbd>Enter</Kbd> draw
          </span>
          <span>
            <Kbd>Space</Kbd> pause
          </span>
          <span>
            <Kbd>0</Kbd> fit
          </span>
          <span>
            <Kbd>S</Kbd> story
          </span>
          <span>
            <Kbd>R</Kbd> reveal
          </span>
          <span>
            <Kbd>⌘Z</Kbd> undo
          </span>
        </div>
      </div>
    </main>
  );
}
