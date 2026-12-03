import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Compass,
  Download,
  Maximize2,
  Monitor,
  Moon,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import { type NodeKind, type ThoughtNode } from '../../packages/core';
import { Kbd, KindTag } from '../../packages/ui';
import type { ResolvedTheme, ThemeMode } from '../hooks/useChitvaStore';

interface CommandPaletteProps {
  open: boolean;
  nodes: ThoughtNode[];
  theme: ThemeMode;
  systemTheme: ResolvedTheme;
  onClose: () => void;
  onSelectNode: (nodeId: string) => void;
  onAddNode: (kind: NodeKind) => void;
  onFitView: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onOpenExport: () => void;
  onSurfaceInsights: () => void;
}

export function CommandPalette({
  open,
  nodes,
  theme,
  systemTheme,
  onClose,
  onSelectNode,
  onAddNode,
  onFitView,
  onChangeTheme,
  onOpenExport,
  onSurfaceInsights,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const matchedNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return nodes.slice(0, 6);
    return nodes
      .filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          (n.summary && n.summary.toLowerCase().includes(q)) ||
          n.kind.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [nodes, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search nodes and quick commands"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/25 px-4 pt-24 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-floating)',
        }}
      >
        <div
          className="flex items-center gap-2.5 border-b px-4 py-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && matchedNodes.length > 0) {
                onSelectNode(matchedNodes[0].id);
                onClose();
              }
            }}
            placeholder="Jump to a node or run a workspace command…"
            autoFocus
            aria-label="Search spatial map"
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--ink-primary)' }}
          />
          <Kbd className="shrink-0">ESC</Kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          <div
            className="px-2.5 py-1 text-[11px] font-medium"
            style={{ color: 'var(--ink-muted)' }}
          >
            Nodes on Canvas ({matchedNodes.length})
          </div>
          {matchedNodes.length === 0 ? (
            <p
              className="px-2.5 py-3 text-xs"
              style={{ color: 'var(--ink-secondary)' }}
            >
              No matching nodes found.
            </p>
          ) : (
            matchedNodes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  onSelectNode(n.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <div className="min-w-0">
                  <div
                    className="truncate text-xs font-medium"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {n.title}
                  </div>
                  {n.summary && (
                    <div
                      className="truncate text-[11px]"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {n.summary}
                    </div>
                  )}
                </div>
                <KindTag kind={n.kind} className="shrink-0" />
              </button>
            ))
          )}

          <div
            className="my-2 border-t"
            style={{ borderColor: 'var(--border-hairline)' }}
          />
          <div
            className="px-2.5 py-1 text-[11px] font-medium"
            style={{ color: 'var(--ink-muted)' }}
          >
            Quick Actions
          </div>

          <button
            type="button"
            onClick={() => {
              onAddNode('concept');
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)]"
            style={{ color: 'var(--ink-primary)' }}
          >
            <Plus className="h-3.5 w-3.5" style={{ color: 'var(--ink-muted)' }} />
            <span>Add new Concept node</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSurfaceInsights();
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)]"
            style={{ color: 'var(--accent-primary)' }}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Surface cross-graph insights with Gemini</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onFitView();
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)]"
            style={{ color: 'var(--ink-primary)' }}
          >
            <Maximize2 className="h-3.5 w-3.5" style={{ color: 'var(--ink-muted)' }} />
            <span>Fit entire map into viewport</span>
          </button>

          {(
            [
              {
                id: 'light',
                label: 'Use Warm Paper (light) canvas',
                icon: Sun,
              },
              {
                id: 'dark',
                label: 'Use Deep Slate (dark) canvas',
                icon: Moon,
              },
              {
                id: 'system',
                label: `Use System theme (currently ${systemTheme})`,
                icon: Monitor,
              },
            ] as const
          ).map((option) => {
            const Icon = option.icon;
            const active = theme === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  onChangeTheme(option.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)]"
                style={{ color: 'var(--ink-primary)' }}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className="h-3.5 w-3.5"
                    style={{ color: 'var(--ink-muted)' }}
                  />
                  <span>{option.label}</span>
                </span>
                {active && (
                  <Check
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: 'var(--ink-secondary)' }}
                  />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onOpenExport();
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)]"
            style={{ color: 'var(--ink-primary)' }}
          >
            <Download className="h-3.5 w-3.5" style={{ color: 'var(--ink-muted)' }} />
            <span>Export Markdown brief or JSON graph</span>
          </button>
        </div>
      </div>
    </div>
  );
}
