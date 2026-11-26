import {
  Compass,
  LayoutGrid,
  Link2,
  Maximize2,
  Minus,
  Plus,
  Redo2,
  Undo2,
} from 'lucide-react';
import type { NodeKind } from '../../packages/core';

interface CanvasToolbarProps {
  zoom: number;
  connectMode: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isSurfacingInsights: boolean;
  unpinnedCount: number;
  onAddNode: (kind: NodeKind) => void;
  onToggleConnectMode: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onAutoArrangeUnpinned: () => void;
  onSurfaceInsights: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitView: () => void;
}

export function CanvasToolbar({
  zoom,
  connectMode,
  canUndo,
  canRedo,
  isSurfacingInsights,
  unpinnedCount,
  onAddNode,
  onToggleConnectMode,
  onUndo,
  onRedo,
  onAutoArrangeUnpinned,
  onSurfaceInsights,
  onZoomIn,
  onZoomOut,
  onFitView,
}: CanvasToolbarProps) {
  const quickKinds: { kind: NodeKind; label: string }[] = [
    { kind: 'concept', label: 'Concept' },
    { kind: 'decision', label: 'Decision' },
    { kind: 'question', label: 'Question' },
    { kind: 'action', label: 'Action' },
  ];

  return (
    <div
      role="toolbar"
      aria-label="Spatial canvas controls"
      className="pointer-events-auto absolute bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-[14px] border px-2 py-1.5 select-none"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
        boxShadow: 'var(--shadow-floating)',
      }}
    >
      {/* Quick Human Node Authoring */}
      <div className="flex items-center gap-1">
        {quickKinds.map((item) => (
          <button
            key={item.kind}
            type="button"
            onClick={() => onAddNode(item.kind)}
            aria-label={`Add ${item.label}`}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
            style={{ color: 'var(--ink-primary)' }}
          >
            <Plus className="h-3.5 w-3.5" style={{ color: 'var(--ink-muted)' }} />
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div
        className="mx-1 h-5 w-px shrink-0"
        style={{ backgroundColor: 'var(--border-hairline)' }}
      />

      {/* Connect, Tidy Unpinned, Surface Insights */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleConnectMode}
          aria-pressed={connectMode}
          aria-label="Connect nodes"
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          style={{
            backgroundColor: connectMode
              ? 'var(--accent-primary)'
              : 'transparent',
            color: connectMode ? '#FFFFFF' : 'var(--ink-secondary)',
          }}
        >
          <Link2 className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Connect</span>
        </button>

        <button
          type="button"
          onClick={onAutoArrangeUnpinned}
          disabled={unpinnedCount === 0}
          aria-label="Tidy unpinned drafts"
          title="Auto-arrange only unpinned AI drafts (human-pinned nodes stay locked)"
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-40 whitespace-nowrap shrink-0"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Tidy drafts</span>
        </button>

        <button
          type="button"
          onClick={onSurfaceInsights}
          disabled={isSurfacingInsights}
          aria-label="Surface cross-graph insights"
          title="Ask Gemini to propose hidden insights or tensions as AI drafts"
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50 whitespace-nowrap shrink-0"
          style={{ color: 'var(--accent-primary)' }}
        >
          <Compass className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {isSurfacingInsights ? 'Analyzing…' : 'Surface Insights'}
          </span>
        </button>
      </div>

      <div
        className="mx-1 hidden sm:block h-5 w-px shrink-0"
        style={{ backgroundColor: 'var(--border-hairline)' }}
      />

      {/* Undo / Redo */}
      <div className="hidden sm:flex items-center gap-0.5">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label="Undo"
          title="Undo (Cmd+Z)"
          className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-35"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          aria-label="Redo"
          title="Redo (Cmd+Shift+Z)"
          className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-35"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div
        className="mx-1 hidden md:block h-5 w-px shrink-0"
        style={{ backgroundColor: 'var(--border-hairline)' }}
      />

      {/* Zoom & Fit Viewport */}
      <div className="hidden md:flex items-center gap-0.5">
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Zoom out"
          className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-subtle)]"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span
          className="w-11 text-center font-mono text-[11px] tabular-nums"
          style={{ color: 'var(--ink-secondary)' }}
        >
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Zoom in"
          className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-subtle)]"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onFitView}
          aria-label="Fit map to viewport"
          title="Fit all nodes into view"
          className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-subtle)]"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
