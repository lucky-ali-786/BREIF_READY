'use client';

import type { WorkspaceState } from './types';

const STORAGE_KEY = 'briefready_workspace_state_v2';

export function loadWorkspaceFromStorage(): WorkspaceState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (
      typeof parsed.rawMessage !== 'string' ||
      !Array.isArray(parsed.items) ||
      !parsed.projectType ||
      !parsed.extractedContacts ||
      !Array.isArray(parsed.deliveryLog)
    ) {
      return null;
    }
    return parsed as WorkspaceState;
  } catch {
    return null;
  }
}

export function saveWorkspaceToStorage(state: WorkspaceState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
  }
}

export function clearWorkspaceStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
  }
}
