import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  GitBranch,
  Link2,
  Pin,
  X,
} from 'lucide-react';
import {
  NODE_CARD_HEIGHT,
  NODE_CARD_WIDTH,
  NODE_KIND_META,
  type NodeKind,
  type ThoughtNode,
} from '../../packages/core';

interface NodeCardProps {
  node: ThoughtNode;
  isSelected: boolean;
  isDimmed: boolean;
  isHighlighted: boolean;
  isRecentlySynthesized: boolean;
  isConnectSource: boolean;
  connectMode: boolean;
  zoom: number;
  onSelect: (nodeId: string) => void;
  onMoveStart: (nodeId: string) => void;
  onMove: (nodeId: string, x: number, y: number) => void;
  onMoveEnd: (nodeId: string, x: number, y: number) => void;
  onInlineUpdateTitle: (nodeId: string, title: string) => void;
  onAcceptDraft: (nodeId: string) => void;
  onDismissDraft: (nodeId: string) => void;
  onBranchChild: (nodeId: string) => void;
  onStartConnect: (nodeId: string) => void;
}

function getKindColor(kind: NodeKind): string {
  switch (kind) {
    case 'decision':
      return 'var(--semantic-success)';
    case 'question':
      return 'var(--semantic-warning)';
    case 'insight':
      return 'var(--accent-primary)';
    case 'action':
      return 'var(--accent-secondary)';
    case 'evidence':
      return 'var(--ink-secondary)';
    case 'concept':
    default:
      return 'var(--ink-secondary)';
  }
}

export function NodeCard({
  node,
  isSelected,
  isDimmed,
  isHighlighted,
  isRecentlySynthesized,
  isConnectSource,
  connectMode,
  zoom,
  onSelect,
  onMoveStart,
  onMove,
  onMoveEnd,
  onInlineUpdateTitle,
  onAcceptDraft,
  onDismissDraft,
  onBranchChild,
  onStartConnect,
}: NodeCardProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(node.title);
  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    nodeX: number;
    nodeY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    setDraftTitle(node.title);
  }, [node.title]);

  const isDraft = node.authorship === 'ai_suggested';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || isEditing) return;
    if ((e.target as HTMLElement).closest('button, input, textarea')) return;

    e.stopPropagation();

    if (connectMode) {
      onSelect(node.id);
      return;
    }

    onSelect(node.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOriginRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      nodeX: node.position.x,
      nodeY: node.position.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) return;

    const dx = (e.clientX - origin.pointerX) / zoom;
    const dy = (e.clientY - origin.pointerY) / zoom;
    if (!origin.moved && Math.hypot(dx, dy) < 4) return;

    if (!origin.moved) {
      origin.moved = true;
      setIsDragging(true);
      onMoveStart(node.id);
    }

    onMove(node.id, Math.round(origin.nodeX + dx), Math.round(origin.nodeY + dy));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (origin.moved) {
      const dx = (e.clientX - origin.pointerX) / zoom;
      const dy = (e.clientY - origin.pointerY) / zoom;
      onMoveEnd(
        node.id,
        Math.round(origin.nodeX + dx),
        Math.round(origin.nodeY + dy)
      );
    }
    dragOriginRef.current = null;
    setIsDragging(false);
  };

  const commitInlineTitle = () => {
    setIsEditing(false);
    const cleaned = draftTitle.trim();
    if (cleaned && cleaned !== node.title) {
      onInlineUpdateTitle(node.id, cleaned);
    } else {
      setDraftTitle(node.title);
    }
  };

  const borderStyle = isSelected || isConnectSource
    ? '2px solid var(--accent-primary)'
    : isDraft
      ? '1.5px dashed color-mix(in srgb, var(--accent-primary) 65%, transparent)'
      : '1.5px solid color-mix(in srgb, var(--ink-primary) 72%, transparent)';

  const boxShadow = isRecentlySynthesized || isHighlighted
    ? 'var(--ring-live), var(--shadow-node)'
    : isSelected
      ? 'var(--shadow-floating)'
      : 'var(--shadow-node)';

  const authorshipText =
    node.authorship === 'human'
      ? 'Human'
      : node.authorship === 'ai_verified'
        ? 'Verified'
        : 'AI draft';

  return (
    <div
      data-testid={`thought-node-${node.id}`}
      data-authorship={node.authorship}
      data-kind={node.kind}
      role="article"
      aria-label={`${NODE_KIND_META[node.kind].label}: ${node.title}, ${authorshipText}`}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setIsEditing(true);
      }}
      onKeyDown={(e) => {
        if (isEditing) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          setIsEditing(true);
        } else if (e.key === 'Tab' && !e.shiftKey) {
          e.preventDefault();
          onBranchChild(node.id);
        }
      }}
      className={`group absolute flex flex-col justify-between rounded-[12px] p-4 outline-none select-none ${
        isDragging ? 'chitva-dragging cursor-grabbing z-30' : 'chitva-node-transition cursor-grab'
      } ${isSelected ? 'z-20' : 'z-10'}`}
      style={{
        width: `${NODE_CARD_WIDTH}px`,
        minHeight: `${NODE_CARD_HEIGHT}px`,
        transform: `translate3d(${node.position.x}px, ${node.position.y}px, 0)`,
        backgroundColor: 'var(--bg-surface)',
        border: borderStyle,
        boxShadow,
        opacity: isDimmed ? 0.28 : 1,
      }}
    >
      {/* Top Eyebrow Metadata (Clean Unboxed Text, Zero Pills) */}
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-medium">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="tracking-[0.04em] uppercase"
              style={{ color: getKindColor(node.kind) }}
            >
              {NODE_KIND_META[node.kind].label}
            </span>
            <span aria-hidden="true" style={{ color: 'var(--ink-muted)' }}>
              ·
            </span>
            <span
              style={{
                color: isDraft ? 'var(--accent-primary)' : 'var(--ink-muted)',
              }}
            >
              {authorshipText}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {node.position.pinned && (
              <span
                title="Pinned by human author"
                className="flex items-center"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Pin className="h-3 w-3" />
              </span>
            )}
            {isDraft && node.provenance.confidence !== undefined && (
              <span
                className="font-mono text-[10px] tabular-nums"
                style={{ color: 'var(--ink-muted)' }}
              >
                {Math.round(node.provenance.confidence * 100)}%
              </span>
            )}
          </div>
        </div>

        {/* Title (Direct Inline Editing on Enter or Double-Click) */}
        {isEditing ? (
          <textarea
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitInlineTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                commitInlineTitle();
              } else if (e.key === 'Escape') {
                setDraftTitle(node.title);
                setIsEditing(false);
              }
            }}
            rows={2}
            autoFocus
            aria-label={`Edit title for ${node.title}`}
            className="font-display w-full resize-none rounded-md border px-1.5 py-1 text-[15px] leading-[20px] font-semibold outline-none"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--accent-primary)',
              color: 'var(--ink-primary)',
            }}
          />
        ) : (
          <h3
            className="font-display text-[15px] leading-[20px] font-semibold tracking-[-0.01em]"
            style={{ color: 'var(--ink-primary)' }}
          >
            {node.title}
          </h3>
        )}

        {node.summary && (
          <p
            className="mt-1.5 line-clamp-2 text-[13px] leading-[18px]"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {node.summary}
          </p>
        )}
      </div>

      {/* Footer: AI Draft Verification Actions OR Subtle Hover Affordances */}
      <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-transparent">
        {isDraft ? (
          <div className="flex w-full items-center justify-between gap-2 pt-1.5 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAcceptDraft(node.id);
              }}
              aria-label={`Accept AI draft "${node.title}"`}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--on-accent)',
              }}
            >
              <Check className="h-3.5 w-3.5" />
              <span>Accept</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismissDraft(node.id);
              }}
              aria-label={`Dismiss AI draft "${node.title}"`}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)]"
              style={{ color: 'var(--ink-secondary)' }}
            >
              <X className="h-3.5 w-3.5" />
              <span>Dismiss</span>
            </button>
          </div>
        ) : (
          <div className="flex w-full items-center justify-between text-[11px]">
            <span style={{ color: 'var(--ink-muted)' }}>
              {node.provenance.sourceTurnIds.length > 0
                ? `${node.provenance.sourceTurnIds.length} source ${
                    node.provenance.sourceTurnIds.length === 1 ? 'turn' : 'turns'
                  }`
                : 'Direct note'}
            </span>
            <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStartConnect(node.id);
                }}
                aria-label={`Connect from "${node.title}"`}
                title="Connect to another node"
                className="flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-subtle)]"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onBranchChild(node.id);
                }}
                aria-label={`Branch child from "${node.title}"`}
                title="Branch child node (Tab)"
                className="flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-subtle)]"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <GitBranch className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
