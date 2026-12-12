import { describe, expect, it } from 'vitest';
import {
  MAX_BACKUP_IMPORT_BYTES,
  PROJECTS_STORAGE_KEY,
  addProjectToStore,
  createBlankProject,
  createEmptyWorkspaceState,
  createInitialProjectsStore,
  deleteProjectFromStore,
  findOrCreateSampleProject,
  formatRelativeTime,
  getActiveProject,
  loadProjectsStore,
  parseAndMergeProjectsBackup,
  renameProjectInStore,
  saveProjectsStore,
  serializeProjectsBackup,
  switchActiveProject,
  upsertProjectWorkspace,
  type StorageLike,
} from '@/lib/projectsStore';
import { LEGACY_WORKSPACE_STORAGE_KEY } from '@/lib/storage';
import type { CustomTemplate } from '@/lib/types';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('projectsStore CRUD & lifecycle', () => {
  it('creates, renames, switches, and deletes projects cleanly', () => {
    const initial = createInitialProjectsStore('2026-12-10T10:00:00.000Z');
    const firstId = initial.activeProjectId;

    const renamed = renameProjectInStore(
      initial,
      firstId,
      'Cafe Website',
      '2026-12-10T10:05:00.000Z'
    );
    expect(getActiveProject(renamed).title).toBe('Cafe Website');
    expect(getActiveProject(renamed).briefData.briefTitle).toBe('Cafe Website');

    const added = addProjectToStore(renamed, {
      title: 'Streetwear Logo',
      projectType: 'logo',
      now: '2026-12-10T11:00:00.000Z',
    });
    expect(added.store.projects).toHaveLength(2);
    expect(added.store.activeProjectId).toBe(added.project.id);

    const switched = switchActiveProject(added.store, firstId);
    expect(switched.activeProjectId).toBe(firstId);
    expect(getActiveProject(switched).title).toBe('Cafe Website');

    const deletedFirst = deleteProjectFromStore(switched, firstId);
    expect(deletedFirst.createdReplacement).toBe(false);
    expect(deletedFirst.store.projects).toHaveLength(1);
    expect(deletedFirst.store.activeProjectId).toBe(added.project.id);

    const deletedLast = deleteProjectFromStore(
      deletedFirst.store,
      added.project.id,
      '2026-12-10T12:00:00.000Z'
    );
    expect(deletedLast.createdReplacement).toBe(true);
    expect(deletedLast.store.projects).toHaveLength(1);
    expect(deletedLast.store.projects[0].title).toBe('Project Brief');
    expect(deletedLast.store.projects[0].rawMessage).toBe('');
    expect(deletedLast.store.projects[0].id).not.toBe(added.project.id);
  });

  it('migrates an existing legacy single-project session without wiping it', () => {
    const legacyWorkspace = {
      ...createEmptyWorkspaceState(),
      rawMessage: 'Need a modern bakery website with menu and online booking.',
      briefTitle: 'Artisan Bakery Site',
      projectType: 'website',
      version: 'v2' as const,
      lastAnalyzedAt: '2026-12-09T08:30:00.000Z',
    };

    const storage = createMemoryStorage({
      [LEGACY_WORKSPACE_STORAGE_KEY]: JSON.stringify(legacyWorkspace),
      briefready_custom_templates_v1: '[]',
    });

    const loaded = loadProjectsStore(storage);
    expect(loaded.migratedFromLegacy).toBe(true);
    expect(loaded.recoveredFromCorruption).toBe(false);
    expect(loaded.store.projects).toHaveLength(1);
    expect(loaded.store.projects[0].title).toBe('Artisan Bakery Site');
    expect(loaded.store.projects[0].briefVersion).toBe('v2');
    expect(loaded.store.projects[0].rawMessage).toContain('bakery website');

    expect(storage.getItem(PROJECTS_STORAGE_KEY)).not.toBeNull();
    expect(storage.getItem(LEGACY_WORKSPACE_STORAGE_KEY)).toBeNull();
    expect(storage.getItem('briefready_custom_templates_v1')).toBe('[]');
  });

  it('recovers safely from corrupted JSON or invalid schema data in storage', () => {
    const corruptStorage = createMemoryStorage({
      [PROJECTS_STORAGE_KEY]: '{not valid json[[[',
    });

    const recovered = loadProjectsStore(corruptStorage);
    expect(recovered.recoveredFromCorruption).toBe(true);
    expect(recovered.store.projects).toHaveLength(1);
    expect(recovered.store.projects[0].title).toBe('Project Brief');
    expect(recovered.store.activeProjectId).toBe(recovered.store.projects[0].id);

    const invalidSchemaStorage = createMemoryStorage({
      [PROJECTS_STORAGE_KEY]: JSON.stringify({
        version: 1,
        activeProjectId: 'missing',
        projects: [],
      }),
    });

    const recoveredSchema = loadProjectsStore(invalidSchemaStorage);
    expect(recoveredSchema.recoveredFromCorruption).toBe(true);
    expect(recoveredSchema.store.projects).toHaveLength(1);
  });

  it('keeps user client briefs intact when opening a sample project', () => {
    const base = createInitialProjectsStore();
    const userWs = {
      ...createEmptyWorkspaceState(),
      briefTitle: 'Acme SaaS Redesign',
      rawMessage: 'Redesign our B2B analytics dashboard for 12 screens.',
      lastAnalyzedAt: '2026-12-11T09:00:00.000Z',
    };
    const withUserProject = upsertProjectWorkspace(
      base,
      base.activeProjectId,
      userWs
    );

    const sampleRes = findOrCreateSampleProject(withUserProject, {
      id: 'cafe_website',
      shortLabel: 'Cafe Website',
      message: 'Need a modern website for my cafe.',
      channel: 'whatsapp',
    });

    expect(sampleRes.reused).toBe(false);
    expect(sampleRes.store.projects).toHaveLength(2);
    expect(
      sampleRes.store.projects.some((p) => p.title === 'Acme SaaS Redesign')
    ).toBe(true);
    expect(getActiveProject(sampleRes.store).title).toBe('Cafe Website');

    const secondClick = findOrCreateSampleProject(sampleRes.store, {
      id: 'cafe_website',
      shortLabel: 'Cafe Website',
      message: 'Need a modern website for my cafe.',
      channel: 'whatsapp',
    });
    expect(secondClick.reused).toBe(true);
    expect(secondClick.store.projects).toHaveLength(2);
  });

  it('exports and imports JSON backups without duplicating IDs and rejects malformed files', () => {
    const p1 = createBlankProject({
      id: 'proj_shared_1',
      title: 'Client Alpha',
      projectType: 'website',
    });
    const p2 = createBlankProject({
      id: 'proj_shared_2',
      title: 'Client Beta',
      projectType: 'app',
    });
    const storeToExport = {
      version: 1,
      activeProjectId: p1.id,
      projects: [p1, p2],
    };

    const customTemplate: CustomTemplate = {
      id: 'custom:podcast_edit',
      name: 'Podcast Editing',
      description: 'Weekly audio cleanup and show notes.',
      keywords: ['podcast', 'audio'],
      decisions: [
        {
          key: 'episode_count',
          title: 'Episodes per month',
          category: 'Scope',
          urgency: 'blocks_quote',
          description: 'Number of episodes included monthly.',
          defaultQuestion: 'How many episodes per month?',
        },
        {
          key: 'turnaround',
          title: 'Turnaround window',
          category: 'Timeline',
          urgency: 'blocks_start',
          description: 'Hours from raw upload to final audio.',
          defaultQuestion: 'Do you need 24h or 72h turnaround?',
        },
      ],
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    };

    const exported = serializeProjectsBackup(
      storeToExport,
      [customTemplate],
      new Date('2026-12-12T10:00:00.000Z')
    );
    expect(exported.filename).toBe('briefready-projects-2026-12-12.json');

    const existingStore = {
      version: 1,
      activeProjectId: 'proj_shared_1',
      projects: [
        createBlankProject({
          id: 'proj_shared_1',
          title: 'Existing Local Brief',
          projectType: 'logo',
        }),
      ],
    };

    const merged = parseAndMergeProjectsBackup(exported.json, existingStore, []);
    expect(merged.ok).toBe(true);
    if (merged.ok) {
      expect(merged.importedProjectsCount).toBe(2);
      expect(merged.importedTemplatesCount).toBe(1);
      expect(merged.store.projects).toHaveLength(3);
      const uniqueIds = new Set(merged.store.projects.map((p) => p.id));
      expect(uniqueIds.size).toBe(3);
      expect(merged.templates).toHaveLength(1);
      expect(merged.templates[0].id).toBe('custom:podcast_edit');
    }

    const badJson = parseAndMergeProjectsBackup('{bad', existingStore, []);
    expect(badJson.ok).toBe(false);

    const wrongShape = parseAndMergeProjectsBackup(
      JSON.stringify({ app: 'OtherApp', schemaVersion: 1, projects: [] }),
      existingStore,
      []
    );
    expect(wrongShape.ok).toBe(false);

    const oversized = parseAndMergeProjectsBackup(
      'x'.repeat(MAX_BACKUP_IMPORT_BYTES + 10),
      existingStore,
      []
    );
    expect(oversized.ok).toBe(false);
  });

  it('persists safely and formats relative updated timestamps cleanly', () => {
    const storage = createMemoryStorage();
    const store = createInitialProjectsStore('2026-12-12T10:00:00.000Z');
    const saved = saveProjectsStore(store, storage);
    expect(saved.ok).toBe(true);
    expect(saved.quotaExceeded).toBe(false);

    const nowMs = Date.parse('2026-12-12T12:30:00.000Z');
    expect(formatRelativeTime('2026-12-12T12:29:45.000Z', nowMs)).toBe('Just now');
    expect(formatRelativeTime('2026-12-12T12:15:00.000Z', nowMs)).toBe('15m ago');
    expect(formatRelativeTime('2026-12-12T10:00:00.000Z', nowMs)).toBe('2h ago');
    expect(formatRelativeTime('2026-12-10T10:00:00.000Z', nowMs)).toBe('2d ago');
  });
});
