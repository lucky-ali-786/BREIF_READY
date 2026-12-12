import { z } from 'zod';
import {
  CustomTemplateSchema,
  type ActiveReplyLinkState,
  type BriefChangeLogEntry,
  type CustomTemplate,
  type ExtractedLocalContacts,
  type ProjectType,
  type SentQuestionItem,
  type WorkspaceState,
} from './types';
import {
  LEGACY_WORKSPACE_STORAGE_KEY,
  WORKSPACE_STORAGE_VERSION,
  WorkspaceStateStorageSchema,
  parseStoredWorkspaceJson,
} from './storage';

export const PROJECTS_STORAGE_KEY = 'briefready_projects_v1';
export const PROJECTS_STORE_VERSION = 1;
export const MAX_SAVED_PROJECTS = 40;
export const MAX_BACKUP_IMPORT_BYTES = 2 * 1024 * 1024;
export const QUOTA_WARNING_BYTES = 3_500_000;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const EMPTY_CONTACTS: ExtractedLocalContacts = {
  emails: [],
  phones: [],
  normalizedWhatsAppPhones: [],
  upis: [],
  links: [],
};

export function createEmptyWorkspaceState(): WorkspaceState {
  return {
    storageVersion: WORKSPACE_STORAGE_VERSION,
    rawMessage: '',
    replyV2Message: '',
    sourceChannel: 'whatsapp',
    projectType: 'website',
    projectTypeOverridden: false,
    version: 'v1',
    pipelineMode: 'rules_only',
    pipelineNotice: null,
    items: [],
    v1Snapshot: null,
    briefTitle: 'Project Brief',
    briefNotes: '',
    piiCounts: { phone: 0, email: 0, upi: 0, link: 0, total: 0 },
    extractedContacts: {
      emails: [],
      phones: [],
      normalizedWhatsAppPhones: [],
      upis: [],
      links: [],
    },
    deliveryLog: [],
    activeEmailThread: null,
    activeReplyLink: null,
    sentQuestions: [],
    changeLog: [],
    mediaSourceMeta: null,
    lastAnalyzedAt: null,
  };
}

export const SavedProjectSchema = z.object({
  id: z.string().min(1).max(120),
  title: z.string().trim().min(1).max(120).default('Project Brief'),
  projectType: z.string().min(1).max(80).default('website'),
  customTemplateId: z.string().nullable().optional().transform((v) => v ?? undefined),
  samplePresetId: z.string().nullable().optional().transform((v) => v ?? undefined),
  rawMessage: z.string().default(''),
  briefVersion: z.enum(['v1', 'v2']).default('v1'),
  briefData: WorkspaceStateStorageSchema,
  sentQuestions: WorkspaceStateStorageSchema.shape.sentQuestions,
  replyLink: WorkspaceStateStorageSchema.shape.activeReplyLink.transform((v) => v ?? null),
  changeLog: WorkspaceStateStorageSchema.shape.changeLog,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export interface SavedProject {
  id: string;
  title: string;
  projectType: ProjectType;
  customTemplateId?: string;
  samplePresetId?: string;
  rawMessage: string;
  briefVersion: 'v1' | 'v2';
  briefData: WorkspaceState;
  sentQuestions: SentQuestionItem[];
  replyLink: ActiveReplyLinkState | null;
  changeLog: BriefChangeLogEntry[];
  createdAt: string;
  updatedAt: string;
}

export const ProjectsStoreSchema = z.object({
  version: z.number().int().default(PROJECTS_STORE_VERSION),
  activeProjectId: z.string().min(1),
  projects: z.array(SavedProjectSchema).min(1).max(100),
});

export interface ProjectsStoreState {
  version: number;
  activeProjectId: string;
  projects: SavedProject[];
}

export const ProjectsBackupSchema = z.object({
  app: z.literal('BriefReady'),
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  projects: z.array(SavedProjectSchema).min(1).max(100),
  customTemplates: z.array(CustomTemplateSchema).max(50).optional().default([]),
});

export type ProjectsBackupPayload = z.infer<typeof ProjectsBackupSchema>;

export function generateProjectId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `proj_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createBlankProject(overrides?: {
  id?: string;
  title?: string;
  projectType?: ProjectType;
  samplePresetId?: string;
  briefData?: WorkspaceState;
  now?: string;
}): SavedProject {
  const now = overrides?.now ?? new Date().toISOString();
  const baseData = overrides?.briefData
    ? { ...overrides.briefData }
    : createEmptyWorkspaceState();
  const title = (overrides?.title ?? baseData.briefTitle ?? 'Project Brief').trim() || 'Project Brief';
  const projectType = overrides?.projectType ?? baseData.projectType ?? 'website';

  baseData.briefTitle = title;
  baseData.projectType = projectType;

  return {
    id: overrides?.id ?? generateProjectId(),
    title,
    projectType,
    customTemplateId: projectType.startsWith('custom:') ? projectType : undefined,
    samplePresetId: overrides?.samplePresetId,
    rawMessage: baseData.rawMessage,
    briefVersion: baseData.version,
    briefData: baseData,
    sentQuestions: baseData.sentQuestions ?? [],
    replyLink: baseData.activeReplyLink ?? null,
    changeLog: baseData.changeLog ?? [],
    createdAt: now,
    updatedAt: now,
  };
}

export function syncProjectWithWorkspace(
  project: SavedProject,
  workspace: WorkspaceState,
  now?: string
): SavedProject {
  const safeTitle = workspace.briefTitle.trim() || project.title || 'Project Brief';
  const normalizedWorkspace: WorkspaceState = {
    ...workspace,
    storageVersion: WORKSPACE_STORAGE_VERSION,
    briefTitle: safeTitle,
    extractedContacts: workspace.extractedContacts ?? EMPTY_CONTACTS,
  };

  return {
    ...project,
    title: safeTitle,
    projectType: normalizedWorkspace.projectType,
    customTemplateId: normalizedWorkspace.projectType.startsWith('custom:')
      ? normalizedWorkspace.projectType
      : undefined,
    rawMessage: normalizedWorkspace.rawMessage,
    briefVersion: normalizedWorkspace.version,
    briefData: normalizedWorkspace,
    sentQuestions: normalizedWorkspace.sentQuestions ?? [],
    replyLink: normalizedWorkspace.activeReplyLink ?? null,
    changeLog: normalizedWorkspace.changeLog ?? [],
    updatedAt: now ?? new Date().toISOString(),
  };
}

export function savedProjectToWorkspace(
  project: SavedProject,
  availableTemplates: CustomTemplate[] = []
): WorkspaceState {
  const data = project.briefData ?? createEmptyWorkspaceState();
  const hasValidType =
    !data.projectType.startsWith('custom:') ||
    availableTemplates.some((t) => t.id === data.projectType);

  return {
    ...createEmptyWorkspaceState(),
    ...data,
    briefTitle: project.title || data.briefTitle || 'Project Brief',
    projectType: hasValidType ? data.projectType : 'website',
    sentQuestions: project.sentQuestions ?? data.sentQuestions ?? [],
    activeReplyLink: project.replyLink ?? data.activeReplyLink ?? null,
    changeLog: project.changeLog ?? data.changeLog ?? [],
  };
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createInitialProjectsStore(now?: string): ProjectsStoreState {
  const first = createBlankProject({ now });
  return {
    version: PROJECTS_STORE_VERSION,
    activeProjectId: first.id,
    projects: [first],
  };
}

export function getActiveProject(store: ProjectsStoreState): SavedProject {
  return (
    store.projects.find((p) => p.id === store.activeProjectId) ??
    store.projects[0]
  );
}

export interface LoadProjectsResult {
  store: ProjectsStoreState;
  migratedFromLegacy: boolean;
  recoveredFromCorruption: boolean;
}

export function loadProjectsStore(storageArg?: StorageLike | null): LoadProjectsResult {
  const storage = storageArg === undefined ? getDefaultStorage() : storageArg;
  if (!storage) {
    return {
      store: createInitialProjectsStore(),
      migratedFromLegacy: false,
      recoveredFromCorruption: false,
    };
  }

  let recoveredFromCorruption = false;

  try {
    const raw = storage.getItem(PROJECTS_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      const validated = ProjectsStoreSchema.safeParse(parsed);
      if (validated.success && validated.data.projects.length > 0) {
        const projects = validated.data.projects as SavedProject[];
        const activeExists = projects.some(
          (p) => p.id === validated.data.activeProjectId
        );
        return {
          store: {
            version: PROJECTS_STORE_VERSION,
            activeProjectId: activeExists
              ? validated.data.activeProjectId
              : projects[0].id,
            projects,
          },
          migratedFromLegacy: false,
          recoveredFromCorruption: false,
        };
      }
      recoveredFromCorruption = true;
      try {
        storage.removeItem(PROJECTS_STORAGE_KEY);
      } catch {}
    }
  } catch {
    recoveredFromCorruption = true;
    try {
      storage.removeItem(PROJECTS_STORAGE_KEY);
    } catch {}
  }

  try {
    const legacyRaw = storage.getItem(LEGACY_WORKSPACE_STORAGE_KEY);
    if (legacyRaw) {
      const legacyWorkspace = parseStoredWorkspaceJson(legacyRaw);
      if (legacyWorkspace) {
        const now = legacyWorkspace.lastAnalyzedAt ?? new Date().toISOString();
        const migratedProject = createBlankProject({
          title: legacyWorkspace.briefTitle || 'Project Brief',
          projectType: legacyWorkspace.projectType,
          briefData: legacyWorkspace,
          now,
        });
        const migratedStore: ProjectsStoreState = {
          version: PROJECTS_STORE_VERSION,
          activeProjectId: migratedProject.id,
          projects: [migratedProject],
        };
        const saved = saveProjectsStore(migratedStore, storage);
        if (saved.ok) {
          try {
            storage.removeItem(LEGACY_WORKSPACE_STORAGE_KEY);
          } catch {}
        }
        return {
          store: migratedStore,
          migratedFromLegacy: true,
          recoveredFromCorruption,
        };
      }
      try {
        storage.removeItem(LEGACY_WORKSPACE_STORAGE_KEY);
      } catch {}
    }
  } catch {}

  const fresh = createInitialProjectsStore();
  saveProjectsStore(fresh, storage);
  return {
    store: fresh,
    migratedFromLegacy: false,
    recoveredFromCorruption,
  };
}

export interface SaveProjectsResult {
  ok: boolean;
  quotaWarning: boolean;
  quotaExceeded: boolean;
  approxBytes: number;
}

export function saveProjectsStore(
  store: ProjectsStoreState,
  storageArg?: StorageLike | null
): SaveProjectsResult {
  const payload = JSON.stringify({
    version: PROJECTS_STORE_VERSION,
    activeProjectId: store.activeProjectId,
    projects: store.projects.slice(0, MAX_SAVED_PROJECTS),
  });
  const approxBytes = payload.length * 2;
  const quotaWarning =
    approxBytes >= QUOTA_WARNING_BYTES ||
    store.projects.length >= MAX_SAVED_PROJECTS - 4;

  const storage = storageArg === undefined ? getDefaultStorage() : storageArg;
  if (!storage) {
    return { ok: true, quotaWarning, quotaExceeded: false, approxBytes };
  }

  try {
    storage.setItem(PROJECTS_STORAGE_KEY, payload);
    return { ok: true, quotaWarning, quotaExceeded: false, approxBytes };
  } catch {
    return { ok: false, quotaWarning: true, quotaExceeded: true, approxBytes };
  }
}

export function addProjectToStore(
  store: ProjectsStoreState,
  overrides?: {
    title?: string;
    projectType?: ProjectType;
    samplePresetId?: string;
    briefData?: WorkspaceState;
    now?: string;
  }
): { store: ProjectsStoreState; project: SavedProject; atCapacity: boolean } {
  const project = createBlankProject(overrides);
  const nextProjects = [project, ...store.projects].slice(0, MAX_SAVED_PROJECTS);
  return {
    store: {
      version: PROJECTS_STORE_VERSION,
      activeProjectId: project.id,
      projects: nextProjects,
    },
    project,
    atCapacity: store.projects.length >= MAX_SAVED_PROJECTS,
  };
}

export function switchActiveProject(
  store: ProjectsStoreState,
  projectId: string
): ProjectsStoreState {
  if (!store.projects.some((p) => p.id === projectId)) {
    return store;
  }
  return {
    ...store,
    activeProjectId: projectId,
  };
}

export function renameProjectInStore(
  store: ProjectsStoreState,
  projectId: string,
  nextTitle: string,
  now?: string
): ProjectsStoreState {
  const trimmed = nextTitle.trim().slice(0, 120);
  if (!trimmed) return store;
  const timestamp = now ?? new Date().toISOString();
  return {
    ...store,
    projects: store.projects.map((p) =>
      p.id === projectId
        ? {
            ...p,
            title: trimmed,
            briefData: {
              ...p.briefData,
              briefTitle: trimmed,
            },
            updatedAt: timestamp,
          }
        : p
    ),
  };
}

export function deleteProjectFromStore(
  store: ProjectsStoreState,
  projectId: string,
  now?: string
): { store: ProjectsStoreState; createdReplacement: boolean } {
  const remaining = store.projects.filter((p) => p.id !== projectId);
  if (remaining.length === 0) {
    const fresh = createBlankProject({ now });
    return {
      store: {
        version: PROJECTS_STORE_VERSION,
        activeProjectId: fresh.id,
        projects: [fresh],
      },
      createdReplacement: true,
    };
  }

  const nextActive =
    store.activeProjectId === projectId
      ? (remaining.find((p) => Boolean(p.briefData.lastAnalyzedAt)) ??
          remaining[0]).id
      : store.activeProjectId;

  return {
    store: {
      version: PROJECTS_STORE_VERSION,
      activeProjectId: nextActive,
      projects: remaining,
    },
    createdReplacement: false,
  };
}

export function upsertProjectWorkspace(
  store: ProjectsStoreState,
  projectId: string,
  workspace: WorkspaceState,
  now?: string
): ProjectsStoreState {
  const exists = store.projects.some((p) => p.id === projectId);
  if (!exists) {
    const created = createBlankProject({
      id: projectId,
      title: workspace.briefTitle,
      projectType: workspace.projectType,
      briefData: workspace,
      now,
    });
    return {
      version: PROJECTS_STORE_VERSION,
      activeProjectId: created.id,
      projects: [created, ...store.projects].slice(0, MAX_SAVED_PROJECTS),
    };
  }

  return {
    ...store,
    projects: store.projects.map((p) =>
      p.id === projectId ? syncProjectWithWorkspace(p, workspace, now) : p
    ),
  };
}

export function findOrCreateSampleProject(
  store: ProjectsStoreState,
  preset: {
    id: string;
    shortLabel: string;
    message: string;
    channel: 'whatsapp' | 'email';
  },
  now?: string
): { store: ProjectsStoreState; project: SavedProject; reused: boolean } {
  const existing = store.projects.find(
    (p) =>
      p.samplePresetId === preset.id ||
      p.rawMessage.trim() === preset.message.trim()
  );

  if (existing) {
    return {
      store: switchActiveProject(store, existing.id),
      project: existing,
      reused: true,
    };
  }

  const active = getActiveProject(store);
  const activeIsCleanBlank =
    !active.briefData.lastAnalyzedAt &&
    active.rawMessage.trim().length === 0 &&
    active.briefData.items.length === 0;

  if (activeIsCleanBlank) {
    const updated: SavedProject = {
      ...active,
      title: preset.shortLabel,
      samplePresetId: preset.id,
      rawMessage: preset.message,
      briefData: {
        ...active.briefData,
        briefTitle: preset.shortLabel,
        rawMessage: preset.message,
        sourceChannel: preset.channel,
        mediaSourceMeta: null,
      },
      updatedAt: now ?? new Date().toISOString(),
    };
    return {
      store: {
        ...store,
        projects: store.projects.map((p) => (p.id === active.id ? updated : p)),
      },
      project: updated,
      reused: false,
    };
  }

  const created = addProjectToStore(store, {
    title: preset.shortLabel,
    samplePresetId: preset.id,
    briefData: {
      ...createEmptyWorkspaceState(),
      briefTitle: preset.shortLabel,
      rawMessage: preset.message,
      sourceChannel: preset.channel,
    },
    now,
  });

  return {
    store: created.store,
    project: created.project,
    reused: false,
  };
}

export function serializeProjectsBackup(
  store: ProjectsStoreState,
  customTemplates: CustomTemplate[] = [],
  now?: Date
): { filename: string; json: string } {
  const date = now ?? new Date();
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const payload: ProjectsBackupPayload = {
    app: 'BriefReady',
    schemaVersion: 1,
    exportedAt: date.toISOString(),
    projects: store.projects as unknown as ProjectsBackupPayload['projects'],
    customTemplates,
  };
  return {
    filename: `briefready-projects-${yyyy}-${mm}-${dd}.json`,
    json: JSON.stringify(payload, null, 2),
  };
}

export type ImportBackupResult =
  | {
      ok: true;
      store: ProjectsStoreState;
      templates: CustomTemplate[];
      importedProjectsCount: number;
      importedTemplatesCount: number;
    }
  | {
      ok: false;
      error: string;
    };

export function parseAndMergeProjectsBackup(
  rawJson: string,
  currentStore: ProjectsStoreState,
  currentTemplates: CustomTemplate[] = []
): ImportBackupResult {
  if (!rawJson || !rawJson.trim()) {
    return { ok: false, error: 'The selected backup file is empty.' };
  }

  if (rawJson.length > MAX_BACKUP_IMPORT_BYTES) {
    return {
      ok: false,
      error: 'Backup file is too large. Please choose a file under 2 MB.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Could not read that file. Please choose a valid BriefReady JSON backup.',
    };
  }

  const validated = ProjectsBackupSchema.safeParse(parsed);
  if (!validated.success) {
    return {
      ok: false,
      error: 'This file does not match the BriefReady backup format.',
    };
  }

  const existingIds = new Set(currentStore.projects.map((p) => p.id));
  const mergedImported: SavedProject[] = [];

  for (const incoming of validated.data.projects as SavedProject[]) {
    let safeId = incoming.id;
    while (existingIds.has(safeId)) {
      safeId = generateProjectId();
    }
    existingIds.add(safeId);
    mergedImported.push({
      ...incoming,
      id: safeId,
    });
  }

  const nextProjects = [...mergedImported, ...currentStore.projects].slice(
    0,
    MAX_SAVED_PROJECTS
  );

  const existingTemplateIds = new Set(currentTemplates.map((t) => t.id));
  const addedTemplates: CustomTemplate[] = [];
  for (const tpl of validated.data.customTemplates ?? []) {
    if (!existingTemplateIds.has(tpl.id)) {
      existingTemplateIds.add(tpl.id);
      addedTemplates.push(tpl);
    }
  }

  const preferredActive =
    mergedImported.find((p) => Boolean(p.briefData.lastAnalyzedAt)) ??
    mergedImported[0];

  return {
    ok: true,
    store: {
      version: PROJECTS_STORE_VERSION,
      activeProjectId:
        preferredActive?.id ?? currentStore.activeProjectId,
      projects: nextProjects,
    },
    templates: [...currentTemplates, ...addedTemplates],
    importedProjectsCount: mergedImported.length,
    importedTemplatesCount: addedTemplates.length,
  };
}

export function formatRelativeTime(isoString: string, nowMs: number = Date.now()): string {
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}
