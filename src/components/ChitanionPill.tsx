import { useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CHITANION_WARMUP_STEPS,
  getActiveChitcodeStep,
  type ChitanionState,
  type ChitcodeCommand,
} from '../../packages/core';
import { Button, Kbd } from '../../packages/ui';
import { ChitanionEmblem } from './ChitanionEmblem';

interface ChitanionPillProps {
  state: ChitanionState;
  canUndo: boolean;
  onStartGuidingNow: () => void;
  onApplyChitcode: (command: ChitcodeCommand) => void;
  onHoverCommand: (command: ChitcodeCommand | null) => void;
  onUndoLastMove: () => void;
  onSkipWarmup: () => void;
  onFinishToFreshCanvas: () => void;
  onFinishStayOnMap: () => void;
  onReplayWarmup: () => void;
}

export function ChitanionPill({
  state,
  canUndo,
  onStartGuidingNow,
  onApplyChitcode,
  onHoverCommand,
  onUndoLastMove,
  onSkipWarmup,
  onFinishToFreshCanvas,
  onFinishStayOnMap,
  onReplayWarmup,
}: ChitanionPillProps) {
  const [quietMenuOpen, setQuietMenuOpen] = useState(false);
  const quietContainerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const activeStep = getActiveChitcodeStep(state);

  useEffect(() => {
    if (!quietMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        quietContainerRef.current &&
        !quietContainerRef.current.contains(e.target as Node)
      ) {
        setQuietMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuietMenuOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [quietMenuOpen]);

  const motionProps = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: -6, scale: 0.98 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -4, scale: 0.98 },
        transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <div
      ref={quietContainerRef}
      role="region"
      aria-label="Chitanion companion"
      aria-live="polite"
      className="pointer-events-none absolute right-4 top-4 z-30 flex flex-col items-end"
    >
      <AnimatePresence mode="wait">
        {/* 1. Calm Arrival: Quiet Listening Pill */}
        {state.mode === 'listening' && (
          <motion.div
            key="chitanion-listening"
            {...motionProps}
            data-testid="chitanion-pill-listening"
            className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-hairline bg-surface py-1.5 pl-2.5 pr-3 shadow-floating select-none"
          >
            <button
              type="button"
              onClick={onStartGuidingNow}
              className="flex items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] rounded-full"
            >
              <ChitanionEmblem alive size={22} />
              <span className="text-xs font-medium text-ink whitespace-nowrap">
                Listening quietly…
              </span>
            </button>

            <span aria-hidden="true" className="text-xs text-ink-muted">
              ·
            </span>

            <button
              type="button"
              onClick={onSkipWarmup}
              className="text-xs text-ink-secondary transition-colors hover:text-ink whitespace-nowrap"
            >
              Skip warm-up
            </button>
          </motion.div>
        )}

        {/* 2. Guided Chitcode Moments (Steps 1–3) */}
        {state.mode === 'guiding' && activeStep && (
          <motion.div
            key={`chitanion-step-${activeStep.id}`}
            {...motionProps}
            data-testid={`chitanion-step-${activeStep.index}`}
            className="pointer-events-auto w-[min(348px,calc(100vw-2rem))] rounded-[16px] border border-hairline bg-surface p-3.5 shadow-floating select-none"
          >
            {/* Header Row: Split-Brain Emblem + Companion Name + Step Index + Skip */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ChitanionEmblem
                  alive
                  previewing={state.hoveredCommand === activeStep.command}
                  size={22}
                />
                <span className="font-display text-xs font-semibold tracking-[-0.01em] text-ink whitespace-nowrap">
                  Chitanion
                </span>
                <span aria-hidden="true" className="text-xs text-ink-muted">
                  ·
                </span>
                <span className="font-mono text-[11px] tabular-nums text-ink-secondary whitespace-nowrap">
                  {activeStep.index} of {CHITANION_WARMUP_STEPS.length}
                </span>
              </div>

              <button
                type="button"
                onClick={onSkipWarmup}
                className="text-[11px] font-medium text-ink-secondary transition-colors hover:text-ink whitespace-nowrap shrink-0"
              >
                Skip warm-up
              </button>
            </div>

            {/* Calm Human Observation */}
            <p className="mt-2.5 text-[13px] leading-[19px] text-ink-secondary">
              {activeStep.observation}
            </p>

            {/* 1-Click Consent Chitcode Action (Hover triggers live canvas preview) */}
            <div className="mt-3">
              <button
                type="button"
                data-testid={`chitcode-apply-${activeStep.index}`}
                onClick={() => {
                  onHoverCommand(null);
                  onApplyChitcode(activeStep.command);
                }}
                onMouseEnter={() => onHoverCommand(activeStep.command)}
                onMouseLeave={() => onHoverCommand(null)}
                onFocus={() => onHoverCommand(activeStep.command)}
                onBlur={() => onHoverCommand(null)}
                className="group flex w-full items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left text-xs font-medium transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--on-accent)',
                }}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <code
                    className="font-mono text-[11px] font-semibold"
                    style={{ color: 'var(--on-accent)' }}
                  >
                    {activeStep.command}
                  </code>
                  <span aria-hidden="true" className="opacity-60">
                    ·
                  </span>
                  <span className="truncate">{activeStep.actionLabel}</span>
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                />
              </button>
            </div>

            {/* Quiet Reversibility & Hover Preview Footer */}
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-hairline pt-2 text-[11px] text-ink-secondary">
              <span className="min-w-0 truncate">
                {state.hoveredCommand === activeStep.command
                  ? activeStep.previewHint
                  : 'Hover to preview · reversible'}
              </span>

              <div className="flex items-center gap-2 shrink-0">
                {canUndo && state.undoStack.length > 0 ? (
                  <button
                    type="button"
                    onClick={onUndoLastMove}
                    className="inline-flex items-center gap-1 font-medium text-ink transition-opacity hover:opacity-80 whitespace-nowrap"
                  >
                    <Undo2 aria-hidden="true" className="h-3 w-3" />
                    <span>Undo</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <Kbd>⌘Z</Kbd>
                    <Kbd>Esc</Kbd>
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* 3. Clean Handoff after Step 3 */}
        {state.mode === 'handoff' && (
          <motion.div
            key="chitanion-handoff"
            {...motionProps}
            data-testid="chitanion-handoff"
            className="pointer-events-auto w-[min(348px,calc(100vw-2rem))] rounded-[16px] border border-hairline bg-surface p-3.5 shadow-floating select-none"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ChitanionEmblem alive={false} size={22} />
                <span className="font-display text-xs font-semibold tracking-[-0.01em] text-ink">
                  Chitanion
                </span>
                <span aria-hidden="true" className="text-xs text-ink-muted">
                  ·
                </span>
                <span className="text-[11px] text-ink-secondary">
                  Warm-up complete
                </span>
              </div>

              {canUndo && (
                <button
                  type="button"
                  onClick={onUndoLastMove}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-secondary transition-colors hover:text-ink whitespace-nowrap"
                >
                  <Undo2 aria-hidden="true" className="h-3 w-3" />
                  <span>Undo</span>
                </button>
              )}
            </div>

            <p className="mt-2 text-[13px] leading-[19px] text-ink-secondary">
              Tangent parked, trade-off named, and decision anchored. Ready for
              a fresh canvas whenever you are—I’ll settle quietly here.
            </p>

            <div className="mt-3 flex items-center justify-between gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={onFinishToFreshCanvas}
                className="flex-1"
              >
                Start fresh canvas
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onFinishStayOnMap}
              >
                Stay here
              </Button>
            </div>
          </motion.div>
        )}

        {/* 4. Quiet Mode: Minimal Peripheral Presence */}
        {state.mode === 'quiet' && (
          <motion.div
            key="chitanion-quiet"
            {...motionProps}
            className="pointer-events-auto relative flex flex-col items-end"
          >
            <button
              type="button"
              data-testid="chitanion-pill-quiet"
              onClick={() => setQuietMenuOpen((open) => !open)}
              aria-expanded={quietMenuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-full border border-hairline bg-surface py-1.5 pl-2.5 pr-3.5 text-xs font-medium text-ink-secondary shadow-floating transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] select-none"
            >
              <ChitanionEmblem alive={false} size={20} />
              <span className="whitespace-nowrap">Listening quietly…</span>
            </button>

            {quietMenuOpen && (
              <div
                role="menu"
                className="mt-2 w-60 rounded-xl border border-hairline bg-surface p-1.5 shadow-floating select-none"
              >
                <div className="px-2.5 py-1.5 text-[11px] leading-4 text-ink-secondary">
                  Chitanion stays peripheral until you invite a structural move.
                </div>
                <div className="my-1 border-t border-hairline" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setQuietMenuOpen(false);
                    onReplayWarmup();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-subtle"
                >
                  <RotateCcw
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-ink-secondary"
                  />
                  <span>Replay 3-step warm-up</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setQuietMenuOpen(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
                >
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Keep listening quietly</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
