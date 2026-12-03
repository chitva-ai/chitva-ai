import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Mic,
  MicOff,
  Play,
  Send,
  X,
} from 'lucide-react';
import {
  SAMPLE_LIVE_DIALOGUE,
  type DeltaLogEntry,
  type DialogueTurn,
} from '../../packages/core';
import { IconButton } from '../../packages/ui';
import { chordLabel, currentPlatform, isVoiceToggle } from '../lib/keyboard';

const PLATFORM = currentPlatform();
const VOICE_CHORD = chordLabel(PLATFORM, 'D');
const SUBMIT_CHORD = chordLabel(PLATFORM, '↵');

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface DialoguePanelProps {
  open: boolean;
  turns: DialogueTurn[];
  deltaLog: DeltaLogEntry[];
  selectedNodeTurnIds: Set<string>;
  isSynthesizing: boolean;
  synthesisError: string | null;
  lastLatencyMs: number | null;
  onClose: () => void;
  /** Opens the pane (⌘D starts voice even when the pane is closed). */
  onOpen: () => void;
  onClearError: () => void;
  onSubmitTurn: (params: {
    speaker: string;
    text: string;
    source: 'voice' | 'typed' | 'sample';
  }) => Promise<void>;
  onFocusTurnNodes: (nodeIds: string[]) => void;
  onFocusNode: (nodeId: string) => void;
}

export function DialoguePanel({
  open,
  turns,
  deltaLog,
  selectedNodeTurnIds,
  isSynthesizing,
  synthesisError,
  lastLatencyMs,
  onClose,
  onOpen,
  onClearError,
  onSubmitTurn,
  onFocusTurnNodes,
  onFocusNode,
}: DialoguePanelProps) {
  const [activeTab, setActiveTab] = useState<'transcript' | 'deltas'>('transcript');
  const [speaker, setSpeaker] = useState('Ananya (Systems)');
  const [utterance, setUtterance] = useState('');
  const [sampleCursor, setSampleCursor] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [interimVoice, setInterimVoice] = useState('');
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);
  const prevCountsRef = useRef({ turns: turns.length, deltas: deltaLog.length });

  useEffect(() => {
    const prev = prevCountsRef.current;
    if (turns.length > prev.turns || deltaLog.length > prev.deltas) {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    prevCountsRef.current = { turns: turns.length, deltas: deltaLog.length };
  }, [turns.length, deltaLog.length]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  // ⌘D / Ctrl+D toggles live voice from anywhere, like mute in Google Meet.
  const voiceShortcutRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isVoiceToggle(e, PLATFORM)) return;
      e.preventDefault(); // also suppresses the browser's bookmark dialog
      voiceShortcutRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleVoiceCapture = () => {
    setVoiceNote(null);

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setInterimVoice('');
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      setVoiceNote(
        'Live browser speech recognition is unavailable here. Type a turn below or step through a sample dialogue.'
      );
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event) => {
        let interim = '';
        let finalChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            finalChunk += res[0].transcript + ' ';
          } else {
            interim += res[0].transcript;
          }
        }
        setInterimVoice(interim);
        if (finalChunk.trim().length >= 4) {
          void onSubmitTurn({
            speaker,
            text: finalChunk.trim(),
            source: 'voice',
          });
        }
      };

      recognition.onerror = (ev) => {
        setVoiceNote(
          ev.error === 'not-allowed'
            ? 'Microphone access was blocked by the browser. You can still map typed turns below.'
            : `Microphone capture paused (${ev.error}).`
        );
        setIsListening(false);
        setInterimVoice('');
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimVoice('');
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setVoiceNote('Could not start browser microphone capture.');
      setIsListening(false);
    }
  };

  voiceShortcutRef.current = () => {
    // Starting from a closed pane opens it so the transcript is visible;
    // stopping never forces the pane open.
    if (!open && !isListening) onOpen();
    toggleVoiceCapture();
  };

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = utterance.trim();
    if (trimmed.length < 4 || isSynthesizing) return;
    setUtterance('');
    await onSubmitTurn({ speaker, text: trimmed, source: 'typed' });
  };

  const handlePlaySampleTurn = async () => {
    if (isSynthesizing) return;
    const line = SAMPLE_LIVE_DIALOGUE[sampleCursor % SAMPLE_LIVE_DIALOGUE.length];
    setSampleCursor((c) => c + 1);
    setSpeaker(line.speaker);
    await onSubmitTurn({
      speaker: line.speaker,
      text: line.text,
      source: 'sample',
    });
  };

  return (
    <aside
      aria-label="Live dialogue and synthesis stream"
      className="relative z-20 flex h-full w-full max-w-[368px] shrink-0 flex-col border-l"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Rail Header */}
      <div
        className="flex items-center justify-between border-b px-4 py-3"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h2
            className="font-display text-sm font-semibold tracking-[-0.01em]"
            style={{ color: 'var(--ink-primary)' }}
          >
            Live Dialogue Stream
          </h2>
          <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
            Gemini stages structured deltas · Humans own truth
          </p>
        </div>
        <IconButton
          label="Close dialogue panel"
          icon={<X />}
          onClick={onClose}
        />
      </div>

      {/* Segmented View Tabs */}
      <div
        className="flex items-center justify-between border-b px-4 py-2"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div
          className="flex items-center gap-1 rounded-lg p-0.5"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('transcript')}
            aria-pressed={activeTab === 'transcript'}
            className="rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
            style={{
              backgroundColor:
                activeTab === 'transcript' ? 'var(--bg-surface)' : 'transparent',
              color:
                activeTab === 'transcript'
                  ? 'var(--ink-primary)'
                  : 'var(--ink-secondary)',
            }}
          >
            Transcript{' '}
            <span className="font-mono text-[11px] tabular-nums opacity-70">
              {turns.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('deltas')}
            aria-pressed={activeTab === 'deltas'}
            className="rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
            style={{
              backgroundColor:
                activeTab === 'deltas' ? 'var(--bg-surface)' : 'transparent',
              color:
                activeTab === 'deltas'
                  ? 'var(--ink-primary)'
                  : 'var(--ink-secondary)',
            }}
          >
            Delta Log{' '}
            <span className="font-mono text-[11px] tabular-nums opacity-70">
              {deltaLog.length}
            </span>
          </button>
        </div>

        {lastLatencyMs !== null && (
          <span
            className="font-mono text-[11px] tabular-nums"
            style={{ color: 'var(--ink-muted)' }}
          >
            {(lastLatencyMs / 1000).toFixed(1)}s
          </span>
        )}
      </div>

      {/* Feed Content */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {synthesisError && (
          <div
            role="alert"
            className="rounded-lg border p-3 text-xs leading-5"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--semantic-warning)',
              color: 'var(--ink-primary)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  style={{ color: 'var(--semantic-warning)' }}
                />
                <span>{synthesisError}</span>
              </div>
              <button
                type="button"
                onClick={onClearError}
                aria-label="Dismiss error"
                className="shrink-0 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'transcript' ? (
          turns.length === 0 ? (
            <div className="py-10 text-center">
              <p
                className="text-sm font-medium"
                style={{ color: 'var(--ink-primary)' }}
              >
                No dialogue captured yet
              </p>
              <p
                className="mt-1 text-xs leading-5"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Speak with the microphone, enter an utterance below, or run a sample
                conversation turn to see live synthesis in action.
              </p>
            </div>
          ) : (
            turns.map((turn) => {
              const isLinkedToSelected = selectedNodeTurnIds.has(turn.id);
              const timeStr = new Date(turn.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div
                  key={turn.id}
                  className="rounded-xl border p-3 transition-colors"
                  style={{
                    backgroundColor: isLinkedToSelected
                      ? 'var(--bg-subtle)'
                      : 'var(--bg-canvas)',
                    borderColor: isLinkedToSelected
                      ? 'var(--accent-primary)'
                      : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className="font-medium"
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {turn.speaker}
                    </span>
                    <span
                      className="font-mono tabular-nums"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      {timeStr}
                    </span>
                  </div>
                  <p
                    className="mt-1.5 text-[13px] leading-[19px]"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    “{turn.text}”
                  </p>
                  {turn.linkedNodeIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onFocusTurnNodes(turn.linkedNodeIds)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium transition-opacity hover:opacity-80"
                      style={{ color: 'var(--accent-primary)' }}
                    >
                      <span>
                        {turn.linkedNodeIds.length} mapped{' '}
                        {turn.linkedNodeIds.length === 1 ? 'node' : 'nodes'}
                      </span>
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })
          )
        ) : deltaLog.length === 0 ? (
          <div className="py-10 text-center">
            <p
              className="text-sm font-medium"
              style={{ color: 'var(--ink-primary)' }}
            >
              No synthesis deltas yet
            </p>
            <p
              className="mt-1 text-xs leading-5"
              style={{ color: 'var(--ink-secondary)' }}
            >
              Every Gemini turn emits deterministic JSON deltas (ADD_NODE,
              PROPOSE_EDGE, MERGE_CONCEPT, FLAG_OPEN_QUESTION) logged here.
            </p>
          </div>
        ) : (
          [...deltaLog].reverse().map((entry) => {
            const statusColor =
              entry.status === 'applied'
                ? 'var(--semantic-success)'
                : entry.status === 'protected'
                  ? 'var(--accent-primary)'
                  : 'var(--ink-muted)';
            const summaryTitle =
              entry.delta.op === 'ADD_NODE' ||
              entry.delta.op === 'FLAG_OPEN_QUESTION'
                ? entry.delta.title
                : entry.delta.op === 'PROPOSE_EDGE'
                  ? `${entry.delta.sourceRef} → ${entry.delta.relation} → ${entry.delta.targetRef}`
                  : `Merge into ${entry.delta.targetNodeId}`;

            return (
              <div
                key={entry.id}
                className="rounded-xl border p-3 text-xs"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono text-[11px] font-medium"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {entry.delta.op}
                  </span>
                  <span
                    className="text-[11px] font-medium capitalize"
                    style={{ color: statusColor }}
                  >
                    {entry.status}
                  </span>
                </div>
                <p
                  className="mt-1 text-[12px] leading-[17px]"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  {summaryTitle}
                </p>
                {entry.note && (
                  <p
                    className="mt-1 text-[11px]"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    {entry.note}
                  </p>
                )}
                {entry.resultNodeId && (
                  <button
                    type="button"
                    onClick={() => onFocusNode(entry.resultNodeId!)}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    <span>Locate on canvas</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })
        )}

        {interimVoice && (
          <div
            className="rounded-xl border border-dashed p-3 text-xs italic"
            style={{
              borderColor: 'var(--accent-primary)',
              color: 'var(--ink-secondary)',
            }}
          >
            Listening: “{interimVoice}…”
          </div>
        )}

        <div ref={feedEndRef} />
      </div>

      {/* Composer Footer */}
      <div
        className="border-t p-3.5 space-y-2.5"
        style={{
          borderColor: 'var(--border-hairline)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        {voiceNote && (
          <p className="text-[11px] leading-4" style={{ color: 'var(--semantic-warning)' }}>
            {voiceNote}
          </p>
        )}

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={toggleVoiceCapture}
            aria-pressed={isListening}
            aria-keyshortcuts="Meta+D Control+D"
            title={`${isListening ? 'Stop listening' : 'Start live voice'} (${VOICE_CHORD})`}
            className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: isListening
                ? 'var(--accent-primary)'
                : 'var(--bg-canvas)',
              borderColor: isListening
                ? 'var(--accent-primary)'
                : 'var(--border-hairline)',
              color: isListening ? 'var(--on-accent)' : 'var(--ink-primary)',
            }}
          >
            {isListening ? (
              <>
                <MicOff className="h-3.5 w-3.5" />
                <span>Stop Listening</span>
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                <span>Live Voice</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePlaySampleTurn}
            disabled={isSynthesizing}
            className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--ink-secondary)',
            }}
          >
            <Play className="h-3 w-3" />
            <span>
              Next Sample Turn ({(sampleCursor % SAMPLE_LIVE_DIALOGUE.length) + 1}/
              {SAMPLE_LIVE_DIALOGUE.length})
            </span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex items-center gap-2">
            <label htmlFor="chitva-speaker" className="sr-only">
              Speaker name
            </label>
            <input
              id="chitva-speaker"
              type="text"
              value={speaker}
              onChange={(e) => setSpeaker(e.target.value)}
              placeholder="Speaker"
              className="w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none focus:border-[var(--ink-primary)]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            />
          </div>

          <div className="relative">
            <label htmlFor="chitva-utterance" className="sr-only">
              Dialogue utterance to map
            </label>
            <textarea
              id="chitva-utterance"
              rows={3}
              value={utterance}
              onChange={(e) => setUtterance(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleSubmit(e);
                }
              }}
              placeholder="Share a spoken thought, decision, or tension to map onto the canvas…"
              className="w-full resize-none rounded-lg border p-2.5 text-xs leading-5 outline-none focus:border-[var(--ink-primary)]"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--ink-primary)',
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {SUBMIT_CHORD} to synthesize · {VOICE_CHORD} voice
            </span>
            <button
              type="submit"
              disabled={utterance.trim().length < 4 || isSynthesizing}
              className="flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-45"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--on-accent)',
              }}
            >
              <Send className="h-3.5 w-3.5" />
              <span>{isSynthesizing ? 'Mapping…' : 'Map Turn'}</span>
            </button>
          </div>
        </form>
      </div>
    </aside>
  );
}
