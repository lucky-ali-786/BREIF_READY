export type WorkflowStageId =
  | 'intake'
  | 'vagueness'
  | 'quotelock'
  | 'replylink'
  | 'draft2';

export interface WorkflowStageSpec {
  id: WorkflowStageId;
  index: number;
  stepCode: string;
  shortTitle: string;
  headline: string;
  summary: string;
  signalLabel: string;
  accentTone: 'cobalt' | 'amber' | 'emerald';
  durationMs: number;
}

export const WORKFLOW_STAGES: readonly WorkflowStageSpec[] = [
  {
    id: 'intake',
    index: 0,
    stepCode: '01',
    shortTitle: 'Intake & Mask',
    headline: 'Voice notes, chats & screenshots masked locally',
    summary:
      'Phone numbers and emails are stripped in your browser before any AI extraction runs.',
    signalLabel: 'Local privacy shield',
    accentTone: 'cobalt',
    durationMs: 2800,
  },
  {
    id: 'vagueness',
    index: 1,
    stepCode: '02',
    shortTitle: 'Vagueness Guard',
    headline: 'English & Hinglish scope traps flagged early',
    summary:
      'Subjective phrases like "modern", "Keep it simple", and "Jaldi chahiye" turn into concrete questions.',
    signalLabel: '3 scope risks detected',
    accentTone: 'amber',
    durationMs: 2800,
  },
  {
    id: 'quotelock',
    index: 2,
    stepCode: '03',
    shortTitle: 'Quote-Lock',
    headline: 'Every confirmed item traces to exact client words',
    summary:
      'Deliverables and dates lock to character offsets in the original message with zero invented scope.',
    signalLabel: 'Exact span verified',
    accentTone: 'cobalt',
    durationMs: 2800,
  },
  {
    id: 'replylink',
    index: 3,
    stepCode: '04',
    shortTitle: '30s Reply Link',
    headline: 'One-click WhatsApp, Email or no-login reply link',
    summary:
      'Clients tap short options like "1a, 2b" in seconds without signing up or writing long emails.',
    signalLabel: 'Client replied 1a, 2b',
    accentTone: 'cobalt',
    durationMs: 2800,
  },
  {
    id: 'draft2',
    index: 4,
    stepCode: '05',
    shortTitle: 'Draft 2 & PDF',
    headline: 'Answers merge into locked Draft 2 and Scope PDF',
    summary:
      'Every update logs in the v1 → v2 diff trail so you send a clear, sign-off-ready scope PDF.',
    signalLabel: '10/10 ready to quote',
    accentTone: 'emerald',
    durationMs: 3200,
  },
] as const;

export interface WorkflowHoverState {
  isHovered: boolean;
  pinnedStageIndex: number | null;
  activeStageIndex: number;
}

export function createInitialWorkflowHoverState(): WorkflowHoverState {
  return {
    isHovered: false,
    pinnedStageIndex: null,
    activeStageIndex: 0,
  };
}

export function enterWorkflowShowcase(
  state: WorkflowHoverState
): WorkflowHoverState {
  if (state.isHovered) return state;
  return {
    isHovered: true,
    pinnedStageIndex: null,
    activeStageIndex: 0,
  };
}

export function leaveWorkflowShowcase(): WorkflowHoverState {
  return createInitialWorkflowHoverState();
}

export function hoverWorkflowStage(
  state: WorkflowHoverState,
  stageIndex: number
): WorkflowHoverState {
  const clamped = Math.max(
    0,
    Math.min(WORKFLOW_STAGES.length - 1, Math.floor(stageIndex))
  );
  return {
    isHovered: true,
    pinnedStageIndex: clamped,
    activeStageIndex: clamped,
  };
}

export function unpinWorkflowStage(
  state: WorkflowHoverState
): WorkflowHoverState {
  if (!state.isHovered) return state;
  return {
    ...state,
    pinnedStageIndex: null,
  };
}

export function advanceWorkflowStage(
  state: WorkflowHoverState
): WorkflowHoverState {
  if (!state.isHovered || state.pinnedStageIndex !== null) {
    return state;
  }
  return {
    ...state,
    activeStageIndex: (state.activeStageIndex + 1) % WORKFLOW_STAGES.length,
  };
}

export function getWorkflowProgressFraction(state: WorkflowHoverState): number {
  if (!state.isHovered) return 0;
  return (state.activeStageIndex + 1) / WORKFLOW_STAGES.length;
}
