/**
 * Typed token references for TS consumers (e.g. SVG canvas renderers that set
 * colours in JS). Values are `var(--…)` references, never raw colours, so they
 * follow the active theme. Names mirror tokens.css.
 */

export const tokens = {
  bgCanvas: 'var(--bg-canvas)',
  bgSurface: 'var(--bg-surface)',
  bgSubtle: 'var(--bg-subtle)',
  inkPrimary: 'var(--ink-primary)',
  inkSecondary: 'var(--ink-secondary)',
  inkMuted: 'var(--ink-muted)',
  borderHairline: 'var(--border-hairline)',
  accentPrimary: 'var(--accent-primary)',
  accentSecondary: 'var(--accent-secondary)',
  semanticSuccess: 'var(--semantic-success)',
  semanticWarning: 'var(--semantic-warning)',
  onAccent: 'var(--on-accent)',
  onInk: 'var(--on-ink)',
  focusRing: 'var(--focus-ring)',
  accentWash: 'var(--accent-wash)',
  canvasDot: 'var(--canvas-dot)',
  durationMicro: 'var(--duration-micro)',
  durationSpatial: 'var(--duration-spatial)',
  easeSpatial: 'var(--ease-spatial)',
} as const;

export type TokenName = keyof typeof tokens;
