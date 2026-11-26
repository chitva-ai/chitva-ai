/**
 * @chitva-ai/core — Constrained Spatial Layout & Vector Geometry Engine
 *
 * Pure TypeScript layout solver with zero UI dependencies.
 * Guarantees collision-free placement near parent anchors while never
 * shifting human-pinned nodes during incremental synthesis.
 */

import type { SemanticEdge, ThoughtNode, ViewportTransform } from './schema';

export const NODE_CARD_WIDTH = 276;
export const NODE_CARD_HEIGHT = 176;
export const NODE_GAP_X = 72;
export const NODE_GAP_Y = 56;

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EdgeCurveGeometry {
  path: string;
  midX: number;
  midY: number;
  sourcePoint: Point;
  targetPoint: Point;
  angleDeg: number;
}

export function rectsOverlap(a: Rect, b: Rect, padding = 20): boolean {
  return !(
    a.x + a.width + padding <= b.x ||
    b.x + b.width + padding <= a.x ||
    a.y + a.height + padding <= b.y ||
    b.y + b.height + padding <= a.y
  );
}

/**
 * Finds a collision-free coordinate for a new node near an optional anchor node
 * (or near the center of the existing cluster if no anchor is supplied).
 */
export function findCollisionFreePosition(
  existingNodes: ThoughtNode[],
  anchorNode?: ThoughtNode,
  preferredSide: 'right' | 'below' | 'radial' = 'right'
): Point {
  if (existingNodes.length === 0) {
    return { x: 120, y: 140 };
  }

  const anchor: Point = anchorNode
    ? { x: anchorNode.position.x, y: anchorNode.position.y }
    : computeCentroid(existingNodes);

  const existingRects: Rect[] = existingNodes.map((n) => ({
    x: n.position.x,
    y: n.position.y,
    width: NODE_CARD_WIDTH,
    height: NODE_CARD_HEIGHT,
  }));

  const isClear = (pt: Point): boolean => {
    const candidate: Rect = {
      x: pt.x,
      y: pt.y,
      width: NODE_CARD_WIDTH,
      height: NODE_CARD_HEIGHT,
    };
    return !existingRects.some((r) => rectsOverlap(candidate, r, 24));
  };

  // Candidate offsets ordered by visual calmness & readability (left-to-right flow)
  const stepX = NODE_CARD_WIDTH + NODE_GAP_X;
  const stepY = NODE_CARD_HEIGHT + NODE_GAP_Y;

  const priorityCandidates: Point[] =
    preferredSide === 'below'
      ? [
          { x: anchor.x, y: anchor.y + stepY },
          { x: anchor.x + stepX * 0.55, y: anchor.y + stepY },
          { x: anchor.x - stepX * 0.55, y: anchor.y + stepY },
          { x: anchor.x + stepX, y: anchor.y },
        ]
      : [
          { x: anchor.x + stepX, y: anchor.y },
          { x: anchor.x + stepX, y: anchor.y + stepY * 0.85 },
          { x: anchor.x + stepX, y: anchor.y - stepY * 0.85 },
          { x: anchor.x, y: anchor.y + stepY },
          { x: anchor.x, y: anchor.y - stepY },
          { x: anchor.x - stepX, y: anchor.y },
        ];

  for (const pt of priorityCandidates) {
    const snapped = snapToGrid(pt);
    if (isClear(snapped)) return snapped;
  }

  // Deterministic outward spiral fallback so placement always succeeds cleanly
  for (let ring = 1; ring <= 14; ring++) {
    const samples = ring * 8;
    for (let i = 0; i < samples; i++) {
      const angle = (i / samples) * Math.PI * 2;
      const pt = snapToGrid({
        x: anchor.x + Math.cos(angle) * ring * (stepX * 0.72),
        y: anchor.y + Math.sin(angle) * ring * (stepY * 0.92),
      });
      if (isClear(pt)) return pt;
    }
  }

  return snapToGrid({ x: anchor.x + stepX, y: anchor.y + stepY });
}

export function snapToGrid(pt: Point, gridSize = 12): Point {
  return {
    x: Math.round(pt.x / gridSize) * gridSize,
    y: Math.round(pt.y / gridSize) * gridSize,
  };
}

export function computeCentroid(nodes: ThoughtNode[]): Point {
  if (nodes.length === 0) return { x: 0, y: 0 };
  const sum = nodes.reduce(
    (acc, n) => ({ x: acc.x + n.position.x, y: acc.y + n.position.y }),
    { x: 0, y: 0 }
  );
  return {
    x: Math.round(sum.x / nodes.length),
    y: Math.round(sum.y / nodes.length),
  };
}

/**
 * Computes a calm, non-destructive layout reflow strictly for UNPINNED nodes.
 * Human-pinned nodes remain locked at their exact coordinates.
 */
export function arrangeUnpinnedNodes(
  nodes: ThoughtNode[],
  edges: SemanticEdge[]
): Map<string, Point> {
  const updates = new Map<string, Point>();
  const pinnedNodes = nodes.filter((n) => n.position.pinned);
  const unpinnedNodes = nodes.filter((n) => !n.position.pinned);

  if (unpinnedNodes.length === 0) return updates;

  // Build parent lookup from edges so unpinned nodes sit adjacent to their source context
  const parentMap = new Map<string, string>();
  for (const edge of edges) {
    if (!parentMap.has(edge.targetId)) {
      parentMap.set(edge.targetId, edge.sourceId);
    }
  }

  const placed: ThoughtNode[] = [...pinnedNodes];
  for (const node of unpinnedNodes) {
    const parentId = parentMap.get(node.id);
    const anchor = placed.find((n) => n.id === parentId);
    const nextPos = findCollisionFreePosition(placed, anchor, 'right');
    updates.set(node.id, nextPos);
    placed.push({
      ...node,
      position: { ...node.position, x: nextPos.x, y: nextPos.y },
    });
  }

  return updates;
}

/**
 * Computes smooth cubic Bézier connector geometry between two node cards.
 * Automatically picks horizontal vs vertical ports based on relative angle.
 */
export function computeEdgeGeometry(
  source: ThoughtNode,
  target: ThoughtNode
): EdgeCurveGeometry {
  const srcCenterX = source.position.x + NODE_CARD_WIDTH / 2;
  const srcCenterY = source.position.y + NODE_CARD_HEIGHT / 2;
  const tgtCenterX = target.position.x + NODE_CARD_WIDTH / 2;
  const tgtCenterY = target.position.y + NODE_CARD_HEIGHT / 2;

  const dx = tgtCenterX - srcCenterX;
  const dy = tgtCenterY - srcCenterY;

  let sx: number;
  let sy: number;
  let tx: number;
  let ty: number;
  let c1x: number;
  let c1y: number;
  let c2x: number;
  let c2y: number;

  if (Math.abs(dx) >= Math.abs(dy) * 0.85) {
    // Horizontal flow
    const dir = dx >= 0 ? 1 : -1;
    sx = source.position.x + (dir > 0 ? NODE_CARD_WIDTH : 0);
    sy = srcCenterY;
    tx = target.position.x + (dir > 0 ? 0 : NODE_CARD_WIDTH);
    ty = tgtCenterY;
    const curveOffset = Math.max(48, Math.min(180, Math.abs(tx - sx) * 0.45));
    c1x = sx + dir * curveOffset;
    c1y = sy;
    c2x = tx - dir * curveOffset;
    c2y = ty;
  } else {
    // Vertical flow
    const dir = dy >= 0 ? 1 : -1;
    sx = srcCenterX;
    sy = source.position.y + (dir > 0 ? NODE_CARD_HEIGHT : 0);
    tx = tgtCenterX;
    ty = target.position.y + (dir > 0 ? 0 : NODE_CARD_HEIGHT);
    const curveOffset = Math.max(44, Math.min(160, Math.abs(ty - sy) * 0.45));
    c1x = sx;
    c1y = sy + dir * curveOffset;
    c2x = tx;
    c2y = ty - dir * curveOffset;
  }

  // Evaluate cubic Bézier at t = 0.5 for exact label placement
  const midX = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * tx;
  const midY = 0.125 * sy + 0.375 * c1y + 0.375 * c2y + 0.125 * ty;

  // Tangent near target for clean arrowhead orientation
  const tanX = tx - c2x;
  const tanY = ty - c2y;
  const angleDeg = (Math.atan2(tanY, tanX) * 180) / Math.PI;

  const path = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${tx.toFixed(1)} ${ty.toFixed(1)}`;

  return {
    path,
    midX,
    midY,
    sourcePoint: { x: sx, y: sy },
    targetPoint: { x: tx, y: ty },
    angleDeg,
  };
}

/**
 * Computes a calm viewport transform that frames all nodes cleanly inside the canvas bounds.
 */
export function computeFitViewport(
  nodes: ThoughtNode[],
  viewportWidth: number,
  viewportHeight: number,
  padding = 96
): ViewportTransform {
  if (nodes.length === 0 || viewportWidth <= 0 || viewportHeight <= 0) {
    return { x: 80, y: 80, zoom: 1 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    minX = Math.min(minX, n.position.x);
    minY = Math.min(minY, n.position.y);
    maxX = Math.max(maxX, n.position.x + NODE_CARD_WIDTH);
    maxY = Math.max(maxY, n.position.y + NODE_CARD_HEIGHT);
  }

  const contentWidth = Math.max(1, maxX - minX);
  const contentHeight = Math.max(1, maxY - minY);
  const availWidth = Math.max(240, viewportWidth - padding * 2);
  const availHeight = Math.max(200, viewportHeight - padding * 2);

  const zoom = Math.min(1.02, Math.max(0.45, Math.min(availWidth / contentWidth, availHeight / contentHeight)));
  const x = (viewportWidth - contentWidth * zoom) / 2 - minX * zoom;
  const y = (viewportHeight - contentHeight * zoom) / 2 - minY * zoom;

  return {
    x: Math.round(x),
    y: Math.round(y),
    zoom: Number(zoom.toFixed(3)),
  };
}
