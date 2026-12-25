import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CHITANION_WARMUP_STEPS,
  ChitvaGraphStore,
  createInitialChitanionState,
  getActiveChitcodeStep,
  WARMUP_MAP_ID,
  WARMUP_NODE_IDS,
  type ChitanionState,
  type ChitcodeCommand,
} from '../../packages/core';
import { track } from '../../packages/analytics/events';
import type { PresetKey } from './useChitvaStore';

export const CHITANION_ONBOARDING_KEY = 'chitva-ai-chitanion-warmup-v1';

export function hasSeenChitanionWarmup(): boolean {
  try {
    return window.localStorage.getItem(CHITANION_ONBOARDING_KEY) === 'done';
  } catch {
    return false;
  }
}

function persistWarmupCompleted(): void {
  try {
    window.localStorage.setItem(CHITANION_ONBOARDING_KEY, 'done');
  } catch {
    // ignore storage restrictions
  }
}

interface UseChitanionOptions {
  store: ChitvaGraphStore;
  sessionId: string;
  onLoadPreset: (preset: PresetKey) => void;
  onFlashNodes: (nodeIds: string[]) => void;
  onFitCanvas: () => void;
  onCloseDialogue: () => void;
}

export function useChitanion({
  store,
  sessionId,
  onLoadPreset,
  onFlashNodes,
  onFitCanvas,
  onCloseDialogue,
}: UseChitanionOptions) {
  const [state, setState] = useState<ChitanionState>(() =>
    createInitialChitanionState(hasSeenChitanionWarmup())
  );

  // Calm arrival: wait briefly in "Listening quietly…" before gently surfacing Step 1
  useEffect(() => {
    if (state.mode !== 'listening') return;
    if (sessionId !== WARMUP_MAP_ID) {
      setState((prev) => ({ ...prev, mode: 'quiet', hoveredCommand: null }));
      return;
    }

    const timer = window.setTimeout(() => {
      setState((prev) =>
        prev.mode === 'listening' ? { ...prev, mode: 'guiding' } : prev
      );
    }, 1600);

    return () => window.clearTimeout(timer);
  }, [state.mode, sessionId]);

  // If the user switches away from the warm-up map mid-guide, settle into quiet mode
  useEffect(() => {
    if (
      sessionId !== WARMUP_MAP_ID &&
      (state.mode === 'guiding' || state.mode === 'handoff')
    ) {
      setState((prev) => ({
        ...prev,
        mode: 'quiet',
        hoveredCommand: null,
      }));
    }
  }, [sessionId, state.mode]);

  const startGuidingNow = useCallback(() => {
    setState((prev) =>
      prev.mode === 'listening' ? { ...prev, mode: 'guiding' } : prev
    );
  }, []);

  const setHoveredCommand = useCallback((command: ChitcodeCommand | null) => {
    setState((prev) =>
      prev.hoveredCommand === command ? prev : { ...prev, hoveredCommand: command }
    );
  }, []);

  const applyChitcode = useCallback(
    (command: ChitcodeCommand) => {
      const result = store.applyChitcode(command);
      if (!result.applied) return;
      track('guide_step', { step: CHITANION_WARMUP_STEPS.findIndex((s) => s.command === command) + 1 });

      onFlashNodes(result.resultingNodeIds);

      setState((prev) => {
        const currentStep = CHITANION_WARMUP_STEPS[prev.stepIndex];
        const stepId = currentStep?.id ?? command;
        const completed = prev.completedStepIds.includes(stepId)
          ? prev.completedStepIds
          : [...prev.completedStepIds, stepId];
        const nextIndex = prev.stepIndex + 1;
        const isFinished = nextIndex >= CHITANION_WARMUP_STEPS.length;

        if (isFinished) {
          persistWarmupCompleted();
        }

        return {
          ...prev,
          mode: isFinished ? 'handoff' : 'guiding',
          stepIndex: isFinished ? CHITANION_WARMUP_STEPS.length : nextIndex,
          completedStepIds: completed,
          hoveredCommand: null,
          undoStack: [
            ...prev.undoStack,
            {
              stepId,
              command,
              appliedAt: new Date().toISOString(),
            },
          ],
          hasCompletedOnboarding: isFinished || prev.hasCompletedOnboarding,
        };
      });

      window.requestAnimationFrame(() => {
        onFitCanvas();
      });
    },
    [store, onFlashNodes, onFitCanvas]
  );

  const undoWithSync = useCallback(() => {
    if (!store.canUndo()) return;
    store.undo();

    const remainingNodeIds = new Set(
      store.getSnapshot().nodes.map((n) => n.id)
    );

    setState((prev) => {
      if (
        prev.undoStack.length === 0 ||
        (prev.mode !== 'guiding' && prev.mode !== 'handoff')
      ) {
        return prev;
      }

      const popped = prev.undoStack[prev.undoStack.length - 1];
      const markerNodeId =
        popped.command === '/park-tangent'
          ? WARMUP_NODE_IDS.parkingLot
          : popped.command === '/surface-tension'
            ? WARMUP_NODE_IDS.coreTradeoff
            : WARMUP_NODE_IDS.decisionCard;

      // If the marker node still exists, Yjs undid a manual edit made after the Chitcode.
      if (remainingNodeIds.has(markerNodeId)) {
        return prev;
      }

      const nextStack = prev.undoStack.slice(0, -1);
      const poppedStepIndex = CHITANION_WARMUP_STEPS.findIndex(
        (s) => s.id === popped.stepId
      );
      const nextStepIndex =
        poppedStepIndex >= 0
          ? poppedStepIndex
          : Math.max(0, prev.stepIndex - 1);

      return {
        ...prev,
        mode: 'guiding',
        stepIndex: nextStepIndex,
        completedStepIds: prev.completedStepIds.filter(
          (id) => id !== popped.stepId
        ),
        hoveredCommand: null,
        undoStack: nextStack,
      };
    });

    window.requestAnimationFrame(() => {
      onFitCanvas();
    });
  }, [store, onFitCanvas]);

  const skipWarmup = useCallback(() => {
    persistWarmupCompleted();
    setState({
      mode: 'quiet',
      stepIndex: 0,
      completedStepIds: [],
      hoveredCommand: null,
      undoStack: [],
      hasCompletedOnboarding: true,
    });
    onLoadPreset('blank');
  }, [onLoadPreset]);

  const finishToFreshCanvas = useCallback(() => {
    persistWarmupCompleted();
    setState((prev) => ({
      ...prev,
      mode: 'quiet',
      hoveredCommand: null,
      hasCompletedOnboarding: true,
    }));
    onLoadPreset('blank');
  }, [onLoadPreset]);

  const finishStayOnMap = useCallback(() => {
    persistWarmupCompleted();
    setState((prev) => ({
      ...prev,
      mode: 'quiet',
      hoveredCommand: null,
      hasCompletedOnboarding: true,
    }));
  }, []);

  const replayWarmup = useCallback(() => {
    onCloseDialogue();
    onLoadPreset('warmup');
    setState({
      mode: 'listening',
      stepIndex: 0,
      completedStepIds: [],
      hoveredCommand: null,
      undoStack: [],
      hasCompletedOnboarding: hasSeenChitanionWarmup(),
    });
  }, [onCloseDialogue, onLoadPreset]);

  const previewNodeIds = useMemo(() => {
    const activeStep = getActiveChitcodeStep(state);
    if (!activeStep || state.hoveredCommand !== activeStep.command) {
      return new Set<string>();
    }
    return new Set(activeStep.affectedNodeIds);
  }, [state]);

  return {
    state,
    previewNodeIds,
    startGuidingNow,
    setHoveredCommand,
    applyChitcode,
    undoWithSync,
    skipWarmup,
    finishToFreshCanvas,
    finishStayOnMap,
    replayWarmup,
  };
}
