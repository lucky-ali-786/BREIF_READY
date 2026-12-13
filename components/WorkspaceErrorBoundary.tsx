'use client';

import { ArrowCounterClockwise, WarningCircle } from '@phosphor-icons/react';
import React from 'react';
import { clearWorkspaceStorage } from '../lib/storage';

interface WorkspaceErrorBoundaryProps {
  children: React.ReactNode;
}

interface WorkspaceErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class WorkspaceErrorBoundary extends React.Component<
  WorkspaceErrorBoundaryProps,
  WorkspaceErrorBoundaryState
> {
  constructor(props: WorkspaceErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): WorkspaceErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected workspace error occurred.',
    };
  }

  handleRecover = () => {
    clearWorkspaceStorage();
    this.setState({ hasError: false, errorMessage: '' });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-[#0F172A] dark:text-[#F4F4F6] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] p-6 text-center space-y-4 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFFBEB] dark:bg-amber-500/15 text-[#B45309] dark:text-amber-400">
              <WarningCircle size={24} weight="duotone" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-heading text-xl font-medium tracking-[-0.02em] leading-[1.12]">
                Workspace paused to protect your session
              </h1>
              <p className="text-xs text-[#64748B] dark:text-[#9A9AA6] leading-relaxed">
                {this.state.errorMessage} Your custom checklist templates are
                safe.
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleRecover}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white"
            >
              <ArrowCounterClockwise size={14} weight="bold" />
              <span>Recover Workspace</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
