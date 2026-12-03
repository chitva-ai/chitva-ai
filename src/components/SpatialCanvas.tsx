import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  computeEdgeGeometry,
  EDGE_RELATION_LABELS,
  type NodeKind,
  type SemanticEdge,
  type ThoughtNode,
  type ViewportTransform,
} from '../../packages/core';
import { NodeCard } from './NodeCard';
import type { NodeFilter } from './TopBar';

interface SpatialCanvasProps {
  nodes: ThoughtNode[];
  edges: SemanticEdge[];
  viewport: ViewportTransform;
  onViewportChange: (next: ViewportTransform) => void;
  activeFilter: NodeFilter;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  highlightedNodeIds: Set<string>;
  recentNodeIds: Set<string>;
  previewNodeIds?: Set<string>;
  connectSourceId: string | null;
  connectMode: boolean;
  onSelectNode: (nodeId: string | null) => void;
  onSelectEdge: (edgeId: string | null) => void;
  onMoveNode: (nodeId: string, x: number, y: number) => void;
  onInlineUpdateTitle: (nodeId: string, title: string) => void;
  onAcceptDraft: (nodeId: string) => void;
  onDismissDraft: (nodeId: string) => void;
  onBranchChild: (nodeId: string) => void;
  onStartConnect: (nodeId: string) => void;
  onToggleParkingLot: (nodeId: string) => void;
  onCreateFirstNode: (kind: NodeKind) => void;
  onOpenDialogue: () => void;
  canvasContainerRef: React.RefObject<HTMLDivElement | null>;
}

function matchesFilter(node: ThoughtNode, filter: NodeFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'drafts') return node.authorship === 'ai_suggested';
  return node.kind === filter;
}

export function SpatialCanvas({
  nodes,
  edges,
  viewport,
  onViewportChange,
  activeFilter,
  selectedNodeId,
  selectedEdgeId,
  highlightedNodeIds,
  recentNodeIds,
  previewNodeIds,
  connectSourceId,
  connectMode,
  onSelectNode,
  onSelectEdge,
  onMoveNode,
  onInlineUpdateTitle,
  onAcceptDraft,
  onDismissDraft,
  onBranchChild,
  onStartConnect,
  onToggleParkingLot,
  onCreateFirstNode,
  onOpenDialogue,
  canvasContainerRef,
}: SpatialCanvasProps) {
  const [isPanning, setIsPanning] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [liveDragPositions, setLiveDragPositions] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const [recentEdgeIds, setRecentEdgeIds] = useState<Set<string>>(
    () => new Set()
  );
  const prefersReducedMotion = useReducedMotion();

  const knownEdgeIdsRef = useRef<Set<string>>(new Set(edges.map((e) => e.id)));
  const activeMapIdRef = useRef<string | null>(
    edges[0]?.mapId ?? nodes[0]?.mapId ?? null
  );
  const edgeTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const currentMapId = edges[0]?.mapId ?? nodes[0]?.mapId ?? null;
    if (
      activeMapIdRef.current !== null &&
      currentMapId !== null &&
      currentMapId !== activeMapIdRef.current
    ) {
      // Session switched: baseline without animating seeded edges
      activeMapIdRef.current = currentMapId;
      knownEdgeIdsRef.current = new Set(edges.map((e) => e.id));
      setRecentEdgeIds(new Set());
      return;
    }
    if (activeMapIdRef.current === null && currentMapId !== null) {
      activeMapIdRef.current = currentMapId;
    }

    const newlyAdded: string[] = [];
    for (const edge of edges) {
      if (!knownEdgeIdsRef.current.has(edge.id)) {
        newlyAdded.push(edge.id);
      }
    }

    knownEdgeIdsRef.current = new Set(edges.map((e) => e.id));

    if (newlyAdded.length > 0) {
      setRecentEdgeIds((prev) => {
        const next = new Set(prev);
        for (const id of newlyAdded) next.add(id);
        return next;
      });

      for (const id of newlyAdded) {
        const existingTimer = edgeTimersRef.current.get(id);
        if (existingTimer !== undefined) window.clearTimeout(existingTimer);
        const timer = window.setTimeout(() => {
          setRecentEdgeIds((prev) => {
            if (!prev.has(id)) return prev;
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
          edgeTimersRef.current.delete(id);
        }, 1350);
        edgeTimersRef.current.set(id, timer);
      }
    }
  }, [edges, nodes]);

  useEffect(() => {
    return () => {
      for (const timer of edgeTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      edgeTimersRef.current.clear();
    };
  }, []);

  const panOriginRef = useRef<{
    clientX: number;
    clientY: number;
    viewX: number;
    viewY: number;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Merge transient 60fps local drag coordinates with CRDT snapshot positions
  const renderedNodes = useMemo(() => {
    return nodes.map((n) => {
      const override = liveDragPositions[n.id];
      return override
        ? { ...n, position: { ...n.position, x: override.x, y: override.y } }
        : n;
    });
  }, [nodes, liveDragPositions]);

  const nodeMap = useMemo(
    () => new Map(renderedNodes.map((n) => [n.id, n])),
    [renderedNodes]
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow panning by dragging empty canvas background or Space + Drag or middle mouse
    if (e.button !== 0 && e.button !== 1) return;
    const isCardTarget = (e.target as HTMLElement).closest(
      '[data-testid^="thought-node-"], [data-edge-interactive="true"]'
    );
    if (isCardTarget && !spacePressed && e.button !== 1) return;

    if (!isCardTarget) {
      onSelectNode(null);
      onSelectEdge(null);
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsPanning(true);
    panOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      viewX: viewport.x,
      viewY: viewport.y,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = panOriginRef.current;
    if (!origin) return;
    const dx = e.clientX - origin.clientX;
    const dy = e.clientY - origin.clientY;
    onViewportChange({
      ...viewport,
      x: Math.round(origin.viewX + dx),
      y: Math.round(origin.viewY + dy),
    });
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panOriginRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    panOriginRef.current = null;
    setIsPanning(false);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const container = canvasContainerRef.current;
    if (!container) return;

    // Pinch-to-zoom or Ctrl/Meta+wheel zooms; regular wheel zooms calmly on canvas
    const rect = container.getBoundingClientRect();
    const pointerX = e.clientX - rect.left;
    const pointerY = e.clientY - rect.top;

    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) < 4) {
      const zoomFactor = e.deltaY < 0 ? 1.07 : 0.93;
      const nextZoom = Number(
        Math.min(1.8, Math.max(0.35, viewport.zoom * zoomFactor)).toFixed(3)
      );
      const worldX = (pointerX - viewport.x) / viewport.zoom;
      const worldY = (pointerY - viewport.y) / viewport.zoom;
      onViewportChange({
        zoom: nextZoom,
        x: Math.round(pointerX - worldX * nextZoom),
        y: Math.round(pointerY - worldY * nextZoom),
      });
    } else {
      onViewportChange({
        ...viewport,
        x: Math.round(viewport.x - e.deltaX),
        y: Math.round(viewport.y - e.deltaY),
      });
    }
  };

  const gridSpacing = 24 * viewport.zoom;

  return (
    <main
      ref={canvasContainerRef}
      data-testid="spatial-canvas"
      data-node-count={nodes.length}
      data-edge-count={edges.length}
      aria-label="Chitváài spatial conversation map"
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      onWheel={handleWheel}
      className={`relative flex-1 overflow-hidden ${
        isPanning
          ? 'cursor-grabbing'
          : spacePressed
            ? 'cursor-grab'
            : connectMode
              ? 'cursor-crosshair'
              : 'cursor-default'
      }`}
      style={{
        backgroundColor: 'var(--bg-canvas)',
        backgroundImage: `radial-gradient(circle, var(--canvas-dot) 1.4px, transparent 1.4px)`,
        backgroundSize: `${gridSpacing}px ${gridSpacing}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
      }}
    >
      {/* Empty Canvas Calm Onboarding State */}
      {nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
          <div
            className="pointer-events-auto max-w-md rounded-2xl border p-8 text-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              boxShadow: 'var(--shadow-floating)',
            }}
          >
            <h2
              className="font-display text-xl font-semibold tracking-[-0.015em]"
              style={{ color: 'var(--ink-primary)' }}
            >
              A calm space for living thought
            </h2>
            <p
              className="mt-2.5 text-sm leading-6"
              style={{ color: 'var(--ink-secondary)' }}
            >
              Speak or type into the live dialogue rail so Chitvá ài can map emerging
              concepts, decisions, and open questions—or place your first thought directly
              on the canvas.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onCreateFirstNode('concept')}
                className="rounded-lg px-4 py-2 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: 'var(--ink-primary)',
                  color: 'var(--on-ink)',
                }}
              >
                Place First Concept
              </button>
              <button
                type="button"
                onClick={onOpenDialogue}
                className="rounded-lg border px-4 py-2 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)]"
                style={{
                  borderColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary)',
                }}
              >
                Open Live Dialogue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connect Mode Quiet Banner */}
      {connectMode && (
        <div
          className="pointer-events-none absolute left-1/2 top-4 z-30 -translate-x-1/2 rounded-lg border px-3.5 py-1.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--ink-primary)',
            color: 'var(--ink-primary)',
            boxShadow: 'var(--shadow-floating)',
          }}
        >
          {connectSourceId
            ? 'Select a destination node to create a semantic connection'
            : 'Select a source node to start connecting'}
        </div>
      )}

      {/* World-Space Layer */}
      <div
        className="absolute left-0 top-0 h-0 w-0 origin-top-left"
        style={{
          transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
        }}
      >
        {/* SVG Cubic Bézier Vector Connectors */}
        <svg
          className="pointer-events-none overflow-visible"
          width="1"
          height="1"
          aria-hidden="true"
        >
          {edges.map((edge) => {
            const source = nodeMap.get(edge.sourceId);
            const target = nodeMap.get(edge.targetId);
            if (!source || !target) return null;

            const geom = computeEdgeGeometry(source, target);
            const isDraftEdge = edge.authorship === 'ai_suggested';
            const isTension = edge.relation === 'contradicts';
            const isEdgeSelected = selectedEdgeId === edge.id;
            const isNewEdge = recentEdgeIds.has(edge.id);
            const animateEntrance = isNewEdge && !prefersReducedMotion;
            const isEndpointDimmed =
              !matchesFilter(source, activeFilter) &&
              !matchesFilter(target, activeFilter);

            const isPreviewActive = (previewNodeIds?.size ?? 0) > 0;
            const isPreviewEdge =
              isPreviewActive &&
              (previewNodeIds!.has(edge.sourceId) ||
                previewNodeIds!.has(edge.targetId));

            const strokeColor =
              isNewEdge || isPreviewEdge
                ? 'var(--accent-primary)'
                : isEdgeSelected
                  ? isDraftEdge
                    ? 'var(--accent-primary)'
                    : 'var(--ink-primary)'
                  : isTension
                    ? 'var(--semantic-warning)'
                    : isDraftEdge
                      ? 'var(--accent-primary)'
                      : 'var(--ink-muted)';

            const labelText = edge.label || EDGE_RELATION_LABELS[edge.relation];

            return (
              <g
                key={edge.id}
                data-edge-interactive="true"
                data-edge-id={edge.id}
                data-edge-new={isNewEdge ? 'true' : undefined}
                className="chitva-edge-group"
                style={{
                  opacity: isEndpointDimmed
                    ? 0.2
                    : isPreviewActive && !isPreviewEdge
                      ? 0.35
                      : 1,
                }}
              >
                {/* Invisible generous hit area for clicking edges */}
                <path
                  d={geom.path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="pointer-events-auto cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectNode(null);
                    onSelectEdge(edge.id);
                  }}
                />

                {/* Subtle Terracotta arrival trace emphasizing newly created links */}
                {animateEntrance && (
                  <motion.path
                    d={geom.path}
                    fill="none"
                    stroke="var(--accent-primary)"
                    strokeWidth={4.5}
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0.42 }}
                    animate={{ pathLength: 1, opacity: [0.42, 0.24, 0] }}
                    transition={{
                      pathLength: {
                        duration: 0.42,
                        ease: [0.22, 1, 0.36, 1],
                      },
                      opacity: {
                        duration: 1.05,
                        times: [0, 0.45, 1],
                        ease: 'easeOut',
                      },
                    }}
                  />
                )}

                {/* Visible cubic Bézier connector */}
                {isDraftEdge ? (
                  <motion.path
                    d={geom.path}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isEdgeSelected || isNewEdge ? 2.1 : 1.5}
                    strokeDasharray="5 4"
                    strokeLinecap="round"
                    className="chitva-edge-path"
                    initial={
                      animateEntrance
                        ? { opacity: 0, strokeDashoffset: 36 }
                        : false
                    }
                    animate={{ opacity: 1, strokeDashoffset: 0 }}
                    transition={{
                      duration: 0.42,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                ) : (
                  <motion.path
                    d={geom.path}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isEdgeSelected || isNewEdge ? 2.1 : 1.5}
                    strokeLinecap="round"
                    className="chitva-edge-path"
                    initial={
                      animateEntrance ? { pathLength: 0, opacity: 0.4 } : false
                    }
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{
                      duration: 0.4,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                )}

                {/* Crisp directional arrowhead at target port */}
                <g
                  transform={`translate(${geom.targetPoint.x.toFixed(1)}, ${geom.targetPoint.y.toFixed(1)}) rotate(${geom.angleDeg.toFixed(1)})`}
                >
                  <motion.path
                    d="M -7 -3.5 L 0 0 L -7 3.5"
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isEdgeSelected || isNewEdge ? 1.9 : 1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="chitva-edge-path"
                    initial={
                      animateEntrance ? { opacity: 0, scale: 0.7 } : false
                    }
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      delay: animateEntrance ? 0.24 : 0,
                      duration: 0.2,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                </g>

                {/* Centered edge label masked cleanly against canvas background */}
                <g
                  transform={`translate(${geom.midX.toFixed(1)}, ${geom.midY.toFixed(1)})`}
                  className="pointer-events-auto cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectNode(null);
                    onSelectEdge(edge.id);
                  }}
                >
                  <motion.g
                    initial={
                      animateEntrance ? { opacity: 0, scale: 0.88 } : false
                    }
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{
                      delay: animateEntrance ? 0.16 : 0,
                      duration: 0.24,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <rect
                      x={-(labelText.length * 3.5 + 8)}
                      y={-10}
                      width={labelText.length * 7 + 16}
                      height={20}
                      rx={4}
                      fill="var(--bg-canvas)"
                      stroke={
                        isNewEdge
                          ? 'var(--accent-primary)'
                          : isEdgeSelected
                            ? isDraftEdge
                              ? 'var(--accent-primary)'
                              : 'var(--ink-primary)'
                            : 'none'
                      }
                      strokeWidth={1}
                      className="chitva-edge-path"
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="11"
                      fontWeight="500"
                      fill={
                        isTension
                          ? 'var(--semantic-warning)'
                          : isDraftEdge || isNewEdge
                            ? 'var(--accent-primary)'
                            : isEdgeSelected
                              ? 'var(--ink-primary)'
                              : 'var(--ink-secondary)'
                      }
                      style={{ fontFamily: 'var(--font-body)' }}
                    >
                      {labelText}
                    </text>
                  </motion.g>
                </g>
              </g>
            );
          })}
        </svg>

        {/* Accessible Interactive Spatial Node Cards */}
        {renderedNodes.map((node) => {
          const isDimmed = !matchesFilter(node, activeFilter);
          const hasPreview = (previewNodeIds?.size ?? 0) > 0;
          const isChitcodePreview = hasPreview && previewNodeIds!.has(node.id);
          const isPreviewMuted = hasPreview && !isChitcodePreview;
          return (
            <NodeCard
              key={node.id}
              node={node}
              isSelected={selectedNodeId === node.id}
              isDimmed={isDimmed}
              isHighlighted={highlightedNodeIds.has(node.id)}
              isRecentlySynthesized={recentNodeIds.has(node.id)}
              isChitcodePreview={isChitcodePreview}
              isPreviewMuted={isPreviewMuted}
              isConnectSource={connectSourceId === node.id}
              connectMode={connectMode}
              zoom={viewport.zoom}
              onSelect={onSelectNode}
              onMoveStart={() => {}}
              onMove={(id, x, y) => {
                setLiveDragPositions((prev) => ({ ...prev, [id]: { x, y } }));
              }}
              onMoveEnd={(id, x, y) => {
                setLiveDragPositions((prev) => {
                  const next = { ...prev };
                  delete next[id];
                  return next;
                });
                onMoveNode(id, x, y);
              }}
              onInlineUpdateTitle={onInlineUpdateTitle}
              onAcceptDraft={onAcceptDraft}
              onDismissDraft={onDismissDraft}
              onBranchChild={onBranchChild}
              onStartConnect={onStartConnect}
              onToggleParkingLot={onToggleParkingLot}
            />
          );
        })}
      </div>
    </main>
  );
}
