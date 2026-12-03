import { Fragment, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { IconButton, Kbd } from '../../packages/ui';
import { currentPlatform } from '../lib/keyboard';
import {
  chordKeys,
  filterShortcutGroups,
  formatChord,
  QUICK_ACTION_GROUP,
  SHORTCUT_GROUPS,
  type ShortcutItem,
} from '../lib/shortcuts';

const ALL_GROUPS = [...SHORTCUT_GROUPS, QUICK_ACTION_GROUP];

const PLATFORM = currentPlatform();

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * ⌘/ (Ctrl+/) or "?" — every shortcut, grouped by where it applies, with a
 * search field (focused on open) that matches labels, synonyms and key names.
 * Native modal <dialog>: background inert; Esc clears the search, then closes;
 * focus returns to the opener.
 */
export function KeyboardShortcutsDialog({ open, onClose }: KeyboardShortcutsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const groups = useMemo(() => filterShortcutGroups(ALL_GROUPS, query, PLATFORM), [query]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    setQuery('');
    if (!dialog.open) dialog.showModal();
    searchRef.current?.focus();
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="shortcuts-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/25 backdrop:backdrop-blur-[1px]"
    >
      <div
        className="flex h-full items-start justify-center overflow-y-auto px-4 py-16"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className="w-full max-w-3xl overflow-hidden rounded-2xl border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-floating)',
            color: 'var(--ink-primary)',
          }}
        >
          <header
            className="flex items-center justify-between gap-3 border-b px-5 py-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <h2 id="shortcuts-title" className="text-sm font-semibold">
                Keyboard shortcuts
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                Press <Kbd>{formatChord('Mod+/', PLATFORM)}</Kbd> or <Kbd>?</Kbd> any time to open this list.
              </p>
            </div>
            <IconButton label="Close keyboard shortcuts" icon={<X />} onClick={onClose} />
          </header>

          <div
            className="flex items-center gap-2.5 border-b px-5 py-2.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <Search aria-hidden="true" className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-muted)' }} />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // First Esc clears the search; the next one closes the dialog.
                if (e.key === 'Escape' && query) {
                  e.preventDefault();
                  e.stopPropagation();
                  setQuery('');
                }
              }}
              placeholder="Search shortcuts — try “voice”, “undo” or “⌘K”"
              aria-label="Search keyboard shortcuts"
              aria-controls="shortcuts-results"
              className="w-full bg-transparent text-sm outline-none [&::-webkit-search-cancel-button]:hidden"
              style={{ color: 'var(--ink-primary)' }}
            />
          </div>

          <div id="shortcuts-results" className="px-5 py-4">
            {groups.length === 0 ? (
              <p role="status" className="py-6 text-center text-xs" style={{ color: 'var(--ink-secondary)' }}>
                No shortcuts match “{query.trim()}”.
              </p>
            ) : (
              <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
                {groups.map((group) => (
                  <Section key={group.title} title={group.title}>
                    {group.items.map((item, i) => (
                      <Row key={`${item.label}-${i}`} item={item} />
                    ))}
                  </Section>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h3
        className="mb-1.5 text-[11px] font-medium uppercase tracking-wide"
        style={{ color: 'var(--ink-muted)' }}
      >
        {title}
      </h3>
      <ul className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
        {children}
      </ul>
    </section>
  );
}

function Row({ item }: { item: ShortcutItem }) {
  return (
    <li
      className="flex items-center justify-between gap-4 py-1.5"
      style={{ borderColor: 'var(--border-hairline)' }}
    >
      <span className="min-w-0 text-xs">
        {item.label}
        {item.note && (
          <span className="block text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {item.note}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
        {item.keys.map((chord, i) => (
          <Fragment key={chord}>
            {i > 0 && <span>or</span>}
            {chordKeys(chord, PLATFORM).map((k) => (
              <Kbd key={k}>{k}</Kbd>
            ))}
          </Fragment>
        ))}
        {item.gesture && <span>{item.keys.length > 0 ? `+ ${item.gesture}` : item.gesture}</span>}
      </span>
    </li>
  );
}
