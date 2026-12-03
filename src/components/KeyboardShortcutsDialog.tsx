import { Fragment, useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton, Kbd } from '../../packages/ui';
import { currentPlatform } from '../lib/keyboard';
import {
  chordKeys,
  formatChord,
  QUICK_ACTIONS,
  SHORTCUT_GROUPS,
  type ShortcutItem,
} from '../lib/shortcuts';

const PLATFORM = currentPlatform();

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * ⌘/ (Ctrl+/) or "?" — every shortcut, grouped by where it applies.
 * Native modal <dialog>: background inert, Esc closes, focus returns to the opener.
 */
export function KeyboardShortcutsDialog({ open, onClose }: KeyboardShortcutsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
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

          <div className="grid gap-x-8 gap-y-5 px-5 py-4 sm:grid-cols-2">
            {SHORTCUT_GROUPS.map((group) => (
              <Section key={group.title} title={group.title}>
                {group.items.map((item, i) => (
                  <Row key={`${item.label}-${i}`} item={item} />
                ))}
              </Section>
            ))}

            <Section title="Quick actions (in search)">
              {QUICK_ACTIONS.map((action) => (
                <Row
                  key={action.id}
                  item={{ label: action.label, keys: [`Mod+${action.shortcut}`] }}
                />
              ))}
            </Section>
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
