import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  MessageSquareText,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import type { CanvasSnapshot } from '../../packages/core';
import type { PresetKey, ThemeMode } from '../hooks/useChitvaStore';

export type NodeFilter = 'all' | 'concept' | 'decision' | 'question' | 'drafts';

interface TopBarProps {
  snapshot: CanvasSnapshot;
  activeFilter: NodeFilter;
  onFilterChange: (filter: NodeFilter) => void;
  onRenameSession: (title: string) => void;
  onLoadPreset: (preset: PresetKey) => void;
  onOpenCommandPalette: () => void;
  onOpenExport: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  dialogueOpen: boolean;
  onToggleDialogue: () => void;
  isSynthesizing: boolean;
}

export function TopBar({
  snapshot,
  activeFilter,
  onFilterChange,
  onRenameSession,
  onLoadPreset,
  onOpenCommandPalette,
  onOpenExport,
  theme,
  onToggleTheme,
  dialogueOpen,
  onToggleDialogue,
  isSynthesizing,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(snapshot.session.title);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftTitle(snapshot.session.title);
  }, [snapshot.session.title]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const counts = {
    all: snapshot.nodes.length,
    concept: snapshot.nodes.filter((n) => n.kind === 'concept').length,
    decision: snapshot.nodes.filter((n) => n.kind === 'decision').length,
    question: snapshot.nodes.filter((n) => n.kind === 'question').length,
    drafts: snapshot.nodes.filter((n) => n.authorship === 'ai_suggested').length,
  };

  const filters: { id: NodeFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'concept', label: 'Concepts', count: counts.concept },
    { id: 'decision', label: 'Decisions', count: counts.decision },
    { id: 'question', label: 'Questions', count: counts.question },
    { id: 'drafts', label: 'AI Drafts', count: counts.drafts },
  ];

  const commitTitle = () => {
    setEditingTitle(false);
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== snapshot.session.title) {
      onRenameSession(trimmed);
    } else {
      setDraftTitle(snapshot.session.title);
    }
  };

  return (
    <header
      className="relative z-30 flex h-14 w-full shrink-0 items-center justify-between gap-6 border-b px-5 select-none"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Zone 1: Brand Wordmark + Session Context */}
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="font-display text-[17px] font-semibold tracking-[-0.02em] whitespace-nowrap shrink-0"
          style={{ color: 'var(--ink-primary)' }}
        >
          Chitv
          <span style={{ color: 'var(--accent-primary)' }}>áà</span>
          i
        </span>

        <span
          aria-hidden="true"
          className="text-sm shrink-0"
          style={{ color: 'var(--ink-muted)' }}
        >
          /
        </span>

        <div className="relative min-w-0" ref={menuRef}>
          {editingTitle ? (
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle();
                if (e.key === 'Escape') {
                  setDraftTitle(snapshot.session.title);
                  setEditingTitle(false);
                }
              }}
              aria-label="Session title"
              autoFocus
              className="w-60 rounded-md border px-2 py-1 text-sm font-medium outline-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--accent-primary)',
                color: 'var(--ink-primary)',
              }}
            />
          ) : (
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="flex max-w-[300px] items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap"
              style={{ color: 'var(--ink-primary)' }}
            >
              <span className="truncate">{snapshot.session.title}</span>
              <ChevronDown
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--ink-muted)' }}
              />
            </button>
          )}

          {menuOpen && (
            <div
              role="menu"
              className="absolute left-0 top-10 z-50 w-72 rounded-xl border p-1.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                boxShadow: 'var(--shadow-floating)',
              }}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setEditingTitle(true);
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)]"
                style={{ color: 'var(--ink-primary)' }}
              >
                <span>Rename current map</span>
              </button>

              <div
                className="my-1 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
              <div
                className="px-3 py-1 text-[11px] font-medium"
                style={{ color: 'var(--ink-muted)' }}
              >
                Switch Workspace Session
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onLoadPreset('architecture');
                }}
                className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <span
                  className="text-xs font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Local-First Spatial Engine Review
                </span>
                <span
                  className="text-[11px]"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  9 nodes · Human & AI draft showcase
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onLoadPreset('roadmap');
                }}
                className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <span
                  className="text-xs font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Chitváài Ecosystem Roadmap
                </span>
                <span
                  className="text-[11px]"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Map → Graph → Studio horizon
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onLoadPreset('blank');
                }}
                className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <span
                  className="text-xs font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  New Blank Canvas
                </span>
                <span
                  className="text-[11px]"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Start fresh from live speech or thought
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Zone 2: Semantic Filter Controls */}
      <nav
        aria-label="Filter spatial nodes"
        className="hidden lg:flex items-center gap-1 rounded-lg p-1"
        style={{ backgroundColor: 'var(--bg-subtle)' }}
      >
        {filters.map((f) => {
          const isActive = activeFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onFilterChange(f.id)}
              aria-pressed={isActive}
              className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: isActive ? 'var(--bg-surface)' : 'transparent',
                color: isActive
                  ? f.id === 'drafts' && f.count > 0
                    ? 'var(--accent-primary)'
                    : 'var(--ink-primary)'
                  : 'var(--ink-secondary)',
                boxShadow: isActive
                  ? '0 1px 2px rgba(30, 36, 43, 0.06)'
                  : 'none',
              }}
            >
              <span>{f.label}</span>
              <span
                className="font-mono text-[11px] tabular-nums"
                style={{
                  color:
                    f.id === 'drafts' && f.count > 0
                      ? 'var(--accent-primary)'
                      : 'var(--ink-muted)',
                }}
              >
                {f.count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Focused Utility Controls + Primary Dialogue Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Search nodes and commands"
          className="hidden sm:flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
          style={{
            borderColor: 'var(--border-hairline)',
            color: 'var(--ink-secondary)',
          }}
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
          <kbd
            className="font-mono text-[10px]"
            style={{ color: 'var(--ink-muted)' }}
          >
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          aria-label="Export map"
          className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors hover:bg-[var(--bg-subtle)] shrink-0"
          style={{
            borderColor: 'var(--border-hairline)',
            color: 'var(--ink-secondary)',
          }}
          title="Export Markdown or JSON"
        >
          <Download className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={
            theme === 'light'
              ? 'Switch to Deep Slate dark theme'
              : 'Switch to Warm Paper light theme'
          }
          className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors hover:bg-[var(--bg-subtle)] shrink-0"
          style={{
            borderColor: 'var(--border-hairline)',
            color: 'var(--ink-secondary)',
          }}
          title={theme === 'light' ? 'Deep Slate mode' : 'Warm Paper mode'}
        >
          {theme === 'light' ? (
            <Moon className="h-3.5 w-3.5" />
          ) : (
            <Sun className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleDialogue}
          aria-expanded={dialogueOpen}
          className="flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
          style={{
            backgroundColor: dialogueOpen
              ? 'var(--accent-primary)'
              : 'var(--ink-primary)',
            color: dialogueOpen ? 'var(--on-accent)' : 'var(--on-ink)',
          }}
        >
          <MessageSquareText className="h-3.5 w-3.5" />
          <span>{isSynthesizing ? 'Synthesizing…' : 'Live Dialogue'}</span>
        </button>
      </div>
    </header>
  );
}
