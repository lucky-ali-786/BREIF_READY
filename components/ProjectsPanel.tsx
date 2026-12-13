'use client';

import {
  Check,
  DownloadSimple,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
  UploadSimple,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { useMemo, useRef, useState } from 'react';
import { resolveDecisionMap } from '../lib/customTemplates';
import { computeDecisionMapSummary } from '../lib/pipeline/quoteLockVerifier';
import {
  MAX_BACKUP_IMPORT_BYTES,
  formatRelativeTime,
  type SavedProject,
} from '../lib/projectsStore';
import type { CustomTemplate } from '../lib/types';

interface ProjectsPanelProps {
  projects: SavedProject[];
  activeProjectId: string;
  customTemplates: CustomTemplate[];
  quotaWarning?: boolean;
  onSelectProject: (projectId: string) => void;
  onCreateProject: () => void;
  onRenameProject: (projectId: string, nextTitle: string) => void;
  onDeleteProject: (projectId: string) => void;
  onExportBackup: () => void;
  onImportBackupJson: (rawJson: string) => { ok: boolean; error?: string };
}

export function ProjectsPanel({
  projects,
  activeProjectId,
  customTemplates,
  quotaWarning = false,
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onDeleteProject,
  onExportBackup,
  onImportBackupJson,
}: ProjectsPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const enrichedProjects = useMemo(() => {
    return projects.map((project) => {
      const mapConfig = resolveDecisionMap(project.projectType, customTemplates);
      const customMap = project.projectType.startsWith('custom:')
        ? mapConfig
        : null;
      const summary = computeDecisionMapSummary(
        project.projectType,
        project.briefData.items,
        customMap
      );
      const replyDot: 'ready' | 'waiting' | null =
        project.replyLink?.status === 'answered' && !project.replyLink.applied
          ? 'ready'
          : project.replyLink?.status === 'pending' ||
              Boolean(project.briefData.activeEmailThread)
            ? 'waiting'
            : null;
      const isBlank =
        !project.briefData.lastAnalyzedAt &&
        project.rawMessage.trim().length === 0;

      return {
        project,
        templateLabel: mapConfig.label,
        readinessText: isBlank
          ? 'Draft'
          : `${summary.settledCount}/${summary.totalCount}`,
        replyDot,
        isBlank,
      };
    });
  }, [projects, customTemplates]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return enrichedProjects;
    return enrichedProjects.filter(
      ({ project, templateLabel }) =>
        project.title.toLowerCase().includes(q) ||
        templateLabel.toLowerCase().includes(q)
    );
  }, [enrichedProjects, searchQuery]);

  const startRename = (project: SavedProject) => {
    setConfirmDeleteId(null);
    setEditingId(project.id);
    setEditValue(project.title);
  };

  const commitRename = () => {
    if (!editingId) return;
    const trimmed = editValue.trim();
    if (trimmed) {
      onRenameProject(editingId, trimmed);
    }
    setEditingId(null);
    setEditValue('');
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditValue('');
  };

  const handleImportFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError(null);

    if (file.size > MAX_BACKUP_IMPORT_BYTES) {
      setImportError('Backup file is too large. Please choose a file under 2 MB.');
      return;
    }

    try {
      const text = await file.text();
      const result = onImportBackupJson(text);
      if (!result.ok && result.error) {
        setImportError(result.error);
      }
    } catch {
      setImportError('Could not read that file. Please try another backup.');
    }
  };

  return (
    <section
      aria-label="My Projects"
      data-testid="projects-panel"
      className="border-b border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] px-3.5 py-3 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] leading-none text-[#475569] dark:text-[#9A9AA6] truncate">
            My Projects
          </h2>
          <span
            data-testid="projects-count-badge"
            className="inline-flex h-4 min-w-[18px] items-center justify-center rounded bg-[#E2E8F0] dark:bg-[#22222B] px-1 font-mono text-[10px] font-semibold text-[#334155] dark:text-[#D4D4DC] tabular-nums"
          >
            {projects.length}
          </span>
        </div>

        <button
          type="button"
          data-testid="projects-new-btn"
          onClick={onCreateProject}
          className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-2 py-1 text-[11px] font-semibold text-white transition-colors active:scale-[0.98] shrink-0"
        >
          <Plus size={11} weight="bold" />
          <span>New</span>
        </button>
      </div>

      {projects.length >= 3 && (
        <div className="relative">
          <MagnifyingGlass
            size={12}
            weight="bold"
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Filter projects"
            data-testid="projects-search-input"
            placeholder="Filter by name or type..."
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] py-1.5 pl-7 pr-6 text-[11px] text-[#0F172A] dark:text-[#F4F4F6] placeholder:text-[#94A3B8] focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear project search"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] dark:hover:text-[#D4D4DC]"
            >
              <X size={11} weight="bold" />
            </button>
          )}
        </div>
      )}

      <div
        data-testid="projects-list"
        className="max-h-[168px] overflow-y-auto space-y-1 pr-0.5"
      >
        {filteredProjects.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#CBD5E1] dark:border-[#2E2E3A] px-2.5 py-2 text-center text-[11px] text-[#64748B] dark:text-[#9A9AA6]">
            No matching projects
          </p>
        ) : (
          filteredProjects.map(
            ({ project, templateLabel, readinessText, replyDot }) => {
              const isActive = project.id === activeProjectId;
              const isEditing = editingId === project.id;
              const isConfirmingDelete = confirmDeleteId === project.id;

              return (
                <div
                  key={project.id}
                  data-testid={`project-row-${project.id}`}
                  data-active={isActive ? 'true' : 'false'}
                  className={`group rounded-lg border transition-colors ${
                    isActive
                      ? 'border-[#BFDBFE] dark:border-blue-500/40 bg-white dark:bg-[#1A1A22] shadow-[0_1px_2px_rgba(15,23,42,0.05)]'
                      : 'border-transparent hover:border-[#E2E8F0] dark:hover:border-[#2E2E3A] hover:bg-white/80 dark:hover:bg-[#1A1A22]/85'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1 p-1.5">
                      <input
                        type="text"
                        value={editValue}
                        autoFocus
                        data-testid={`project-rename-input-${project.id}`}
                        aria-label="Project name"
                        onChange={(e) => setEditValue(e.target.value.slice(0, 120))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitRename();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            cancelRename();
                          }
                        }}
                        className="min-w-0 flex-1 rounded border border-[#2563EB] bg-white dark:bg-[#0E0E12] px-2 py-1 text-xs font-medium text-[#0F172A] dark:text-[#F4F4F6] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Save project name"
                        data-testid={`project-rename-save-${project.id}`}
                        onClick={commitRename}
                        className="flex h-6 w-6 items-center justify-center rounded bg-[#1D4ED8] text-white hover:bg-[#1E40AF] shrink-0"
                      >
                        <Check size={12} weight="bold" />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel rename"
                        onClick={cancelRename}
                        className="flex h-6 w-6 items-center justify-center rounded border border-[#E2E8F0] dark:border-[#2E2E3A] text-[#64748B] hover:text-[#0F172A] dark:hover:text-white shrink-0"
                      >
                        <X size={12} weight="bold" />
                      </button>
                    </div>
                  ) : isConfirmingDelete ? (
                    <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                      <span className="text-[11px] font-medium text-[#B45309] dark:text-amber-300 truncate">
                        Delete brief?
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          data-testid={`project-delete-confirm-${project.id}`}
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteProject(project.id);
                          }}
                          className="rounded bg-[#DC2626] hover:bg-[#B91C1C] px-2 py-0.5 text-[10px] font-semibold text-white"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#0E0E12] px-2 py-0.5 text-[10px] font-medium text-[#475569] dark:text-[#D4D4DC]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-1 px-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectProject(project.id)}
                        className="min-w-0 flex-1 text-left space-y-0.5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {replyDot && (
                            <span
                              title={
                                replyDot === 'ready'
                                  ? 'Client reply ready'
                                  : 'Waiting for client reply'
                              }
                              aria-label={
                                replyDot === 'ready'
                                  ? 'Client reply ready'
                                  : 'Waiting for client reply'
                              }
                              className={`h-2 w-2 rounded-full shrink-0 ${
                                replyDot === 'ready'
                                  ? 'bg-[#059669]'
                                  : 'bg-[#D97706]'
                              }`}
                            />
                          )}
                          <span
                            className={`min-w-0 flex-1 truncate text-xs leading-tight ${
                              isActive
                                ? 'font-semibold text-[#1D4ED8] dark:text-[#60A5FA]'
                                : 'font-medium text-[#0F172A] dark:text-[#E4E4EA]'
                            }`}
                          >
                            {project.title}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-1.5 text-[10px] text-[#64748B] dark:text-[#9A9AA6]">
                          <span className="truncate min-w-0">
                            {templateLabel} · {formatRelativeTime(project.updatedAt)}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                            <span
                              className={`rounded px-1 py-px text-[9px] font-semibold ${
                                project.briefVersion === 'v2'
                                  ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#047857] dark:text-emerald-300'
                                  : 'bg-[#F1F5F9] dark:bg-[#22222B] text-[#475569] dark:text-[#9A9AA6]'
                              }`}
                            >
                              {project.briefVersion}
                            </span>
                            <span className="text-[10px] font-medium text-[#475569] dark:text-[#D4D4DC]">
                              {readinessText}
                            </span>
                          </span>
                        </div>
                      </button>

                      <div
                        className={`flex items-center gap-0.5 shrink-0 pt-0.5 transition-opacity ${
                          isActive
                            ? 'opacity-100'
                            : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          aria-label={`Rename ${project.title}`}
                          data-testid={`project-rename-btn-${project.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            startRename(project);
                          }}
                          className="flex h-6 w-6 items-center justify-center rounded text-[#64748B] hover:bg-[#EFF6FF] dark:hover:bg-blue-500/20 hover:text-[#1D4ED8] dark:hover:text-[#60A5FA]"
                        >
                          <PencilSimple size={12} weight="regular" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${project.title}`}
                          data-testid={`project-delete-btn-${project.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(null);
                            setConfirmDeleteId(project.id);
                          }}
                          className="flex h-6 w-6 items-center justify-center rounded text-[#64748B] hover:bg-red-50 dark:hover:bg-red-500/15 hover:text-[#DC2626] dark:hover:text-red-400"
                        >
                          <Trash size={12} weight="regular" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            }
          )
        )}
      </div>

      {quotaWarning && (
        <div
          role="status"
          data-testid="projects-quota-warning"
          className="flex items-start gap-1.5 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-[#FFFBEB] dark:bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-[#92400E] dark:text-amber-300"
        >
          <WarningCircle size={13} weight="duotone" className="mt-0.5 shrink-0" />
          <span>Device storage is nearly full. Export a backup to stay safe.</span>
        </div>
      )}

      {importError && (
        <div
          role="alert"
          data-testid="projects-import-error"
          className="flex items-start justify-between gap-1.5 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-[#FFFBEB] dark:bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-[#92400E] dark:text-amber-300"
        >
          <span className="leading-snug">{importError}</span>
          <button
            type="button"
            aria-label="Dismiss backup error"
            onClick={() => setImportError(null)}
            className="text-[#92400E] dark:text-amber-300 hover:opacity-75 shrink-0"
          >
            <X size={12} weight="bold" />
          </button>
        </div>
      )}

      <div className="space-y-1.5 border-t border-[#E2E8F0] dark:border-[#23232C] pt-2">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="projects-export-backup-btn"
            onClick={() => {
              setImportError(null);
              onExportBackup();
            }}
            title="Export projects backup"
            className="inline-flex items-center justify-center gap-1 rounded-md border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2 py-1 text-[10px] font-medium text-[#334155] dark:text-[#D4D4DC] hover:border-[#2563EB] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap"
          >
            <DownloadSimple size={11} weight="bold" />
            <span>Export Backup</span>
          </button>

          <button
            type="button"
            data-testid="projects-import-backup-btn"
            onClick={() => {
              setImportError(null);
              fileInputRef.current?.click();
            }}
            title="Import projects backup"
            className="inline-flex items-center justify-center gap-1 rounded-md border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-2 py-1 text-[10px] font-medium text-[#334155] dark:text-[#D4D4DC] hover:border-[#2563EB] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap"
          >
            <UploadSimple size={11} weight="bold" />
            <span>Import Backup</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            data-testid="projects-import-input"
            onChange={(e) => void handleImportFileChange(e)}
            className="hidden"
          />
        </div>
        <p className="text-[10px] text-[#64748B] dark:text-[#9A9AA6]">
          Saved on this device
        </p>
      </div>
    </section>
  );
}
