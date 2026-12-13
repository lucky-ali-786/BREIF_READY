'use client';

import {
  Check,
  DownloadSimple,
  Lightning,
  PencilSimple,
  Plus,
  Trash,
  UploadSimple,
  X,
} from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import {
  buildTemplateFromStarter,
  CUSTOM_TEMPLATE_STARTERS,
  exportCustomTemplateJson,
  importCustomTemplateJson,
  slugifyDecisionKey,
  validateCustomTemplateDraft,
} from '../lib/customTemplates';
import type { CustomTemplate, DecisionSpec, UrgencyBucket } from '../lib/types';

interface TemplateBuilderModalProps {
  open: boolean;
  templates: CustomTemplate[];
  activeProjectType: string;
  onClose: () => void;
  onSaveTemplates: (
    nextTemplates: CustomTemplate[],
    selectTemplateId?: string
  ) => void;
  onToast?: (text: string, tone?: 'success' | 'info') => void;
}

interface DraftRow {
  rowId: string;
  key: string;
  title: string;
  category: string;
  urgency: UrgencyBucket;
  description: string;
  defaultQuestion: string;
}

function makeBlankRow(index: number): DraftRow {
  return {
    rowId: `row-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    key: '',
    title: '',
    category: 'Scope',
    urgency: 'blocks_quote',
    description: '',
    defaultQuestion: '',
  };
}

export function TemplateBuilderModal({
  open,
  templates,
  activeProjectType,
  onClose,
  onSaveTemplates,
  onToast,
}: TemplateBuilderModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rows, setRows] = useState<DraftRow[]>([
    makeBlankRow(0),
    makeBlankRow(1),
  ]);
  const [errors, setErrors] = useState<string[]>([]);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setRows([makeBlankRow(0), makeBlankRow(1)]);
    setErrors([]);
  };

  const loadTemplateForEdit = (tpl: CustomTemplate) => {
    setEditingId(tpl.id);
    setName(tpl.name);
    setDescription(tpl.description || '');
    setRows(
      tpl.decisions.map((d, idx) => ({
        rowId: `edit-${idx}-${d.key}`,
        key: d.key,
        title: d.title,
        category: d.category,
        urgency: d.urgency,
        description: d.description,
        defaultQuestion: d.defaultQuestion,
      }))
    );
    setErrors([]);
  };

  const handleInstallStarter = (presetId: string) => {
    const starter = CUSTOM_TEMPLATE_STARTERS.find(
      (s) => s.presetId === presetId
    );
    if (!starter) return;
    const created = buildTemplateFromStarter(starter, templates);
    const next = [...templates, created];
    onSaveTemplates(next, created.id);
    onToast?.(`Installed "${created.name}" checklist template`, 'success');
    onClose();
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);

    const result = validateCustomTemplateDraft(
      {
        id: editingId ?? undefined,
        name,
        description,
        decisions: rows.map((r) => ({
          key: r.key.trim() || slugifyDecisionKey(r.title),
          title: r.title,
          category: r.category,
          urgency: r.urgency,
          description: r.description,
          defaultQuestion: r.defaultQuestion,
        })),
      },
      templates,
      editingId ?? undefined
    );

    if (!result.valid || !result.template) {
      setErrors(result.errors);
      return;
    }

    const next = editingId
      ? templates.map((t) => (t.id === editingId ? result.template! : t))
      : [...templates, result.template];

    onSaveTemplates(next, result.template.id);
    onToast?.(
      editingId
        ? `Updated "${result.template.name}" template`
        : `Created "${result.template.name}" template`,
      'success'
    );
    resetForm();
    onClose();
  };

  const handleDeleteTemplate = (tpl: CustomTemplate) => {
    const next = templates.filter((t) => t.id !== tpl.id);
    const fallbackSelect = activeProjectType === tpl.id ? 'website' : undefined;
    onSaveTemplates(next, fallbackSelect);
    if (editingId === tpl.id) {
      resetForm();
    }
    onToast?.(`Deleted "${tpl.name}" template`, 'info');
  };

  const handleExportTemplate = (tpl: CustomTemplate) => {
    const json = exportCustomTemplateJson(tpl);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `briefready-template-${slugifyDecisionKey(tpl.name)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onToast?.(`Exported "${tpl.name}" JSON`, 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrors([]);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 512 * 1024) {
      setErrors(['Template JSON file is too large (max 512 KB).']);
      return;
    }
    try {
      const text = await file.text();
      const result = importCustomTemplateJson(text, templates);
      if (!result.valid || !result.template) {
        setErrors(result.errors);
        return;
      }
      const next = [...templates, result.template];
      onSaveTemplates(next, result.template.id);
      onToast?.(`Imported "${result.template.name}" template`, 'success');
      onClose();
    } catch {
      setErrors(['Could not read that JSON file.']);
    }
  };

  const updateRow = (
    rowId: string,
    patch: Partial<Omit<DraftRow, 'rowId'>>
  ) => {
    setRows((prev) =>
      prev.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row))
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-builder-title"
      data-testid="template-builder-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 dark:bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#0E0E12] shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#23232C] px-5 py-4">
          <div>
            <h2
              id="template-builder-title"
              className="font-heading text-xl font-medium tracking-[-0.02em] leading-[1.12] text-[#0F172A] dark:text-[#F4F4F6]"
            >
              Custom checklist templates
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#9A9AA6]">
              Use a 1-click starter or build your own service checklist. Saved
              locally in your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close custom template builder"
            className="rounded-lg p-1.5 text-[#64748B] dark:text-[#9A9AA6] hover:bg-[#F1F5F9] dark:hover:bg-[#22222B] hover:text-[#0F172A] dark:hover:text-white"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                1-Click starter templates
              </span>
              <div>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleImportFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#131318] px-2.5 py-1.5 text-[11px] font-medium text-[#334155] dark:text-[#D4D4DC] hover:border-[#2563EB] hover:text-[#1D4ED8]"
                >
                  <UploadSimple size={13} weight="regular" />
                  <span>Import JSON</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CUSTOM_TEMPLATE_STARTERS.map((starter) => (
                <div
                  key={starter.presetId}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#131318] p-3.5"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                      {starter.name}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#9A9AA6] leading-snug">
                      {starter.decisions.length} checklist items ·{' '}
                      {starter.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid={`install-starter-${starter.presetId}`}
                    onClick={() => handleInstallStarter(starter.presetId)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-2.5 py-1.5 text-[11px] font-semibold text-white shrink-0 whitespace-nowrap"
                  >
                    <Lightning size={12} weight="bold" />
                    <span>Add</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {templates.length > 0 && (
            <div className="space-y-2 border-t border-[#E2E8F0] dark:border-[#23232C] pt-5">
              <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                Your saved templates ({templates.length})
              </p>
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#23232C] rounded-xl border border-[#E2E8F0] dark:border-[#23232C]">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0F172A] dark:text-[#F4F4F6] truncate">
                        {tpl.name}
                      </p>
                      <p className="font-mono text-[11px] text-[#64748B] dark:text-[#9A9AA6]">
                        {tpl.decisions.length} checklist items
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleExportTemplate(tpl)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] dark:border-[#2E2E3A] px-2 py-1 text-[11px] text-[#475569] dark:text-[#D4D4DC] hover:border-[#2563EB] hover:text-[#1D4ED8]"
                      >
                        <DownloadSimple size={12} weight="regular" />
                        <span>JSON</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => loadTemplateForEdit(tpl)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] dark:border-[#2E2E3A] px-2 py-1 text-[11px] text-[#475569] dark:text-[#D4D4DC] hover:border-[#2563EB] hover:text-[#1D4ED8]"
                      >
                        <PencilSimple size={12} weight="regular" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(tpl)}
                        aria-label={`Delete ${tpl.name}`}
                        className="inline-flex items-center rounded-md border border-[#E2E8F0] dark:border-[#2E2E3A] p-1 text-[#64748B] hover:border-red-300 hover:text-red-600"
                      >
                        <Trash size={12} weight="regular" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={handleSaveForm}
            className="space-y-4 border-t border-[#E2E8F0] dark:border-[#23232C] pt-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F4F4F6]">
                {editingId ? 'Edit custom template' : 'Create new template'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] dark:hover:text-white"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="custom-tpl-name"
                  className="block text-[11px] font-medium text-[#334155] dark:text-[#D4D4DC]"
                >
                  Template name
                </label>
                <input
                  id="custom-tpl-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 60))}
                  placeholder="e.g. SEO Audit, Social Media Retainer"
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#131318] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F4F4F6] focus:border-[#2563EB] focus:bg-white dark:focus:bg-[#1A1A22] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="custom-tpl-desc"
                  className="block text-[11px] font-medium text-[#334155] dark:text-[#D4D4DC]"
                >
                  Short description (optional)
                </label>
                <input
                  id="custom-tpl-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value.slice(0, 200))}
                  placeholder="Key decisions required before quoting"
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#131318] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F4F4F6] focus:border-[#2563EB] focus:bg-white dark:focus:bg-[#1A1A22] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#334155] dark:text-[#D4D4DC]">
                  Checklist items (minimum 2)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRows((prev) => [...prev, makeBlankRow(prev.length)])
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] dark:border-[#2E2E3A] px-2 py-1 text-[11px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#EFF6FF] dark:hover:bg-blue-500/15"
                >
                  <Plus size={12} weight="bold" />
                  <span>Add item</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {rows.map((row, idx) => (
                  <div
                    key={row.rowId}
                    className="rounded-xl border border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#131318] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-[#64748B]">
                        ITEM {String(idx + 1).padStart(2, '0')}
                      </span>
                      {rows.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) =>
                              prev.filter((r) => r.rowId !== row.rowId)
                            )
                          }
                          aria-label={`Remove item ${idx + 1}`}
                          className="text-[#64748B] hover:text-red-600"
                        >
                          <Trash size={12} weight="regular" />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={row.title}
                        onChange={(e) =>
                          updateRow(row.rowId, {
                            title: e.target.value,
                            key:
                              row.key ||
                              slugifyDecisionKey(e.target.value),
                          })
                        }
                        placeholder="Item title (e.g. Monthly deliverables)"
                        className="rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#0E0E12] px-2.5 py-1.5 text-xs text-[#0F172A] dark:text-[#F4F4F6] focus:border-[#2563EB] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={row.key}
                        onChange={(e) =>
                          updateRow(row.rowId, {
                            key: e.target.value
                              .toLowerCase()
                              .replace(/[^a-z0-9_]/g, '_'),
                          })
                        }
                        placeholder="key_name (unique)"
                        className="rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#0E0E12] px-2.5 py-1.5 font-mono text-[11px] text-[#0F172A] dark:text-[#F4F4F6] focus:border-[#2563EB] focus:outline-none"
                      />
                      <select
                        value={row.urgency}
                        onChange={(e) =>
                          updateRow(row.rowId, {
                            urgency: e.target.value as DecisionSpec['urgency'],
                          })
                        }
                        className="rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#0E0E12] px-2.5 py-1.5 text-xs text-[#0F172A] dark:text-[#F4F4F6] focus:border-[#2563EB] focus:outline-none"
                      >
                        <option value="blocks_quote">Before quoting</option>
                        <option value="blocks_start">Before starting</option>
                        <option value="can_wait">Can wait</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={row.defaultQuestion}
                      onChange={(e) =>
                        updateRow(row.rowId, {
                          defaultQuestion: e.target.value,
                        })
                      }
                      placeholder="Follow-up question with a) / b) choices (optional)"
                      className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#0E0E12] px-2.5 py-1.5 text-xs text-[#0F172A] dark:text-[#F4F4F6] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            {errors.length > 0 && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-[#FFFBEB] dark:bg-amber-500/10 px-3.5 py-2.5 text-xs text-[#92400E] dark:text-amber-300 space-y-1"
              >
                {errors.map((err, i) => (
                  <p key={i}>{err}</p>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] px-3.5 py-2 text-xs font-medium text-[#475569] dark:text-[#D4D4DC]"
              >
                Close
              </button>
              <button
                type="submit"
                data-testid="save-custom-template-btn"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white"
              >
                <Check size={14} weight="bold" />
                <span>{editingId ? 'Save changes' : 'Save & use template'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
