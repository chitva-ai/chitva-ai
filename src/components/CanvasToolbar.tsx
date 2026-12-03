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
import { IconButton } from '../../packages/ui';

interface CanvasToolbarProps {
  zoom: number;
  connectMode: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isSurfacingInsights: boolean;
  unpinnedCount: number;
  inspectorMode?: 'none' | 'node' | 'edge';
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
  inspectorMode = 'none',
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

  const leftClearanceClass =
    inspectorMode === 'edge'
      ? '@3xl:pl-[344px]'
      : inspectorMode === 'node'
        ? '@3xl:pl-[308px]'
        : '';

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 bottom-4 z-30 px-3 sm:px-4 transition-[padding] duration-150 ${leftClearanceClass}`}
    >
      <div className="@container flex w-full justify-center">
        <div
          role="toolbar"
          aria-label="Spatial canvas controls"
          className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-[14px] border px-2 py-1.5 select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-floating)',
          }}
        >
          {/* Quick Human Node Authoring */}
          <div className="flex items-center gap-0.5 @xl:gap-1 shrink-0">
            {quickKinds.map((item) => (
              <button
                key={item.kind}
                type="button"
                onClick={() => onAddNode(item.kind)}
                aria-label={`Add ${item.label}`}
                title={`Add ${item.label} node`}
                className="flex items-center gap-1 rounded-lg px-2 @2xl:px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
                style={{ color: 'var(--ink-primary)' }}
              >
                <Plus
                  className="hidden @lg:block h-3.5 w-3.5 shrink-0"
                  style={{ color: 'var(--ink-muted)' }}
                />
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div
            className="mx-0.5 @xl:mx-1 h-5 w-px shrink-0"
            style={{ backgroundColor: 'var(--border-hairline)' }}
          />

          {/* Connect, Tidy Unpinned, Surface Insights */}
          <div className="flex items-center gap-0.5 @xl:gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleConnectMode}
              aria-pressed={connectMode}
              aria-label="Connect nodes"
              title="Connect two nodes"
              className="flex items-center gap-1.5 rounded-lg px-2 @3xl:px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
              style={{
                backgroundColor: connectMode
                  ? 'var(--ink-primary)'
                  : 'transparent',
                color: connectMode ? 'var(--on-ink)' : 'var(--ink-secondary)',
              }}
            >
              <Link2 className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden @3xl:inline">Connect</span>
            </button>

            <button
              type="button"
              onClick={onAutoArrangeUnpinned}
              disabled={unpinnedCount === 0}
              aria-label="Tidy unpinned drafts"
              title="Auto-arrange only unpinned AI drafts (human-pinned nodes stay locked)"
              className="hidden @md:flex items-center gap-1.5 rounded-lg px-2 @4xl:px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-40 whitespace-nowrap shrink-0"
              style={{ color: 'var(--ink-secondary)' }}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden @4xl:inline">Tidy drafts</span>
            </button>

            <button
              type="button"
              onClick={onSurfaceInsights}
              disabled={isSurfacingInsights}
              aria-label="Surface cross-graph insights"
              title="Ask Gemini to propose hidden insights or tensions as AI drafts"
              className="flex items-center gap-1.5 rounded-lg px-2 @2xl:px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50 whitespace-nowrap shrink-0"
              style={{ color: 'var(--accent-primary)' }}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden @2xl:inline">
                {isSurfacingInsights ? 'Analyzing…' : 'Surface Insights'}
              </span>
            </button>
          </div>

          <div
            className="mx-0.5 @xl:mx-1 h-5 w-px shrink-0"
            style={{ backgroundColor: 'var(--border-hairline)' }}
          />

          {/* Undo / Redo */}
          <div className="flex items-center gap-0.5 shrink-0">
            <IconButton
              label="Undo"
              icon={<Undo2 />}
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Cmd+Z)"
            />
            <span className="hidden @md:inline-flex">
              <IconButton
                label="Redo"
                icon={<Redo2 />}
                onClick={onRedo}
                disabled={!canRedo}
                title="Redo (Cmd+Shift+Z)"
              />
            </span>
          </div>

          <div
            className="mx-0.5 @xl:mx-1 h-5 w-px shrink-0"
            style={{ backgroundColor: 'var(--border-hairline)' }}
          />

          {/* Zoom & Fit Viewport */}
          <div className="flex items-center gap-0.5 shrink-0">
            <span className="hidden @2xl:inline-flex">
              <IconButton
                label="Zoom out"
                icon={<Minus />}
                onClick={onZoomOut}
              />
            </span>
            <span
              className="hidden @3xl:inline-block w-11 text-center font-mono text-[11px] tabular-nums"
              style={{ color: 'var(--ink-secondary)' }}
            >
              {Math.round(zoom * 100)}%
            </span>
            <span className="hidden @2xl:inline-flex">
              <IconButton
                label="Zoom in"
                icon={<Plus />}
                onClick={onZoomIn}
              />
            </span>
            <IconButton
              label="Fit map to viewport"
              title="Fit all nodes into view"
              icon={<Maximize2 />}
              onClick={onFitView}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
