import { useEffect, useId, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  MessageSquareText,
  Monitor,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import type { CanvasSnapshot } from '../../packages/core';
import { IconButton, Kbd, Wordmark } from '../../packages/ui';
import { openStageTab } from '../lib/stageTab';
import type {
  PresetKey,
  ResolvedTheme,
  ThemeMode,
} from '../hooks/useChitvaStore';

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
  systemTheme: ResolvedTheme;
  onChangeTheme: (theme: ThemeMode) => void;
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
  systemTheme,
  onChangeTheme,
  dialogueOpen,
  onToggleDialogue,
  isSynthesizing,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(snapshot.session.title);
  const menuRef = useRef<HTMLDivElement>(null);
  const sessionTriggerRef = useRef<HTMLButtonElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);
  const themeTriggerRef = useRef<HTMLButtonElement>(null);
  const themeItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const themeOpenByKeyboardRef = useRef(false);
  const themeTriggerId = useId();
  const themeMenuId = useId();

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

  useEffect(() => {
    if (!themeMenuOpen) return;
    if (themeOpenByKeyboardRef.current) {
      const idx =
        theme === 'light' ? 0 : theme === 'dark' ? 1 : 2;
      themeItemRefs.current[idx]?.focus();
    }
    const handleOutside = (e: MouseEvent) => {
      if (
        themeMenuRef.current &&
        !themeMenuRef.current.contains(e.target as Node)
      ) {
        setThemeMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [themeMenuOpen, theme]);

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

  const themeOptions: {
    id: ThemeMode;
    label: string;
    detail: string;
    icon: typeof Sun;
  }[] = [
    { id: 'light', label: 'Warm Paper', detail: 'Light', icon: Sun },
    { id: 'dark', label: 'Deep Slate', detail: 'Dark', icon: Moon },
    {
      id: 'system',
      label: 'System',
      detail: `Currently ${systemTheme}`,
      icon: Monitor,
    },
  ];

  const themeSummary =
    theme === 'light'
      ? 'Warm Paper (light)'
      : theme === 'dark'
        ? 'Deep Slate (dark)'
        : `System (currently ${systemTheme})`;

  const selectTheme = (next: ThemeMode, restoreFocus: boolean) => {
    onChangeTheme(next);
    setThemeMenuOpen(false);
    if (restoreFocus) {
      themeTriggerRef.current?.focus();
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
        <Wordmark className="text-[17px] shrink-0" />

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
                borderColor: 'var(--ink-primary)',
                color: 'var(--ink-primary)',
              }}
            />
          ) : (
            <button
              ref={sessionTriggerRef}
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
                  onLoadPreset('warmup');
                }}
                className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <span
                  className="text-xs font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Q1 Launch Readiness Sync
                </span>
                <span
                  className="text-[11px]"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  3-step Chitanion first-user warm-up
                </span>
              </button>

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

              <div
                className="my-1 border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
              {/* A new tab, so the map session (live voice, unsaved edits) carries on. */}
              <a
                role="menuitem"
                href="/stage"
                target="_blank"
                onClick={(e) => {
                  // Modified clicks keep the browser's own new-tab behaviour.
                  if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
                    e.preventDefault();
                    openStageTab();
                  }
                  setMenuOpen(false);
                  sessionTriggerRef.current?.focus();
                }}
                className="flex w-full flex-col rounded-lg px-3 py-2 text-left no-underline transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <span
                  className="flex items-center gap-1 text-xs font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  Live Art Stage
                  <ExternalLink size={11} aria-hidden="true" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </span>
                <span
                  className="text-[11px]"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Turn a talk into one evolving, hand-drawn artwork
                </span>
              </a>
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
                color: isActive ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                boxShadow: isActive
                  ? '0 1px 2px rgba(30, 36, 43, 0.06)'
                  : 'none',
              }}
            >
              {f.id === 'drafts' && f.count > 0 && (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                />
              )}
              <span>{f.label}</span>
              <span
                className="font-mono text-[11px] tabular-nums"
                style={{ color: 'var(--ink-secondary)' }}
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
          aria-keyshortcuts="Meta+K Control+K /"
          title="Search (⌘K or /)"
          className="hidden sm:flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] whitespace-nowrap shrink-0"
          style={{
            borderColor: 'var(--border-hairline)',
            color: 'var(--ink-secondary)',
          }}
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
          <Kbd>⌘K</Kbd>
        </button>

        <IconButton
          label="Export map"
          title="Export Markdown or JSON"
          icon={<Download />}
          onClick={onOpenExport}
        />

        <div className="relative" ref={themeMenuRef}>
          <IconButton
            ref={themeTriggerRef}
            id={themeTriggerId}
            label={`Theme: ${themeSummary}`}
            title={`Theme: ${themeSummary}`}
            aria-haspopup="menu"
            aria-expanded={themeMenuOpen}
            aria-controls={themeMenuOpen ? themeMenuId : undefined}
            pressed={themeMenuOpen}
            icon={
              theme === 'light' ? (
                <Sun />
              ) : theme === 'dark' ? (
                <Moon />
              ) : (
                <Monitor />
              )
            }
            onPointerDown={() => {
              themeOpenByKeyboardRef.current = false;
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                themeOpenByKeyboardRef.current = true;
                setMenuOpen(false);
                setThemeMenuOpen(true);
              } else if (e.key === 'Enter' || e.key === ' ') {
                themeOpenByKeyboardRef.current = true;
              }
            }}
            onClick={() => {
              setMenuOpen(false);
              setThemeMenuOpen((o) => !o);
            }}
          />

          {themeMenuOpen && (
            <div
              id={themeMenuId}
              role="menu"
              aria-labelledby={themeTriggerId}
              onKeyDown={(e) => {
                const items = themeItemRefs.current;
                const currentIndex = items.findIndex(
                  (el) => el === document.activeElement
                );
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  const next = (currentIndex + 1) % themeOptions.length;
                  items[next]?.focus();
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  const prev =
                    (currentIndex - 1 + themeOptions.length) %
                    themeOptions.length;
                  items[prev]?.focus();
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  items[0]?.focus();
                } else if (e.key === 'End') {
                  e.preventDefault();
                  items[themeOptions.length - 1]?.focus();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  setThemeMenuOpen(false);
                  themeTriggerRef.current?.focus();
                } else if (e.key === 'Tab') {
                  setThemeMenuOpen(false);
                }
              }}
              className="absolute right-0 top-10 z-50 w-56 rounded-xl border p-1.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                boxShadow: 'var(--shadow-floating)',
              }}
            >
              {themeOptions.map((option, index) => {
                const Icon = option.icon;
                const selected = theme === option.id;
                return (
                  <button
                    key={option.id}
                    ref={(el) => {
                      themeItemRefs.current[index] = el;
                    }}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={(e) => {
                      // detail === 0 indicates keyboard activation (Enter/Space)
                      selectTheme(option.id, e.detail === 0);
                    }}
                    className="flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="relative flex h-4 w-4 shrink-0 items-center justify-center"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {option.id === 'system' &&
                          (systemTheme === 'dark' ? (
                            <Moon
                              className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--ink-primary)',
                              }}
                            />
                          ) : (
                            <Sun
                              className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--ink-primary)',
                              }}
                            />
                          ))}
                      </span>
                      <span className="min-w-0">
                        <span
                          className="block text-xs font-medium"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {option.label}
                        </span>
                        <span
                          className="block text-[11px]"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          {option.detail}
                        </span>
                      </span>
                    </span>
                    {selected && (
                      <Check
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--ink-primary)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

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
