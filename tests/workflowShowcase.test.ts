import { describe, expect, it } from 'vitest';
import {
  WORKFLOW_STAGES,
  advanceWorkflowStage,
  createInitialWorkflowHoverState,
  enterWorkflowShowcase,
  getWorkflowProgressFraction,
  hoverWorkflowStage,
  leaveWorkflowShowcase,
  unpinWorkflowStage,
} from '../lib/workflowShowcase';

describe('WorkflowHoverShowcase state transitions', () => {
  it('defines five ordered workflow stages from intake to Draft 2 PDF', () => {
    expect(WORKFLOW_STAGES).toHaveLength(5);
    expect(WORKFLOW_STAGES.map((s) => s.id)).toEqual([
      'intake',
      'vagueness',
      'quotelock',
      'replylink',
      'draft2',
    ]);
  });

  it('starts dormant and activates stage 0 on hover enter', () => {
    const initial = createInitialWorkflowHoverState();
    expect(initial.isHovered).toBe(false);
    expect(getWorkflowProgressFraction(initial)).toBe(0);

    const entered = enterWorkflowShowcase(initial);
    expect(entered.isHovered).toBe(true);
    expect(entered.activeStageIndex).toBe(0);
    expect(getWorkflowProgressFraction(entered)).toBeCloseTo(0.2);
  });

  it('cycles smoothly through all 5 stages while hovered and wraps back to 0', () => {
    let state = enterWorkflowShowcase(createInitialWorkflowHoverState());
    const visited = [state.activeStageIndex];
    for (let i = 0; i < 5; i++) {
      state = advanceWorkflowStage(state);
      visited.push(state.activeStageIndex);
    }
    expect(visited).toEqual([0, 1, 2, 3, 4, 0]);
  });

  it('holds on a pinned stage while directly hovered and resumes once unpinned', () => {
    let state = enterWorkflowShowcase(createInitialWorkflowHoverState());
    state = hoverWorkflowStage(state, 3);
    expect(state.activeStageIndex).toBe(3);
    expect(state.pinnedStageIndex).toBe(3);

    const stillPinned = advanceWorkflowStage(state);
    expect(stillPinned.activeStageIndex).toBe(3);

    const unpinned = unpinWorkflowStage(stillPinned);
    expect(unpinned.pinnedStageIndex).toBeNull();

    const advanced = advanceWorkflowStage(unpinned);
    expect(advanced.activeStageIndex).toBe(4);
  });

  it('returns cleanly to dormant state on pointer leave', () => {
    let state = enterWorkflowShowcase(createInitialWorkflowHoverState());
    state = hoverWorkflowStage(state, 4);
    const left = leaveWorkflowShowcase();
    expect(left.isHovered).toBe(false);
    expect(left.pinnedStageIndex).toBeNull();
    expect(left.activeStageIndex).toBe(0);
    expect(advanceWorkflowStage(left).activeStageIndex).toBe(0);
  });
});
