import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeFitViewport,
  NODE_CARD_HEIGHT,
  NODE_CARD_WIDTH,
  type EdgeRelation,
  type NodeKind,
  type ViewportTransform,
} from '../packages/core';
import { CanvasToolbar } from './components/CanvasToolbar';
import { ChitanionPill } from './components/ChitanionPill';
import { CommandPalette } from './components/CommandPalette';
import { isTypingTarget } from './lib/commandPalette';
import { isQuestionMarkKey, isShortcutsHelpChord } from './lib/shortcuts';
import { KeyboardShortcutsDialog } from './components/KeyboardShortcutsDialog';
import { DialoguePanel } from './components/DialoguePanel';
import { ExportModal } from './components/ExportModal';
import { FoundationBanner } from './components/FoundationBanner';
import { InspectorPanel } from './components/InspectorPanel';
import { SpatialCanvas } from './components/SpatialCanvas';
import { TopBar, type NodeFilter } from './components/TopBar';
import { hasSeenChitanionWarmup, useChitanion } from './hooks/useChitanion';
import { useChitvaStore, type PresetKey } from './hooks/useChitvaStore';
import { track } from '../packages/analytics/events';
import { requestGraphInsights, requestTurnSynthesis, wasLimited } from './lib/api';

export default function App() {
  const {
    store,
    snapshot,
    canUndo,
    canRedo,
    theme,
    systemTheme,
    setTheme,
    loadPreset,
  } = useChitvaStore();

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const [viewport, setViewport] = useState<ViewportTransform>({
    x: 40,
    y: 40,
    zoom: 0.88,
  });
  const [activeFilter, setActiveFilter] = useState<NodeFilter>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [highlightedNodeIds, setHighlightedNodeIds] = useState<Set<string>>(
    () => new Set()
  );
  const [recentNodeIds, setRecentNodeIds] = useState<Set<string>>(
    () => new Set()
  );

  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [dialogueOpen, setDialogueOpen] = useState(() =>
    hasSeenChitanionWarmup()
  );
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(true);

  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isSurfacingInsights, setIsSurfacingInsights] = useState(false);
  const [synthesisError, setSynthesisError] = useState<string | null>(null);
  const [lastLatencyMs, setLastLatencyMs] = useState<number | null>(null);

  const userInteractedViewportRef = useRef(false);

  const handleViewportChange = useCallback((next: ViewportTransform) => {
    userInteractedViewportRef.current = true;
    setViewport(next);
  }, []);

  const fitViewportToNodes = useCallback(
    (targetNodes = store.getSnapshot().nodes) => {
      const container = canvasContainerRef.current;
      const width = container?.clientWidth || window.innerWidth - (dialogueOpen ? 368 : 0);
      const height = container?.clientHeight || window.innerHeight - (bannerVisible ? 92 : 56);
      setViewport(computeFitViewport(targetNodes, width, height, 68));
    },
    [store, dialogueOpen, bannerVisible]
  );

  // Fit initial canvas cleanly and adapt to initial viewport resize until user pans/zooms
  useEffect(() => {
    const container = canvasContainerRef.current;
    const fitNow = () => {
      if (!userInteractedViewportRef.current) {
        fitViewportToNodes(store.getSnapshot().nodes);
      }
    };
    const rafId = window.requestAnimationFrame(fitNow);
    if (!container || typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(rafId);
    }
    const observer = new ResizeObserver(() => {
      fitNow();
    });
    observer.observe(container);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [fitViewportToNodes, store]);

  const focusNodeInViewport = useCallback(
    (nodeId: string) => {
      const node = store.getSnapshot().nodes.find((n) => n.id === nodeId);
      const container = canvasContainerRef.current;
      if (!node || !container) return;
      const zoom = Math.max(0.85, Math.min(1.05, viewport.zoom));
      const x = Math.round(
        container.clientWidth / 2 - (node.position.x + NODE_CARD_WIDTH / 2) * zoom
      );
      const y = Math.round(
        container.clientHeight / 2 - (node.position.y + NODE_CARD_HEIGHT / 2) * zoom
      );
      setViewport({ x, y, zoom });
      setSelectedNodeId(nodeId);
      setSelectedEdgeId(null);
    },
    [store, viewport.zoom]
  );

  const flashRecentNodes = useCallback((nodeIds: string[]) => {
    if (nodeIds.length === 0) return;
    setRecentNodeIds(new Set(nodeIds));
    window.setTimeout(() => {
      setRecentNodeIds(new Set());
    }, 3600);
  }, []);

  const handleLoadPresetRaw = useCallback(
    (preset: PresetKey) => {
      userInteractedViewportRef.current = false;
      loadPreset(preset);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      setActiveFilter('all');
      setSynthesisError(null);
      window.requestAnimationFrame(() => {
        fitViewportToNodes(store.getSnapshot().nodes);
      });
    },
    [loadPreset, fitViewportToNodes, store]
  );

  const handleCloseDialogue = useCallback(() => {
    setDialogueOpen(false);
  }, []);

  const chitanion = useChitanion({
    store,
    sessionId: snapshot.session.id,
    onLoadPreset: handleLoadPresetRaw,
    onFlashNodes: flashRecentNodes,
    onFitCanvas: () => {
      userInteractedViewportRef.current = false;
      fitViewportToNodes(store.getSnapshot().nodes);
    },
    onCloseDialogue: handleCloseDialogue,
  });

  // Global keyboard shortcuts (Cmd+K or /, Cmd+Z, Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const inInput = isTypingTarget(e.target);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
        return;
      }

      // ⌘/ (Ctrl+/) toggles the shortcut list from anywhere; "?" when not typing.
      const questionMark = isQuestionMarkKey(e) && !inInput;
      if (isShortcutsHelpChord(e) || questionMark) {
        e.preventDefault();
        setCommandOpen(false);
        setShortcutsOpen((o) => (questionMark ? true : !o));
        return;
      }

      // "/" opens search, as on GitHub and Google (never while typing).
      if (e.key === '/' && !e.shiftKey && !inInput && !commandOpen && !shortcutsOpen && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setCommandOpen(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !inInput) {
        e.preventDefault();
        if (e.shiftKey) {
          store.redo();
        } else {
          chitanion.undoWithSync();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (shortcutsOpen) {
          setShortcutsOpen(false);
        } else if (commandOpen) {
          setCommandOpen(false);
        } else if (exportOpen) {
          setExportOpen(false);
        } else if (connectMode) {
          setConnectMode(false);
          setConnectSourceId(null);
        } else if (
          selectedNodeId ||
          selectedEdgeId ||
          highlightedNodeIds.size > 0
        ) {
          setSelectedNodeId(null);
          setSelectedEdgeId(null);
          setHighlightedNodeIds(new Set());
        } else if (
          chitanion.state.mode === 'listening' ||
          chitanion.state.mode === 'guiding'
        ) {
          chitanion.skipWarmup();
        } else if (chitanion.state.mode === 'handoff') {
          chitanion.finishStayOnMap();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    commandOpen,
    shortcutsOpen,
    exportOpen,
    connectMode,
    selectedNodeId,
    selectedEdgeId,
    highlightedNodeIds.size,
    store,
    chitanion,
  ]);

  const selectedNode = useMemo(
    () => snapshot.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [snapshot.nodes, selectedNodeId]
  );

  const selectedEdge = useMemo(
    () => snapshot.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [snapshot.edges, selectedEdgeId]
  );

  const selectedNodeTurnIds = useMemo(
    () => new Set(selectedNode?.provenance.sourceTurnIds ?? []),
    [selectedNode]
  );

  const unpinnedCount = useMemo(
    () => snapshot.nodes.filter((n) => !n.position.pinned).length,
    [snapshot.nodes]
  );

  const handleSelectNode = useCallback(
    (nodeId: string | null) => {
      if (!nodeId) {
        setSelectedNodeId(null);
        setHighlightedNodeIds(new Set());
        if (connectMode) setConnectSourceId(null);
        return;
      }

      if (connectMode) {
        if (!connectSourceId) {
          setConnectSourceId(nodeId);
        } else if (connectSourceId !== nodeId) {
          store.addHumanEdge({
            sourceId: connectSourceId,
            targetId: nodeId,
            relation: 'relates_to',
          });
          track('feature_use', { feature: 'connect' });
          setConnectSourceId(null);
          setConnectMode(false);
        }
        return;
      }

      setSelectedEdgeId(null);
      setSelectedNodeId(nodeId);
      setHighlightedNodeIds(new Set());
    },
    [connectMode, connectSourceId, store]
  );

  const handleAddNode = useCallback(
    (kind: NodeKind) => {
      const container = canvasContainerRef.current;
      let fallbackPos: { x: number; y: number } | undefined;
      if (snapshot.nodes.length === 0 && container) {
        fallbackPos = {
          x: Math.round((container.clientWidth / 2 - viewport.x) / viewport.zoom - NODE_CARD_WIDTH / 2),
          y: Math.round((container.clientHeight / 2 - viewport.y) / viewport.zoom - NODE_CARD_HEIGHT / 2),
        };
      }
      const created = store.addHumanNode({
        kind,
        title: `New ${kind.charAt(0).toUpperCase() + kind.slice(1)}`,
        anchorNodeId: selectedNodeId ?? undefined,
        position: fallbackPos,
      });
      track('feature_use', { feature: 'add_node' });
      setSelectedNodeId(created.id);
      setSelectedEdgeId(null);
      if (activeFilter !== 'all' && activeFilter !== kind) {
        setActiveFilter('all');
      }
    },
    [store, snapshot.nodes.length, viewport, selectedNodeId, activeFilter]
  );

  const handleBranchChild = useCallback(
    (parentId: string) => {
      const child = store.addHumanNode({
        kind: 'concept',
        title: 'Branched Thought',
        anchorNodeId: parentId,
        edgeRelation: 'branches_from',
      });
      setSelectedNodeId(child.id);
      setSelectedEdgeId(null);
    },
    [store]
  );

  const handleStartConnect = useCallback((sourceId: string) => {
    setConnectMode(true);
    setConnectSourceId(sourceId);
  }, []);

  const handleLoadPreset = useCallback(
    (preset: PresetKey) => {
      if (preset === 'warmup') {
        chitanion.replayWarmup();
        return;
      }
      handleLoadPresetRaw(preset);
    },
    [chitanion, handleLoadPresetRaw]
  );

  const handleSubmitDialogueTurn = useCallback(
    async (params: {
      speaker: string;
      text: string;
      source: 'voice' | 'typed' | 'sample';
    }) => {
      setSynthesisError(null);
      const turn = store.addDialogueTurn(params);
      setIsSynthesizing(true);
      try {
        const result = await requestTurnSynthesis({
          turnId: turn.id,
          speaker: turn.speaker,
          text: turn.text,
          snapshot: store.getSnapshot(),
        });
        setLastLatencyMs(result.latencyMs);
        const applied = store.applyAIDeltas(result.deltas, turn.id);
        track('map_turn', { source: params.source, result: applied.appliedNodeIds.length > 0 ? 'drafts' : 'nothing' });
        flashRecentNodes(applied.appliedNodeIds);
        if (applied.appliedNodeIds.length > 0) {
          setHighlightedNodeIds(new Set(applied.appliedNodeIds));
        }
      } catch (err) {
        setSynthesisError(
          err instanceof Error
            ? err.message
            : 'Unable to synthesize turn right now.'
        );
        track('map_turn', { source: params.source, result: wasLimited(err) ? 'limited' : 'failed' });
      } finally {
        setIsSynthesizing(false);
      }
    },
    [store, flashRecentNodes]
  );

  const handleSurfaceInsights = useCallback(async () => {
    setSynthesisError(null);
    setDialogueOpen(true);
    setIsSurfacingInsights(true);
    try {
      const result = await requestGraphInsights(store.getSnapshot());
      setLastLatencyMs(result.latencyMs);
      const applied = store.applyAIDeltas(result.deltas);
      track('map_turn', { source: 'insights', result: applied.appliedNodeIds.length > 0 ? 'drafts' : 'nothing' });
      flashRecentNodes(applied.appliedNodeIds);
      if (applied.appliedNodeIds.length > 0) {
        focusNodeInViewport(applied.appliedNodeIds[0]);
      }
    } catch (err) {
      setSynthesisError(
        err instanceof Error
          ? err.message
          : 'Unable to surface cross-graph insights right now.'
      );
      track('map_turn', { source: 'insights', result: wasLimited(err) ? 'limited' : 'failed' });
    } finally {
      setIsSurfacingInsights(false);
    }
  }, [store, flashRecentNodes, focusNodeInViewport]);

  const handleAcceptDraft = useCallback(
    (id: string) => {
      store.acceptNodeSuggestion(id);
      track('map_decide', { decision: 'accept' });
    },
    [store]
  );

  const handleDismissDraft = useCallback(
    (id: string) => {
      store.dismissNodeSuggestion(id);
      track('map_decide', { decision: 'dismiss' });
      setSelectedNodeId((selected) => (selected === id ? null : selected));
    },
    [store]
  );

  const handleZoomStep = useCallback(
    (factor: number) => {
      const container = canvasContainerRef.current;
      const cx = (container?.clientWidth ?? 900) / 2;
      const cy = (container?.clientHeight ?? 600) / 2;
      const nextZoom = Number(
        Math.min(1.8, Math.max(0.35, viewport.zoom * factor)).toFixed(3)
      );
      const worldX = (cx - viewport.x) / viewport.zoom;
      const worldY = (cy - viewport.y) / viewport.zoom;
      handleViewportChange({
        zoom: nextZoom,
        x: Math.round(cx - worldX * nextZoom),
        y: Math.round(cy - worldY * nextZoom),
      });
    },
    [viewport, handleViewportChange]
  );

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      {bannerVisible && (
        <FoundationBanner
          isRoadmapActive={snapshot.session.id === 'map_product_launch'}
          onOpenRoadmapCanvas={() => {
            if (snapshot.session.id === 'map_product_launch') {
              fitViewportToNodes();
            } else {
              handleLoadPreset('roadmap');
            }
          }}
          onDismiss={() => setBannerVisible(false)}
        />
      )}

      <TopBar
        snapshot={snapshot}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        onRenameSession={(title) => store.updateSessionMeta({ title })}
        onLoadPreset={handleLoadPreset}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        theme={theme}
        systemTheme={systemTheme}
        onChangeTheme={setTheme}
        dialogueOpen={dialogueOpen}
        onToggleDialogue={() => setDialogueOpen((o) => !o)}
        isSynthesizing={isSynthesizing || isSurfacingInsights}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Primary Spatial Canvas Area */}
        <div className="@container relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <SpatialCanvas
            nodes={snapshot.nodes}
            edges={snapshot.edges}
            viewport={viewport}
            onViewportChange={handleViewportChange}
            activeFilter={activeFilter}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            highlightedNodeIds={highlightedNodeIds}
            recentNodeIds={recentNodeIds}
            previewNodeIds={chitanion.previewNodeIds}
            connectSourceId={connectSourceId}
            connectMode={connectMode}
            onSelectNode={handleSelectNode}
            onSelectEdge={(edgeId) => {
              setSelectedEdgeId(edgeId);
              if (edgeId) setSelectedNodeId(null);
            }}
            onMoveNode={(id, x, y) => store.moveNodeByHuman(id, { x, y })}
            onInlineUpdateTitle={(id, title) =>
              store.updateNodeByHuman(id, { title })
            }
            onAcceptDraft={handleAcceptDraft}
            onDismissDraft={handleDismissDraft}
            onBranchChild={handleBranchChild}
            onStartConnect={handleStartConnect}
            onToggleParkingLot={(id) => store.toggleParkingLot(id)}
            onCreateFirstNode={handleAddNode}
            onOpenDialogue={() => setDialogueOpen(true)}
            canvasContainerRef={canvasContainerRef}
          />

          <ChitanionPill
            state={chitanion.state}
            canUndo={canUndo}
            onStartGuidingNow={chitanion.startGuidingNow}
            onApplyChitcode={chitanion.applyChitcode}
            onHoverCommand={chitanion.setHoveredCommand}
            onUndoLastMove={chitanion.undoWithSync}
            onSkipWarmup={chitanion.skipWarmup}
            onFinishToFreshCanvas={chitanion.finishToFreshCanvas}
            onFinishStayOnMap={chitanion.finishStayOnMap}
            onReplayWarmup={chitanion.replayWarmup}
          />

          <InspectorPanel
            selectedNode={selectedNode}
            selectedEdge={selectedEdge}
            allNodes={snapshot.nodes}
            turns={snapshot.turns}
            onClose={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
            }}
            onUpdateNode={(id, patch) => store.updateNodeByHuman(id, patch)}
            onAcceptNode={handleAcceptDraft}
            onDismissNode={handleDismissDraft}
            onDeleteNode={(id) => {
              store.deleteNodeByHuman(id);
              setSelectedNodeId(null);
            }}
            onCreateEdge={(params: {
              sourceId: string;
              targetId: string;
              relation: EdgeRelation;
            }) => store.addHumanEdge(params)}
            onAcceptEdge={(id) => store.acceptEdgeSuggestion(id)}
            onDeleteEdge={(id) => {
              store.deleteEdgeByHuman(id);
              setSelectedEdgeId(null);
            }}
          />

          <CanvasToolbar
            zoom={viewport.zoom}
            connectMode={connectMode}
            canUndo={canUndo}
            canRedo={canRedo}
            isSurfacingInsights={isSurfacingInsights}
            unpinnedCount={unpinnedCount}
            inspectorMode={
              selectedEdge ? 'edge' : selectedNode ? 'node' : 'none'
            }
            onAddNode={handleAddNode}
            onToggleConnectMode={() => {
              setConnectMode((prev) => {
                if (prev) setConnectSourceId(null);
                return !prev;
              });
            }}
            onUndo={chitanion.undoWithSync}
            onRedo={() => store.redo()}
            onAutoArrangeUnpinned={() => store.autoArrangeUnpinned()}
            onSurfaceInsights={handleSurfaceInsights}
            onZoomIn={() => handleZoomStep(1.15)}
            onZoomOut={() => handleZoomStep(0.87)}
            onFitView={() => fitViewportToNodes()}
          />
        </div>

        {/* Collapsible Live Dialogue & Delta Synthesis Rail */}
        <DialoguePanel
          open={dialogueOpen}
          turns={snapshot.turns}
          deltaLog={snapshot.deltaLog}
          selectedNodeTurnIds={selectedNodeTurnIds}
          isSynthesizing={isSynthesizing}
          synthesisError={synthesisError}
          lastLatencyMs={lastLatencyMs}
          onClose={() => setDialogueOpen(false)}
          onOpen={() => setDialogueOpen(true)}
          onClearError={() => setSynthesisError(null)}
          onSubmitTurn={handleSubmitDialogueTurn}
          onFocusTurnNodes={(nodeIds) => {
            setHighlightedNodeIds(new Set(nodeIds));
            if (nodeIds.length > 0) {
              focusNodeInViewport(nodeIds[0]);
            }
          }}
          onFocusNode={focusNodeInViewport}
        />
      </div>

      <CommandPalette
        open={commandOpen}
        nodes={snapshot.nodes}
        theme={theme}
        systemTheme={systemTheme}
        onClose={() => setCommandOpen(false)}
        onSelectNode={focusNodeInViewport}
        onAddNode={handleAddNode}
        onFitView={() => fitViewportToNodes()}
        onChangeTheme={setTheme}
        onOpenExport={() => setExportOpen(true)}
        onSurfaceInsights={handleSurfaceInsights}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <KeyboardShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <ExportModal
        open={exportOpen}
        snapshot={snapshot}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}
