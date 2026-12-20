/**
 * Camera maths for the stage: a world point at the centre of the free area of
 * the viewport (between the floating header and input dock) and a scale in
 * screen pixels per world unit.
 */

import type { Bounds } from '../../packages/stage';

export interface Camera {
  x: number;
  y: number;
  scale: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const MIN_SCALE = 0.08;
export const MAX_SCALE = 4;
/** Fit never zooms in past this, so a lone seed does not fill the screen. */
const FIT_MAX_SCALE = 1.1;
/** The smallest world area a fit frames, so early drawings keep room to grow. */
const MIN_FRAME = { width: 1100, height: 820 };
/** On a phone the same rule would leave a seed a few pixels wide, so frame less. */
const COMPACT_FRAME = { width: 620, height: 760 };
const COMPACT_BELOW = 560;
/** Where an empty stage looks: just above the ground line. */
const EMPTY_FRAME: Bounds = { minX: -550, maxX: 550, minY: -620, maxY: 200 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The camera that frames `bounds` inside the viewport minus its insets. */
export function fitCamera(bounds: Bounds, viewport: Viewport, insets: Insets): Camera {
  const b = Number.isFinite(bounds.minX) && bounds.maxX > bounds.minX ? bounds : EMPTY_FRAME;
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  const freeW = Math.max(120, viewport.width - insets.left - insets.right);
  const freeH = Math.max(120, viewport.height - insets.top - insets.bottom);
  const frame = freeW < COMPACT_BELOW ? COMPACT_FRAME : MIN_FRAME;
  const w = Math.max(frame.width, b.maxX - b.minX);
  const h = Math.max(frame.height, b.maxY - b.minY);
  const scale = clamp(Math.min(freeW / w, freeH / h), MIN_SCALE, FIT_MAX_SCALE);
  // Shift so the frame centres in the free area, not the whole viewport.
  const dx = (insets.left - insets.right) / 2 / scale;
  const dy = (insets.top - insets.bottom) / 2 / scale;
  return { x: cx - dx, y: cy - dy, scale };
}

export function viewBox(cam: Camera, viewport: Viewport): string {
  const w = viewport.width / cam.scale;
  const h = viewport.height / cam.scale;
  return `${cam.x - w / 2} ${cam.y - h / 2} ${w} ${h}`;
}

/** Zooms by `factor`, keeping the world point under the screen point `at` still. */
export function zoomAt(cam: Camera, factor: number, at: { x: number; y: number }, viewport: Viewport): Camera {
  const scale = clamp(cam.scale * factor, MIN_SCALE, MAX_SCALE);
  const wx = cam.x + (at.x - viewport.width / 2) / cam.scale;
  const wy = cam.y + (at.y - viewport.height / 2) / cam.scale;
  return { x: wx - (at.x - viewport.width / 2) / scale, y: wy - (at.y - viewport.height / 2) / scale, scale };
}

export function panBy(cam: Camera, dxScreen: number, dyScreen: number): Camera {
  return { ...cam, x: cam.x - dxScreen / cam.scale, y: cam.y - dyScreen / cam.scale };
}

export function lerpCamera(a: Camera, b: Camera, t: number): Camera {
  // Interpolate scale in log space so zooming feels even.
  const scale = Math.exp(Math.log(a.scale) + (Math.log(b.scale) - Math.log(a.scale)) * t);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, scale };
}
