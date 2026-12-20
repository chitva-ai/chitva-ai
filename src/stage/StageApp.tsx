/**
 * Live Art Stage entry (served at /stage, loaded on demand): setup until a
 * session exists, then the stage itself.
 */

import { useState } from 'react';
import type { CreativeBrief, InterpreterMode } from '../../packages/stage';
import { SessionSetup } from './SessionSetup';
import { StageErrorBoundary } from './StageErrorBoundary';
import { StageView } from './StageView';
import { useStageSession } from './useStageSession';
import './stage.css';

export default function StageApp() {
  return (
    <StageErrorBoundary>
      <Stage />
    </StageErrorBoundary>
  );
}

function Stage() {
  const controls = useStageSession();
  const { session } = controls;
  const [previous, setPrevious] = useState<{ brief: CreativeBrief; mode: InterpreterMode } | null>(null);

  if (!session) {
    return <SessionSetup initial={previous?.brief} initialMode={previous?.mode} onStart={controls.start} />;
  }
  return (
    <StageView
      session={session}
      controls={controls}
      onNewSession={() => {
        setPrevious({ brief: session.brief, mode: session.mode });
        controls.close();
      }}
    />
  );
}
