/**
 * Session setup: the creative brief that guides every interpretation. Sensible
 * defaults, one-click example (the Chitváài talk), and nothing required beyond
 * a title.
 */

import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ExternalLink, Sparkles, Wand2 } from 'lucide-react';
import { Button, Surface } from '../../packages/ui';
import { FEEDBACK_URL } from './feedback';
import {
  DEFAULT_BRIEF,
  DEMO_BRIEF,
  METAPHOR_OPTIONS,
  MOOD_OPTIONS,
  NATURE_OPTIONS,
  STYLE_OPTIONS,
  type CreativeBrief,
  type InterpreterMode,
} from '../../packages/stage';

interface SessionSetupProps {
  initial?: CreativeBrief;
  initialMode?: InterpreterMode;
  onStart(brief: CreativeBrief, mode: InterpreterMode): void;
}

export function SessionSetup({ initial, initialMode = 'auto', onStart }: SessionSetupProps) {
  const [brief, setBrief] = useState<CreativeBrief>(initial ?? DEFAULT_BRIEF);
  const [mode, setMode] = useState<InterpreterMode>(initialMode);
  const [titleError, setTitleError] = useState(false);
  const set = <K extends keyof CreativeBrief>(key: K, value: CreativeBrief[K]) => {
    setBrief((b) => ({ ...b, [key]: value }));
    if (key === 'title') setTitleError(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (brief.title.trim().length < 2) {
      setTitleError(true);
      document.getElementById('stage-title')?.focus();
      return;
    }
    onStart(brief, mode);
  };

  return (
    <main className="cv-stage-setup">
      <div className="cv-stage-setup__inner">
        <header>
          <a className="cv-stage-link" href="/">
            <ArrowLeft size={14} aria-hidden="true" /> Back to the map
          </a>
          <p className="cv-stage-eyebrow" style={{ marginBlockStart: 'var(--space-6)' }}>
            Chitváài · Live Art Stage <span className="cv-stage-badge">Prototype</span>
          </p>
          <h1>Set the stage</h1>
          <p className="cv-stage-setup__lead">
            Describe your talk. As you speak (for now, type), the stage interprets each line against this brief and grows one
            hand-drawn artwork: no clip art, no starting over, just a drawing that evolves with your story.
          </p>
          <p className="cv-stage-setup__note">
            This is an early prototype, and your impressions shape what comes next.{' '}
            <a className="cv-stage-link" href={FEEDBACK_URL} target="_blank" rel="noreferrer">
              Share feedback <ExternalLink size={12} aria-hidden="true" />
              <span className="cv-stage-sr"> (opens GitHub Discussions in a new tab)</span>
            </a>
          </p>
        </header>

        <Surface className="cv-stage-example">
          <div>
            <strong>Try the example session: “Introducing Chitváài”</strong>
            <p>A tree of life that grows from a seed of curiosity as the talk unfolds. Includes an eight-line demo script.</p>
          </div>
          <Button
            variant="secondary"
            icon={<Sparkles />}
            onClick={() => {
              setBrief(DEMO_BRIEF);
              setTitleError(false);
            }}
          >
            Use the example
          </Button>
        </Surface>

        <form className="cv-surface cv-stage-form" onSubmit={submit} aria-labelledby="stage-form-title" noValidate>
            <h2 id="stage-form-title" className="cv-stage-sr">
              Creative brief
            </h2>
            <Field id="stage-title" label="Session title" wide error={titleError ? 'Give the session a title (two characters or more).' : undefined}>
              <input
                id="stage-title"
                value={brief.title}
                onChange={(e) => set('title', e.target.value)}
                placeholder="Introducing our product"
                maxLength={80}
                required
                aria-invalid={titleError}
                aria-describedby={titleError ? 'stage-title-error' : undefined}
                autoFocus
              />
            </Field>
            <Field id="stage-topic" label="Topic">
              <input id="stage-topic" value={brief.topic} onChange={(e) => set('topic', e.target.value)} placeholder="What the talk is about" maxLength={160} />
            </Field>
            <Field id="stage-theme" label="Theme">
              <input id="stage-theme" value={brief.theme} onChange={(e) => set('theme', e.target.value)} placeholder="The idea that runs through it" maxLength={120} />
            </Field>
            <Field id="stage-nature" label="Nature of the session">
              <input id="stage-nature" list="stage-nature-options" value={brief.nature} onChange={(e) => set('nature', e.target.value)} maxLength={80} />
              <datalist id="stage-nature-options">
                {NATURE_OPTIONS.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            </Field>
            <Field id="stage-audience" label="Audience">
              <input id="stage-audience" value={brief.audience} onChange={(e) => set('audience', e.target.value)} placeholder="Who is in the room" maxLength={120} />
            </Field>
            <Field id="stage-outcome" label="Intended outcome">
              <input id="stage-outcome" value={brief.outcome} onChange={(e) => set('outcome', e.target.value)} placeholder="What they should feel or do after" maxLength={160} />
            </Field>
            <Field id="stage-message" label="Central message">
              <input id="stage-message" value={brief.message} onChange={(e) => set('message', e.target.value)} placeholder="One sentence the artwork should say" maxLength={200} />
            </Field>

            <Field id="stage-metaphor" label="Visual metaphor" hint="The artwork grows towards this. Free text; the stage picks the closest composition.">
              <input id="stage-metaphor" value={brief.metaphor} onChange={(e) => set('metaphor', e.target.value)} maxLength={60} />
              <div className="cv-stage-suggestions" role="group" aria-label="Metaphor suggestions">
                {METAPHOR_OPTIONS.map((o) => (
                  <button key={o.id} type="button" className="cv-stage-suggestion" title={o.hint} aria-pressed={brief.metaphor === o.label} onClick={() => set('metaphor', o.label)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </Field>
            <Field id="stage-mood" label="Mood" hint="Sets the pen's tempo, warmth and sparkle.">
              <input id="stage-mood" value={brief.mood} onChange={(e) => set('mood', e.target.value)} maxLength={80} />
              <div className="cv-stage-suggestions" role="group" aria-label="Mood suggestions">
                {MOOD_OPTIONS.map((o) => (
                  <button key={o} type="button" className="cv-stage-suggestion" aria-pressed={brief.mood === o} onClick={() => set('mood', o)}>
                    {o}
                  </button>
                ))}
              </div>
            </Field>

            <div className="cv-stage-field is-wide">
              <fieldset>
                <legend>Art style</legend>
                <div className="cv-stage-options">
                  {STYLE_OPTIONS.map((o) => (
                    <label key={o.id} className="cv-stage-option">
                      <input type="radio" name="stage-style" value={o.id} checked={brief.style === o.id} onChange={() => set('style', o.id)} />
                      <strong>{o.label}</strong>
                      <span>{o.hint}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="cv-stage-field is-wide">
              <fieldset>
                <legend>Interpreter</legend>
                <div className="cv-stage-options">
                  <label className="cv-stage-option">
                    <input type="radio" name="stage-mode" value="auto" checked={mode === 'auto'} onChange={() => setMode('auto')} />
                    <strong>Gemini, with demo fallback</strong>
                    <span>
                      Each line and this brief go through our server to Google’s Gemini API, and are not stored. When Gemini is
                      unavailable, the demo interpreter draws.
                    </span>
                  </label>
                  <label className="cv-stage-option">
                    <input type="radio" name="stage-mode" value="demo" checked={mode === 'demo'} onChange={() => setMode('demo')} />
                    <strong>Demo interpreter</strong>
                    <span>Offline and deterministic: the same words always grow the same artwork.</span>
                  </label>
                </div>
              </fieldset>
            </div>

            <div className="cv-stage-actions">
              <span className="cv-stage-field">
                <small>Your brief and artwork stay in this browser.</small>
              </span>
              <Button type="submit" variant="primary" icon={<Wand2 />}>
                Open the stage
              </Button>
            </div>
        </form>
      </div>
    </main>
  );
}

function Field({ id, label, hint, error, wide, children }: { id: string; label: string; hint?: string; error?: string; wide?: boolean; children: ReactNode }) {
  const hintId = useId();
  return (
    <div className={wide ? 'cv-stage-field is-wide' : 'cv-stage-field'}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <small id={hintId}>{hint}</small>}
      {error && (
        <span id={`${id}-error`} className="cv-stage-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
