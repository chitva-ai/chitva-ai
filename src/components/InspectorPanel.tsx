import { useEffect, useState } from 'react';
import {
  Check,
  Link2,
  Pin,
  PinOff,
  Trash2,
  X,
} from 'lucide-react';
import {
  EDGE_RELATION_LABELS,
  NODE_KIND_META,
  type DialogueTurn,
  type EdgeRelation,
  type NodeKind,
  type SemanticEdge,
  type ThoughtNode,
} from '../../packages/core';

interface InspectorPanelProps {
  selectedNode: ThoughtNode | null;
  selectedEdge: SemanticEdge | null;
  allNodes: ThoughtNode[];
  turns: DialogueTurn[];
  onClose: () => void;
  onUpdateNode: (
    nodeId: string,
    patch: { title?: string; summary?: string; kind?: NodeKind; pinned?: boolean }
  ) => void;
  onAcceptNode: (nodeId: string) => void;
  onDismissNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onCreateEdge: (params: {
    sourceId: string;
    targetId: string;
    relation: EdgeRelation;
  }) => void;
  onAcceptEdge: (edgeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

const ALL_KINDS: NodeKind[] = [
  'concept',
  'decision',
  'question',
  'evidence',
  'action',
  'insight',
];

const ALL_RELATIONS: EdgeRelation[] = [
  'supports',
  'contradicts',
  'branches_from',
  'resolves',
  'depends_on',
  'relates_to',
];

export function InspectorPanel({
  selectedNode,
  selectedEdge,
  allNodes,
  turns,
  onClose,
  onUpdateNode,
  onAcceptNode,
  onDismissNode,
  onDeleteNode,
  onCreateEdge,
  onAcceptEdge,
  onDeleteEdge,
}: InspectorPanelProps) {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [targetNodeId, setTargetNodeId] = useState('');
  const [relation, setRelation] = useState<EdgeRelation>('supports');

  useEffect(() => {
    if (selectedNode) {
      setTitle(selectedNode.title);
      setSummary(selectedNode.summary ?? '');
      const firstOther = allNodes.find((n) => n.id !== selectedNode.id);
      setTargetNodeId(firstOther?.id ?? '');
    }
  }, [selectedNode?.id, selectedNode?.title, selectedNode?.summary]);

  if (!selectedNode && !selectedEdge) return null;

  if (selectedEdge) {
    const src = allNodes.find((n) => n.id === selectedEdge.sourceId);
    const tgt = allNodes.find((n) => n.id === selectedEdge.targetId);
    const isDraftEdge = selectedEdge.authorship === 'ai_suggested';

    return (
      <aside
        aria-label="Selected connection inspector"
        className="pointer-events-auto absolute left-5 top-5 z-30 w-80 rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-floating)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-xs font-semibold uppercase tracking-[0.04em]"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Semantic Connection
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-[var(--bg-subtle)]"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-3 space-y-2 text-xs">
          <p style={{ color: 'var(--ink-primary)' }}>
            <span className="font-medium">{src?.title ?? 'Unknown'}</span>
          </p>
          <p
            className="font-mono text-[11px]"
            style={{ color: 'var(--accent-primary)' }}
          >
            → {selectedEdge.label || EDGE_RELATION_LABELS[selectedEdge.relation]} →
          </p>
          <p style={{ color: 'var(--ink-primary)' }}>
            <span className="font-medium">{tgt?.title ?? 'Unknown'}</span>
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
          {isDraftEdge ? (
            <button
              type="button"
              onClick={() => onAcceptEdge(selectedEdge.id)}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: '#FFFFFF',
              }}
            >
              <Check className="h-3.5 w-3.5" />
              <span>Verify Link</span>
            </button>
          ) : (
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Verified connection
            </span>
          )}
          <button
            type="button"
            onClick={() => onDeleteEdge(selectedEdge.id)}
            className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove</span>
          </button>
        </div>
      </aside>
    );
  }

  if (!selectedNode) return null;

  const isDraft = selectedNode.authorship === 'ai_suggested';
  const linkedTurns = turns.filter((t) =>
    selectedNode.provenance.sourceTurnIds.includes(t.id)
  );
  const otherNodes = allNodes.filter((n) => n.id !== selectedNode.id);

  return (
    <aside
      aria-label="Selected node inspector"
      className="pointer-events-auto absolute left-4 top-4 z-30 flex max-h-[calc(100%-88px)] w-[284px] flex-col overflow-y-auto rounded-2xl border p-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
        boxShadow: 'var(--shadow-floating)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium">
          <span style={{ color: 'var(--ink-secondary)' }}>
            {selectedNode.authorship === 'human'
              ? 'Human Authored'
              : selectedNode.authorship === 'ai_verified'
                ? 'Human Verified'
                : 'AI Suggested Draft'}
          </span>
          {selectedNode.position.pinned && (
            <>
              <span aria-hidden="true" style={{ color: 'var(--ink-muted)' }}>
                ·
              </span>
              <span style={{ color: 'var(--ink-muted)' }}>Pinned</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() =>
              onUpdateNode(selectedNode.id, {
                pinned: !selectedNode.position.pinned,
              })
            }
            aria-label={
              selectedNode.position.pinned ? 'Unpin node' : 'Pin node position'
            }
            title={
              selectedNode.position.pinned
                ? 'Unpin position'
                : 'Pin position (AI will never move)'
            }
            className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-[var(--bg-subtle)]"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {selectedNode.position.pinned ? (
              <Pin className="h-3.5 w-3.5" />
            ) : (
              <PinOff className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-[var(--bg-subtle)]"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* AI Draft Verification Banner */}
      {isDraft && (
        <div
          className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-dashed p-2.5"
          style={{
            borderColor: 'var(--accent-primary)',
            backgroundColor: 'var(--bg-canvas)',
          }}
        >
          <span className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            Promote draft to verified truth?
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onAcceptNode(selectedNode.id)}
              className="rounded-md px-2.5 py-1 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: '#FFFFFF',
              }}
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => onDismissNode(selectedNode.id)}
              className="rounded-md px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-subtle)]"
              style={{ color: 'var(--ink-secondary)' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Kind Selector */}
      <div className="mt-3">
        <label
          htmlFor="inspector-kind"
          className="block text-[11px] font-medium"
          style={{ color: 'var(--ink-muted)' }}
        >
          Node Type
        </label>
        <select
          id="inspector-kind"
          value={selectedNode.kind}
          onChange={(e) =>
            onUpdateNode(selectedNode.id, { kind: e.target.value as NodeKind })
          }
          className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent-primary)]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--ink-primary)',
          }}
        >
          {ALL_KINDS.map((k) => (
            <option key={k} value={k}>
              {NODE_KIND_META[k].label}
            </option>
          ))}
        </select>
      </div>

      {/* Editable Title */}
      <div className="mt-3">
        <label
          htmlFor="inspector-title"
          className="block text-[11px] font-medium"
          style={{ color: 'var(--ink-muted)' }}
        >
          Title
        </label>
        <input
          id="inspector-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => {
            if (title.trim() && title.trim() !== selectedNode.title) {
              onUpdateNode(selectedNode.id, { title: title.trim() });
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && title.trim()) {
              onUpdateNode(selectedNode.id, { title: title.trim() });
            }
          }}
          className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none focus:border-[var(--accent-primary)]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--ink-primary)',
          }}
        />
      </div>

      {/* Editable Summary */}
      <div className="mt-3">
        <label
          htmlFor="inspector-summary"
          className="block text-[11px] font-medium"
          style={{ color: 'var(--ink-muted)' }}
        >
          Context & Notes
        </label>
        <textarea
          id="inspector-summary"
          rows={3}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          onBlur={() => {
            if (summary.trim() !== (selectedNode.summary ?? '')) {
              onUpdateNode(selectedNode.id, { summary: summary.trim() });
            }
          }}
          placeholder="Add clarifying context or reasoning…"
          className="mt-1 w-full resize-none rounded-lg border p-2 text-xs leading-5 outline-none focus:border-[var(--accent-primary)]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
            color: 'var(--ink-primary)',
          }}
        />
      </div>

      {/* Quick Outgoing Semantic Edge Creator */}
      {otherNodes.length > 0 && (
        <div
          className="mt-4 border-t pt-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <span
            className="block text-[11px] font-medium"
            style={{ color: 'var(--ink-muted)' }}
          >
            Link to Another Node
          </span>
          <div className="mt-1.5 space-y-1.5">
            <select
              aria-label="Relationship type"
              value={relation}
              onChange={(e) => setRelation(e.target.value as EdgeRelation)}
              className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            >
              {ALL_RELATIONS.map((rel) => (
                <option key={rel} value={rel}>
                  {EDGE_RELATION_LABELS[rel]}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Target node"
                value={targetNodeId}
                onChange={(e) => setTargetNodeId(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--ink-primary)',
                }}
              >
                {otherNodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (targetNodeId) {
                    onCreateEdge({
                      sourceId: selectedNode.id,
                      targetId: targetNodeId,
                      relation,
                    });
                  }
                }}
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium shrink-0"
                style={{
                  backgroundColor: 'var(--ink-primary)',
                  color: 'var(--bg-surface)',
                }}
              >
                <Link2 className="h-3 w-3" />
                <span>Link</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Source Provenance */}
      {linkedTurns.length > 0 && (
        <div
          className="mt-4 border-t pt-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <span
            className="block text-[11px] font-medium"
            style={{ color: 'var(--ink-muted)' }}
          >
            Dialogue Provenance
          </span>
          <div className="mt-1.5 space-y-2">
            {linkedTurns.map((t) => (
              <div
                key={t.id}
                className="rounded-lg p-2 text-[11px] leading-4"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--ink-secondary)',
                }}
              >
                <span
                  className="font-medium"
                  style={{ color: 'var(--ink-primary)' }}
                >
                  {t.speaker}:{' '}
                </span>
                “{t.text}”
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Delete Node */}
      <div
        className="mt-4 flex items-center justify-between border-t pt-3"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <span className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
          {selectedNode.id.slice(0, 16)}
        </span>
        <button
          type="button"
          onClick={() => onDeleteNode(selectedNode.id)}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)]"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete</span>
        </button>
      </div>
    </aside>
  );
}
