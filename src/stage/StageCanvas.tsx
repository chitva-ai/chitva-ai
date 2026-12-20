/**
 * The stage canvas: an SVG renderer for the scene graph. It knows nothing
 * about interpretation; it draws whatever scene it is given, animating only
 * the marks that are new or have grown since the last scene.
 */

import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { sceneBounds, type SceneGraph, type StyleProfile } from '../../packages/stage';
import { DrawingAnimator, type DrawItem } from './animator';
import { fitCamera, lerpCamera, panBy, viewBox, zoomAt, type Camera, type Insets, type Viewport } from './camera';
import { SketchCache, collectMarks, drawOrder, paintOrder, type Mark } from './marks';

export interface StageCanvasHandle {
  fit(): void;
  zoom(factor: number): void;
  pan(dx: number, dy: number): void;
  /** Finish all pending drawing now. */
  flush(): void;
  svg(): SVGSVGElement | null;
}

interface StageCanvasProps {
  scene: SceneGraph;
  style: StyleProfile;
  motion: 'animate' | 'instant';
  paused: boolean;
  reducedMotion: boolean;
  insets: Insets;
  label: string;
  follow: boolean;
  onFollowChange(follow: boolean): void;
  onActivity(active: boolean): void;
}

const PEN_SPEED = 820;
const MAX_TURN_MS = 9000;
const CAMERA_MS = 1100;

export const StageCanvas = forwardRef<StageCanvasHandle, StageCanvasProps>(function StageCanvas(props, ref) {
  const { scene, style, motion, paused, reducedMotion, insets, label, follow } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const penRef = useRef<SVGCircleElement>(null);
  const callbacks = useRef(props);
  callbacks.current = props;

  /* ── marks ───────────────────────────────────────────────────────────── */

  const cacheRef = useRef<SketchCache | null>(null);
  if (!cacheRef.current || cacheRef.current.style !== style) cacheRef.current = new SketchCache(style);
  const cache = cacheRef.current;
  const marks = useMemo(() => collectMarks(scene, cache), [scene, cache]);
  const painted = useMemo(() => paintOrder(marks), [marks]);

  /* ── drawing ─────────────────────────────────────────────────────────── */

  const animatorRef = useRef<DrawingAnimator | null>(null);
  if (!animatorRef.current) {
    animatorRef.current = new DrawingAnimator({
      speed: PEN_SPEED,
      maxTurnMs: MAX_TURN_MS,
      onActivity: (active) => callbacks.current.onActivity(active),
    });
  }
  const animator = animatorRef.current;
  const drawn = useRef(new Map<string, string>());
  const mounted = useRef(false);

  useEffect(() => {
    animator.setPen(penRef.current);
    return () => animator.dispose();
  }, [animator]);

  useEffect(() => {
    animator.setTempo(style.tempo);
  }, [animator, style.tempo]);

  useEffect(() => {
    if (paused) animator.pause();
    else animator.resume();
  }, [animator, paused]);

  // Before paint: hide what is new and queue it for the pen; everything else is already drawn.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const nodes = new Map<string, SVGElement>();
    svg.querySelectorAll<SVGElement>('[data-k]').forEach((n) => nodes.set(n.dataset.k!, n));
    const instant = !mounted.current || motion === 'instant' || reducedMotion;
    mounted.current = true;
    const alive = new Set(marks.map((m) => m.key));
    for (const key of [...drawn.current.keys()]) if (!alive.has(key)) drawn.current.delete(key);
    if (instant) animator.flush();
    else animator.prune((key) => alive.has(key));

    const items: DrawItem[] = [];
    for (const m of drawOrder(marks)) {
      if (drawn.current.get(m.key) === m.sig) continue;
      drawn.current.set(m.key, m.sig);
      const node = nodes.get(m.key);
      if (!node || instant) continue;
      if (m.kind === 'stroke') {
        const from = Math.min(1, Math.max(0, m.stroke.growFrom ?? 0));
        if (from < 1) items.push({ type: 'stroke', key: m.key, node: node as SVGPathElement, from, length: m.stroke.length });
      } else {
        items.push({ type: 'fade', key: m.key, node, opacity: 1 });
      }
    }
    animator.enqueue(items);
  }, [marks, motion, reducedMotion, animator]);

  /* ── camera ──────────────────────────────────────────────────────────── */

  const camera = useRef<Camera>({ x: 0, y: -200, scale: 0.8 });
  const viewport = useRef<Viewport>({ width: 1, height: 1 });
  const tween = useRef(0);
  const followRef = useRef(follow);
  followRef.current = follow;

  const apply = useCallback(() => {
    svgRef.current?.setAttribute('viewBox', viewBox(camera.current, viewport.current));
  }, []);

  const moveTo = useCallback(
    (target: Camera, animate: boolean) => {
      cancelAnimationFrame(tween.current);
      if (!animate || reducedMotion) {
        camera.current = target;
        apply();
        return;
      }
      const from = camera.current;
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / CAMERA_MS);
        camera.current = lerpCamera(from, target, t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
        apply();
        if (t < 1) tween.current = requestAnimationFrame(step);
      };
      tween.current = requestAnimationFrame(step);
    },
    [apply, reducedMotion]
  );

  const insetsRef = useRef(insets);
  insetsRef.current = insets;
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const fitNow = useCallback(
    (animate: boolean) => moveTo(fitCamera(sceneBounds(sceneRef.current), viewport.current, insetsRef.current), animate),
    [moveTo]
  );

  // Follow the drawing as it grows (unless the presenter has taken the camera).
  const firstFit = useRef(true);
  useEffect(() => {
    if (firstFit.current) return;
    if (followRef.current) fitNow(motion === 'animate');
  }, [scene, motion, fitNow]);

  useEffect(() => {
    if (follow) fitNow(true);
  }, [follow, fitNow, insets]);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      viewport.current = { width: el.clientWidth || 1, height: el.clientHeight || 1 };
      if (firstFit.current || followRef.current) {
        fitNow(false);
        firstFit.current = false;
      } else apply();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [apply, fitNow]);

  useEffect(() => () => cancelAnimationFrame(tween.current), []);

  const takeCamera = useCallback(() => {
    cancelAnimationFrame(tween.current);
    if (followRef.current) callbacks.current.onFollowChange(false);
  }, []);

  // Wheel and trackpad pinch zoom around the pointer (non-passive, so the page does not scroll).
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      takeCamera();
      const rect = svg.getBoundingClientRect();
      const at = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > Math.abs(e.deltaX) * 1.5) {
        camera.current = zoomAt(camera.current, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), at, viewport.current);
      } else {
        camera.current = panBy(camera.current, -e.deltaX, -e.deltaY);
      }
      apply();
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [apply, takeCamera]);

  // One pointer pans; two (a touch pinch) zoom around their midpoint and pan with it.
  const drag = useRef<{ x: number; y: number; moved: boolean; id: number } | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; x: number; y: number } | null>(null);
  const pinchState = () => {
    const [a, b] = [...touches.current.values()];
    return { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.current.size === 2) {
      drag.current = null;
      takeCamera();
      pinch.current = pinchState();
      return;
    }
    if (touches.current.size === 1) drag.current = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && touches.current.size === 2) {
      const next = pinchState();
      const rect = e.currentTarget.getBoundingClientRect();
      const zoomed = zoomAt(camera.current, next.dist / pinch.current.dist, { x: next.x - rect.left, y: next.y - rect.top }, viewport.current);
      camera.current = panBy(zoomed, next.x - pinch.current.x, next.y - pinch.current.y);
      pinch.current = next;
      apply();
      return;
    }
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) takeCamera();
    d.moved = true;
    d.x = e.clientX;
    d.y = e.clientY;
    camera.current = panBy(camera.current, dx, dy);
    apply();
  };
  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    touches.current.delete(e.pointerId);
    if (drag.current?.id === e.pointerId) drag.current = null;
    if (touches.current.size < 2) pinch.current = null;
    // Lifting one finger of a pinch carries on as a pan from where the other one is.
    const [rest] = [...touches.current.entries()];
    if (rest && !drag.current) drag.current = { x: rest[1].x, y: rest[1].y, moved: true, id: rest[0] };
  };

  useImperativeHandle(
    ref,
    () => ({
      fit: () => {
        callbacks.current.onFollowChange(true);
        fitNow(true);
      },
      zoom: (factor: number) => {
        takeCamera();
        const v = viewport.current;
        moveTo(zoomAt(camera.current, factor, { x: v.width / 2, y: v.height / 2 }, v), true);
      },
      pan: (dx: number, dy: number) => {
        takeCamera();
        camera.current = panBy(camera.current, dx, dy);
        apply();
      },
      flush: () => animator.flush(),
      svg: () => svgRef.current,
    }),
    [animator, apply, fitNow, moveTo, takeCamera]
  );

  return (
    <div ref={containerRef} className="cv-stage-canvas">
      <svg
        ref={svgRef}
        role="img"
        aria-label={label}
        className="cv-stage-svg"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <g className={scene.reveal ? 'cv-stage-art is-revealed' : 'cv-stage-art'}>{painted.map(renderMark)}</g>
        <circle ref={penRef} className="cv-stage-pen" r={6} cx={0} cy={0} aria-hidden="true" />
      </svg>
    </div>
  );
});

function renderMark(m: Mark) {
  switch (m.kind) {
    case 'stroke':
      return (
        <path
          key={m.key}
          data-k={m.key}
          d={m.stroke.d}
          pathLength={1}
          className={`cv-stage-stroke cv-stage-s-${m.stroke.tone}`}
          strokeWidth={m.stroke.width}
          strokeOpacity={m.stroke.opacity}
        />
      );
    case 'wash':
      return <path key={m.key} data-k={m.key} d={m.wash.d} className={`cv-stage-wash cv-stage-f-${m.wash.tone}`} fillOpacity={m.wash.opacity} />;
    case 'label':
      return (
        <text
          key={m.key}
          data-k={m.key}
          x={m.label.x}
          y={m.label.y}
          fontSize={m.label.size}
          fontWeight={m.label.weight}
          textAnchor="middle"
          transform={`rotate(${m.label.rotation} ${m.label.x} ${m.label.y})`}
          className={`cv-stage-label cv-stage-f-${m.label.tone}`}
        >
          {m.label.text}
        </text>
      );
  }
}
