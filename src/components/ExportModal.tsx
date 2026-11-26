import { useMemo, useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import {
  exportSnapshotToMarkdown,
  type CanvasSnapshot,
} from '../../packages/core';

interface ExportModalProps {
  open: boolean;
  snapshot: CanvasSnapshot;
  onClose: () => void;
}

export function ExportModal({ open, snapshot, onClose }: ExportModalProps) {
  const [format, setFormat] = useState<'markdown' | 'json'>('markdown');
  const [copied, setCopied] = useState(false);

  const output = useMemo(() => {
    if (format === 'markdown') {
      return exportSnapshotToMarkdown(snapshot);
    }
    return JSON.stringify(snapshot, null, 2);
  }, [format, snapshot]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleDownload = () => {
    const slug = snapshot.session.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const ext = format === 'markdown' ? 'md' : 'json';
    const blob = new Blob([output], {
      type: format === 'markdown' ? 'text/markdown' : 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'chitva-ai-map'}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export spatial knowledge map"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-floating)',
        }}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <h2
              className="font-display text-base font-semibold"
              style={{ color: 'var(--ink-primary)' }}
            >
              Export Spatial Map
            </h2>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              Portable output grounded in @chitva-ai/core provenance
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-[var(--bg-subtle)]"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="flex items-center justify-between border-b px-5 py-2.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div
            className="flex items-center gap-1 rounded-lg p-0.5"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setFormat('markdown')}
              aria-pressed={format === 'markdown'}
              className="rounded-md px-3 py-1 text-xs font-medium"
              style={{
                backgroundColor:
                  format === 'markdown' ? 'var(--bg-surface)' : 'transparent',
                color:
                  format === 'markdown'
                    ? 'var(--ink-primary)'
                    : 'var(--ink-secondary)',
              }}
            >
              Markdown Brief
            </button>
            <button
              type="button"
              onClick={() => setFormat('json')}
              aria-pressed={format === 'json'}
              className="rounded-md px-3 py-1 text-xs font-medium"
              style={{
                backgroundColor:
                  format === 'json' ? 'var(--bg-surface)' : 'transparent',
                color:
                  format === 'json'
                    ? 'var(--ink-primary)'
                    : 'var(--ink-secondary)',
              }}
            >
              Canonical JSON
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            >
              {copied ? (
                <>
                  <Check
                    className="h-3.5 w-3.5"
                    style={{ color: 'var(--semantic-success)' }}
                  />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--ink-primary)',
                color: 'var(--bg-surface)',
              }}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download .{format === 'markdown' ? 'md' : 'json'}</span>
            </button>
          </div>
        </div>

        <pre
          className="flex-1 overflow-auto p-5 font-mono text-xs leading-5"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--ink-primary)',
          }}
        >
          {output}
        </pre>
      </div>
    </div>
  );
}
