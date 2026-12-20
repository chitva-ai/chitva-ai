import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  Check,
  Compass,
  Download,
  Keyboard,
  Maximize2,
  Monitor,
  Moon,
  Palette,
  Plus,
  Search,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { type NodeKind, type ThoughtNode } from '../../packages/core';
import { Kbd, KindTag } from '../../packages/ui';
import type { ResolvedTheme, ThemeMode } from '../hooks/useChitvaStore';
import { commandKeyLabel, currentPlatform } from '../lib/keyboard';
import { QUICK_ACTIONS, type QuickActionId } from '../lib/shortcuts';
import {
  actionShortcut,
  filterActions,
  isPrintableKey,
  matchesQuery,
  moveFocus,
  parsePaletteQuery,
} from '../lib/commandPalette';

const MOD = commandKeyLabel(currentPlatform());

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
  onOpenShortcuts: () => void;
}

const ICONS: Record<QuickActionId, LucideIcon> = {
  'add-concept': Plus,
  insights: Compass,
  fit: Maximize2,
  'theme-light': Sun,
  'theme-dark': Moon,
  'theme-system': Monitor,
  export: Download,
  shortcuts: Keyboard,
  stage: Palette,
};

interface QuickAction {
  id: QuickActionId;
  /** Stable 1–9 shortcut, so muscle memory survives filtering. */
  shortcut: number;
  label: string;
  keywords: string;
  icon: LucideIcon;
  accent?: boolean;
  active?: boolean;
  run: () => void;
}

const ROW =
  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] focus-visible:bg-[var(--bg-subtle)]';

/**
 * Keyboard model (see src/lib/commandPalette.ts):
 *   ↑ ↓        move between search, node results and quick actions (cycles)
 *   Home End   first / last result (when a result is focused)
 *   ↵          from search: open the top result; on a result: activate it
 *   >          as the first character: search actions only (VS Code)
 *   ⌘1–9       run that quick action from anywhere, even mid-query (Raycast);
 *              holding ⌘ reveals the ⌘-prefixed badges. Ctrl on Windows/Linux.
 *   1–9        run that quick action (from a result, or from an empty search)
 *   /          back to search (select its text)
 *   any letter back to search and keep typing
 *   Esc        close (native <dialog> cancel); Tab stays inside the modal
 */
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
  onOpenShortcuts,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [inputFocused, setInputFocused] = useState(true);
  const [modHeld, setModHeld] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (open) setQuery('');
    setModHeld(false);
  }, [open]);

  // Cmd+Tab away never delivers the Meta keyup: drop the reveal on blur.
  useEffect(() => {
    if (!open) return;
    const reset = () => setModHeld(false);
    window.addEventListener('blur', reset);
    return () => window.removeEventListener('blur', reset);
  }, [open]);

  // Native modal dialog: the rest of the app becomes inert, so Tab cannot
  // escape to the canvas. Focus returns to whatever opened the palette.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    inputRef.current?.focus();
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [open]);

  const { mode, text } = parsePaletteQuery(query);

  const matchedNodes = useMemo(() => {
    if (mode === 'actions') return [];
    if (!text) return nodes.slice(0, 6);
    return nodes
      .filter((n) => matchesQuery(`${n.title} ${n.summary ?? ''} ${n.kind}`, text))
      .slice(0, 8);
  }, [nodes, mode, text]);

  // Labels, numbers and keywords live in src/lib/shortcuts.ts (shared with ⌘/ help).
  const actions = useMemo<QuickAction[]>(() => {
    const run: Record<QuickActionId, () => void> = {
      'add-concept': () => onAddNode('concept'),
      insights: onSurfaceInsights,
      fit: onFitView,
      'theme-light': () => onChangeTheme('light'),
      'theme-dark': () => onChangeTheme('dark'),
      'theme-system': () => onChangeTheme('system'),
      export: onOpenExport,
      shortcuts: onOpenShortcuts,
      // A new tab, so the map session (live voice, unsaved edits) carries on.
      stage: () => window.open('/stage', '_blank', 'noopener'),
    };
    const activeTheme: Partial<Record<QuickActionId, boolean>> = {
      'theme-light': theme === 'light',
      'theme-dark': theme === 'dark',
      'theme-system': theme === 'system',
    };
    return QUICK_ACTIONS.map((spec) => ({
      ...spec,
      label: spec.id === 'theme-system' ? `${spec.label} (currently ${systemTheme})` : spec.label,
      icon: ICONS[spec.id],
      accent: spec.id === 'insights',
      active: activeTheme[spec.id],
      run: run[spec.id],
    }));
  }, [theme, systemTheme, onAddNode, onSurfaceInsights, onFitView, onChangeTheme, onOpenExport, onOpenShortcuts]);

  const matchedActions = useMemo(() => filterActions(actions, text), [actions, text]);

  if (!open) return null;

  const total = matchedNodes.length + matchedActions.length;
  itemRefs.current.length = total;

  const selectNode = (id: string) => {
    onSelectNode(id);
    onClose();
  };
  const runAction = (action: QuickAction) => {
    action.run();
    onClose();
  };
  const runIndex = (index: number) => {
    if (index < matchedNodes.length) selectNode(matchedNodes[index].id);
    else runAction(matchedActions[index - matchedNodes.length]);
  };

  const focusAt = (index: number) => {
    if (index < 0) inputRef.current?.focus();
    else itemRefs.current[index]?.focus();
  };
  const focusSearch = (select = false) => {
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    if (select) input.select();
    else requestAnimationFrame(() => input.setSelectionRange(input.value.length, input.value.length));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.nativeEvent.isComposing) return;
    const inSearch = e.target === inputRef.current;
    const index = inSearch ? -1 : itemRefs.current.indexOf(e.target as HTMLButtonElement);

    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        e.preventDefault();
        focusAt(moveFocus(index, e.key === 'ArrowDown' ? 1 : -1, total));
        return;
      case 'Home':
      case 'End':
        if (inSearch || total === 0) return; // caret movement in the input
        e.preventDefault();
        focusAt(e.key === 'Home' ? 0 : total - 1);
        return;
      case 'Enter':
        if (inSearch && total > 0) {
          e.preventDefault();
          runIndex(0);
        }
        return; // results are native buttons
      case '/':
        if (inSearch) return;
        e.preventDefault();
        focusSearch(true);
        return;
      case 'Backspace':
        if (inSearch) return;
        e.preventDefault();
        setQuery((q) => q.slice(0, -1));
        focusSearch();
        return;
    }

    if (e.key === 'Meta' || e.key === 'Control') {
      setModHeld(true);
      return;
    }

    const digit = actionShortcut(e, { inSearch, query: text }); // ">" alone counts as empty
    if (digit !== null) {
      // ⌘N is a deliberate chord: it runs action N even when the query hides it.
      // A bare digit only runs an action that is visible.
      const pool = e.metaKey || e.ctrlKey ? actions : matchedActions;
      const action = pool.find((a) => a.shortcut === digit);
      if (action) {
        e.preventDefault();
        runAction(action);
      }
      return;
    }

    if (!inSearch && isPrintableKey(e)) {
      e.preventDefault();
      setQuery((q) => q + e.key);
      focusSearch();
    }
  };

  const enterHint = inputFocused && total > 0;

  return (
    <dialog
      ref={dialogRef}
      aria-label="Search nodes and quick commands"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/25 backdrop:backdrop-blur-[1px]"
    >
      <div
        className="flex h-full items-start justify-center px-4 pt-24"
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
          onKeyDown={handleKeyDown}
          onKeyUp={(e) => {
            if (!e.metaKey && !e.ctrlKey) setModHeld(false);
          }}
        >
          <div
            className="flex items-center gap-2.5 border-b px-4 py-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setInputFocused(true)}
              onBlur={() => setInputFocused(false)}
              placeholder="Jump to a node, or type > for actions only…"
              aria-label={mode === 'actions' ? 'Search quick actions' : 'Search nodes and quick actions'}
              aria-keyshortcuts="/"
              className="w-full bg-transparent text-sm outline-none"
              style={{ color: 'var(--ink-primary)' }}
            />
            {mode === 'actions' && (
              <span className="shrink-0 text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                Actions only
              </span>
            )}
            <Kbd className="shrink-0">ESC</Kbd>
          </div>

          <div className="max-h-80 overflow-y-auto p-2">
            {mode === 'all' && (
              <>
                <SectionLabel>Nodes on Canvas ({matchedNodes.length})</SectionLabel>
                {matchedNodes.length === 0 ? (
                  <p className="px-2.5 py-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                    No matching nodes found.
                  </p>
                ) : (
                  matchedNodes.map((n, i) => (
                    <button
                      key={n.id}
                      ref={(el) => {
                        itemRefs.current[i] = el;
                      }}
                      type="button"
                      onClick={() => selectNode(n.id)}
                      className={`${ROW} justify-between gap-3`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium" style={{ color: 'var(--ink-primary)' }}>
                          {n.title}
                        </div>
                        {n.summary && (
                          <div className="truncate text-[11px] font-normal" style={{ color: 'var(--ink-secondary)' }}>
                            {n.summary}
                          </div>
                        )}
                      </div>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <KindTag kind={n.kind} />
                        {enterHint && i === 0 && <Kbd aria-hidden="true">↵</Kbd>}
                      </span>
                    </button>
                  ))
                )}

                <div className="my-2 border-t" style={{ borderColor: 'var(--border-hairline)' }} />
              </>
            )}

            <SectionLabel>Quick Actions ({matchedActions.length})</SectionLabel>
            {matchedActions.length === 0 ? (
              <p className="px-2.5 py-2 text-xs" style={{ color: 'var(--ink-secondary)' }}>
                No matching actions.
              </p>
            ) : (
              matchedActions.map((action, j) => {
                const index = matchedNodes.length + j;
                const Icon = action.icon;
                return (
                  <button
                    key={action.id}
                    ref={(el) => {
                      itemRefs.current[index] = el;
                    }}
                    type="button"
                    onClick={() => runAction(action)}
                    aria-keyshortcuts={`${action.shortcut} Meta+${action.shortcut} Control+${action.shortcut}`}
                    aria-current={action.active ? 'true' : undefined}
                    className={`${ROW} justify-between`}
                    style={{ color: action.accent ? 'var(--accent-primary)' : 'var(--ink-primary)' }}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0"
                        style={action.accent ? undefined : { color: 'var(--ink-muted)' }}
                      />
                      <span className="truncate">{action.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      {action.active && (
                        <Check aria-hidden="true" className="h-3.5 w-3.5" style={{ color: 'var(--ink-secondary)' }} />
                      )}
                      {enterHint && index === 0 && <Kbd aria-hidden="true">↵</Kbd>}
                      <Kbd aria-hidden="true">
                        {modHeld ? `${MOD}${MOD === '⌘' ? '' : '+'}${action.shortcut}` : action.shortcut}
                      </Kbd>
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div
            aria-hidden="true"
            className="hidden items-center gap-3 border-t px-4 py-2 text-[11px] sm:flex"
            style={{ borderColor: 'var(--border-hairline)', color: 'var(--ink-muted)' }}
          >
            <Hint keys={['↑', '↓']}>navigate</Hint>
            <Hint keys={['↵']}>open</Hint>
            <Hint keys={[MOD, `1–${actions.length}`]}>action</Hint>
            <Hint keys={['/']}>search</Hint>
            <Hint keys={[`${MOD}${MOD === '⌘' ? '' : '+'}/`]}>all shortcuts</Hint>
          </div>
        </div>
      </div>
    </dialog>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="px-2.5 py-1 text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
      {children}
    </div>
  );
}

function Hint({ keys, children }: { keys: string[]; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1">
      {keys.map((k) => (
        <Kbd key={k}>{k}</Kbd>
      ))}
      <span>{children}</span>
    </span>
  );
}
