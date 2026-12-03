import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, X } from 'lucide-react';
import { Button, IconButton, Surface, tokens, Wordmark } from '../../packages/ui';

interface FoundationBannerProps {
  isRoadmapActive: boolean;
  onOpenRoadmapCanvas: () => void;
  onDismiss: () => void;
}

export function FoundationBanner({
  isRoadmapActive,
  onOpenRoadmapCanvas,
  onDismiss,
}: FoundationBannerProps) {
  const [noteOpen, setNoteOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!noteOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setNoteOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNoteOpen(false);
      }
    };

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [noteOpen]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Foundation status notice"
      className="relative z-40 w-full shrink-0 border-b border-hairline bg-subtle select-none"
    >
      <div className="flex h-9 items-center justify-between gap-4 px-5 text-xs">
        {/* Left: Miniature 3-stage Bézier horizon glyph + strategy-aligned status */}
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Non-text SVG glyph: Ink = Live human-owned Map; Terracotta/Muted dashed = Exploring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 44 14"
            className="h-3.5 w-11 shrink-0 overflow-visible"
            fill="none"
          >
            <path
              d="M 5 9 C 11 9, 14 4, 21 4"
              stroke={tokens.inkPrimary}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M 21 4 C 28 4, 31 9, 39 9"
              stroke={tokens.inkMuted}
              strokeWidth="1.25"
              strokeDasharray="2.2 2.2"
              strokeLinecap="round"
            />
            <circle cx="5" cy="9" r="3" fill={tokens.inkPrimary} />
            <circle
              cx="21"
              cy="4"
              r="2.6"
              fill={tokens.bgSurface}
              stroke={tokens.accentPrimary}
              strokeWidth="1.35"
            />
            <circle
              cx="39"
              cy="9"
              r="2.5"
              fill={tokens.bgSubtle}
              stroke={tokens.inkMuted}
              strokeWidth="1.2"
              strokeDasharray="1.8 1.5"
            />
          </svg>

          <span className="font-display font-semibold tracking-[-0.01em] text-ink whitespace-nowrap shrink-0">
            Foundation in Progress…
          </span>

          <span
            aria-hidden="true"
            className="hidden sm:inline text-ink-secondary shrink-0"
          >
            ·
          </span>

          <span className="hidden sm:inline truncate text-ink-secondary">
            Building in the open — AI proposes structure, humans hold authorship
            and truth.
          </span>

          <span
            aria-hidden="true"
            className="hidden xl:inline text-ink-secondary shrink-0"
          >
            ·
          </span>

          <span
            aria-label="Stage status: Map is Live; Graph and Studio are Exploring"
            className="hidden xl:inline-flex items-center gap-1.5 font-mono text-[11px] text-ink-secondary whitespace-nowrap shrink-0"
          >
            <span className="font-medium text-ink">Map: Live</span>
            <span aria-hidden="true">→</span>
            <span>Graph &amp; Studio: Exploring</span>
          </span>
        </div>

        {/* Right: Field Note toggle + accessible IconButton dismiss */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setNoteOpen((prev) => !prev)}
            aria-expanded={noteOpen}
            aria-controls="chitva-foundation-note"
          >
            <span>Field Note</span>
            <ChevronDown
              aria-hidden="true"
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                noteOpen ? 'rotate-180' : ''
              }`}
            />
          </Button>

          <IconButton
            label="Dismiss foundation banner"
            size="sm"
            icon={<X />}
            onClick={onDismiss}
          />
        </div>
      </div>

      {/* Expandable Status & Strategy Popover (DESIGN.md v1.1 Surface + STRATEGY.md §5 labels) */}
      {noteOpen && (
        <Surface
          id="chitva-foundation-note"
          role="dialog"
          aria-label="Chitváài foundation status and direction"
          className="absolute right-5 top-10 z-50 w-[min(92vw,428px)] p-5"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-sm font-semibold tracking-[-0.01em] text-ink">
              <Wordmark /> — Foundation Note
            </h2>
            <span className="font-mono text-[11px] text-ink-secondary whitespace-nowrap">
              Open Source · Apache-2.0
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
            <strong className="font-medium text-ink">Chitváài Map</strong> is
            live today as an early single-browser thinking environment. AI
            stages proposals in terracotta; human-authored and verified nodes in
            ink are never overwritten.
          </p>

          <div className="mt-4 space-y-2.5 border-t border-hairline pt-3.5 text-xs">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium text-ink">01. Chitváài Map</span>
              <span className="font-medium text-ink whitespace-nowrap">
                Live · app.chitvaai.com
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-ink-secondary">
              Local-first Yjs CRDT canvas, tested authorship invariants, and
              bounded Gemini turn synthesis.
            </p>

            <div className="flex items-baseline justify-between gap-3 pt-1">
              <span className="font-medium text-ink">
                02. Open Foundation &amp; Eval Harness
              </span>
              <span className="text-ink-secondary whitespace-nowrap">
                In progress
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium text-ink-secondary">
                03. Chitváài Graph &amp; Studio
              </span>
              <span className="text-ink-secondary whitespace-nowrap">
                Exploring
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-hairline pt-3.5">
            <span className="text-[11px] text-ink-secondary">
              {isRoadmapActive
                ? 'Roadmap session open on canvas'
                : 'Inspect the direction as a spatial map'}
            </span>

            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                onOpenRoadmapCanvas();
                setNoteOpen(false);
              }}
            >
              <span>
                {isRoadmapActive ? 'Re-center Roadmap' : 'Explore Roadmap Map'}
              </span>
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Button>
          </div>
        </Surface>
      )}
    </div>
  );
}
