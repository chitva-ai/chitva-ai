/**
 * Keeps a rendering failure from leaving a blank page. The likeliest cause is a
 * saved session this version cannot draw, so the way out clears it.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, Surface } from '../../packages/ui';
import { FEEDBACK_URL } from './feedback';
import { STAGE_STORAGE_KEY } from './useStageSession';

interface State {
  failed: boolean;
}

export class StageErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Stays in this browser's console: nothing about the session leaves it.
    console.error('Live Art Stage failed to render', error, info.componentStack);
  }

  private startOver = () => {
    try {
      localStorage.removeItem(STAGE_STORAGE_KEY);
    } catch {
      // Storage blocked: reloading still gives a fresh start for this visit.
    }
    window.location.reload();
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="cv-stage-setup">
        <div className="cv-stage-setup__inner">
          <Surface className="cv-stage-example" role="alert">
            <div>
              <strong>The stage could not draw this session.</strong>
              <p>
                It may have been saved by an older version. Starting over clears the saved artwork in this browser.{' '}
                <a className="cv-stage-link" href={FEEDBACK_URL} target="_blank" rel="noreferrer">
                  Tell us what happened
                </a>
              </p>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <Button variant="primary" onClick={this.startOver}>
                Start over
              </Button>
              <a className="cv-button cv-button--ghost" href="/">
                Back to the map
              </a>
            </div>
          </Surface>
        </div>
      </main>
    );
  }
}
