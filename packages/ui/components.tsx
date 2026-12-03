/**
 * @chitva-ai/ui — React primitives.
 *
 * Thin, typed wrappers over the framework-agnostic classes in components.css.
 * They exist to encode accessibility guarantees the CSS cannot:
 *   - buttons default to type="button" (no accidental form submits)
 *   - icon-only buttons REQUIRE an accessible label (enforced by the type)
 *   - decorative icons are hidden from assistive technology
 *
 * Styling lives in CSS so static pages (the website) share the exact same
 * look without React.
 */

import {
  forwardRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react';

const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ');

/* ── Button ───────────────────────────────────────────────────────────── */

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * `primary` = human-weight action (ink). `accent` = AI actions only
   * (synthesize, accept an AI draft) — the terracotta accent is reserved for AI.
   */
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  /** Leading icon; rendered decorative (aria-hidden). */
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'ghost', size = 'md', icon, className, type = 'button', children, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx('cv-button', `cv-button--${variant}`, size === 'sm' && 'cv-button--sm', className)}
      {...rest}
    >
      {icon && <Decorative>{icon}</Decorative>}
      {children}
    </button>
  );
});

/* ── IconButton ───────────────────────────────────────────────────────── */

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> {
  /** Accessible name. Required: an icon alone is not a name. */
  label: string;
  icon: ReactNode;
  size?: 'sm' | 'md';
  /** Toggle buttons: sets aria-pressed. */
  pressed?: boolean;
  /** Show `label` as a native tooltip (default true). */
  showTooltip?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, size = 'md', pressed, showTooltip = true, className, type = 'button', title, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      title={title ?? (showTooltip ? label : undefined)}
      className={cx('cv-icon-button', size === 'sm' && 'cv-icon-button--sm', className)}
      {...rest}
    >
      <Decorative>{icon}</Decorative>
    </button>
  );
});

/* ── MenuItem ─────────────────────────────────────────────────────────── */

export interface MenuItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: ReactNode;
  description?: ReactNode;
  /** Keyboard shortcut hint, e.g. "⌘K". */
  shortcut?: string;
  /** Visually active (keyboard-highlighted) item. */
  active?: boolean;
}

export const MenuItem = forwardRef<HTMLButtonElement, MenuItemProps>(function MenuItem(
  { icon, description, shortcut, active, className, type = 'button', children, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      data-active={active ? 'true' : undefined}
      className={cx('cv-menu-item', className)}
      {...rest}
    >
      {icon && <Decorative>{icon}</Decorative>}
      <span className="cv-menu-item__label">
        {children}
        {description && <span className="cv-menu-item__description">{description}</span>}
      </span>
      {shortcut && <Kbd>{shortcut}</Kbd>}
    </button>
  );
});

/* ── Kbd ──────────────────────────────────────────────────────────────── */

export function Kbd({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return <kbd className={cx('cv-kbd', className)} {...rest} />;
}

/* ── KindTag (DESIGN.md §5B) ──────────────────────────────────────────── */

export type NodeKindName = 'concept' | 'decision' | 'question' | 'evidence' | 'action' | 'insight';

export function KindTag({ kind, className, ...rest }: { kind: NodeKindName } & HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cx('cv-kind-tag', `cv-kind-tag--${kind}`, className)} {...rest}>
      {kind}
    </span>
  );
}

/* ── Surface ──────────────────────────────────────────────────────────── */

export function Surface({
  variant = 'floating',
  className,
  ...rest
}: { variant?: 'floating' | 'node' } & HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('cv-surface', variant === 'node' && 'cv-surface--node', className)} {...rest} />;
}

/* ── Wordmark ─────────────────────────────────────────────────────────── */

/** Two-tone wordmark: "Chitvá" (ink, human) + "ài" (accent, AI). */
export function Wordmark({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span className={cx('cv-wordmark', className)} {...rest}>
      Chitvá<span className="cv-wordmark__ai">ài</span>
    </span>
  );
}

/* ── internal ─────────────────────────────────────────────────────────── */

function Decorative({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" style={{ display: 'contents' }}>
      {children}
    </span>
  );
}
