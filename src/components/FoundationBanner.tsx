import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, X } from 'lucide-react';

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
      aria-label="Development milestone notice"
      className="relative z-40 w-full shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] select-none"
    >
      {/* Subtle architectural drafting thread along top edge */}
      <div
        aria-hidden="true"
        className="h-[1.5px] w-full bg-gradient-to-r from-transparent via-[var(--accent-primary)]/60 to-transparent"
      />

      <div className="flex h-9 items-center justify-between gap-4 px-5 text-xs">
        {/* Left / Center: Miniature spatial horizon glyph + narrative */}
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Bespoke 3-node Bézier graph glyph mirroring Map -> Graph -> Studio */}
          <svg
            aria-hidden="true"
            viewBox="0 0 44 14"
            className="h-3.5 w-11 shrink-0 overflow-visible"
            fill="none"
          >
            <path
              d="M 5 9 C 11 9, 14 4, 21 4"
              stroke="var(--accent-primary)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M 21 4 C 28 4, 31 9, 39 9"
              stroke="var(--ink-muted)"
              strokeWidth="1.25"
              strokeDasharray="2.2 2.2"
              strokeLinecap="round"
            />
            <circle cx="5" cy="9" r="3" fill="var(--accent-primary)" />
            <circle
              cx="21"
              cy="4"
              r="2.6"
              fill="var(--bg-surface)"
              stroke="var(--accent-primary)"
              strokeWidth="1.35"
            />
            <circle
              cx="39"
              cy="9"
              r="2.5"
              fill="var(--bg-subtle)"
              stroke="var(--ink-muted)"
              strokeWidth="1.2"
              strokeDasharray="1.8 1.5"
            />
          </svg>

          <span className="font-display font-semibold tracking-[-0.01em] text-[var(--ink-primary)] whitespace-nowrap shrink-0">
            Foundation in Progress
            <span className="text-[var(--accent-primary)]">…</span>
          </span>

          <span
            aria-hidden="true"
            className="hidden sm:inline text-[var(--ink-muted)] shrink-0"
          >
            ·
          </span>

          <span className="hidden sm:inline truncate text-[var(--ink-secondary)]">
            Drafting the first layer of conscious spatial intelligence — where
            live dialogue becomes human-owned structure.
          </span>

          <span
            aria-hidden="true"
            className="hidden xl:inline text-[var(--ink-muted)] shrink-0"
          >
            ·
          </span>

          <span
            aria-label="Product horizon: Map active, followed by Graph and Studio"
            className="hidden xl:inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--ink-muted)] whitespace-nowrap shrink-0"
          >
            <span className="font-medium text-[var(--accent-primary)]">
              Map
            </span>
            <span aria-hidden="true">→</span>
            <span>Graph</span>
            <span aria-hidden="true">→</span>
            <span>Studio</span>
          </span>
        </div>

        {/* Right: Interactive Field Note + Clean Dismiss */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setNoteOpen((prev) => !prev)}
            aria-expanded={noteOpen}
            aria-controls="chitva-foundation-note"
            className="inline-flex items-center gap-1 font-medium text-[var(--ink-primary)] underline-offset-4 transition-colors hover:text-[var(--accent-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] whitespace-nowrap shrink-0"
          >
            <span>Field Note</span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-150 ${
                noteOpen ? 'rotate-180 text-[var(--accent-primary)]' : ''
              }`}
            />
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss development banner"
            title="Hide banner"
            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Expandable Architectural Field Note Popover */}
      {noteOpen && (
        <div
          id="chitva-foundation-note"
          role="dialog"
          aria-label="Chitváài architectural horizon note"
          className="absolute right-5 top-10 z-50 w-[min(92vw,420px)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-floating)]"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-sm font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
              Chitvá ài — Architectural Field Note
            </h2>
            <span className="font-mono text-[11px] text-[var(--accent-primary)] whitespace-nowrap">
              चित्वा · Gathered Care
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            You are exploring an active foundation build of{' '}
            <strong className="font-medium text-[var(--ink-primary)]">
              Chitváài Map
            </strong>
            . AI proposes structure in terracotta; humans hold final truth and
            spatial ownership.
          </p>

          <div className="mt-4 space-y-2.5 border-t border-[var(--border-hairline)] pt-3.5 text-xs">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium text-[var(--ink-primary)]">
                01. Chitváài Map
              </span>
              <span className="text-[var(--accent-primary)] whitespace-nowrap">
                In active foundation
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--ink-secondary)]">
              Local-first Yjs CRDT graph, provenance-locked authorship, and live
              dialogue-to-node synthesis.
            </p>

            <div className="flex items-baseline justify-between gap-3 pt-1">
              <span className="font-medium text-[var(--ink-secondary)]">
                02. Chitváài Graph
              </span>
              <span className="text-[var(--ink-muted)] whitespace-nowrap">
                Next horizon
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium text-[var(--ink-secondary)]">
                03. Chitváài Studio
              </span>
              <span className="text-[var(--ink-muted)] whitespace-nowrap">
                Long-term horizon
              </span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3.5">
            <span className="text-[11px] text-[var(--ink-muted)]">
              {isRoadmapActive
                ? 'Roadmap session currently open on canvas'
                : 'Inspect the full horizon as a spatial graph'}
            </span>

            <button
              type="button"
              onClick={() => {
                onOpenRoadmapCanvas();
                setNoteOpen(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ink-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] whitespace-nowrap shrink-0"
            >
              <span>
                {isRoadmapActive ? 'Re-center Roadmap' : 'Explore Roadmap Map'}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
