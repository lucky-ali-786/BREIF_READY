'use client';

import {
  ArrowCounterClockwise,
  Checks,
  FileText,
  List,
  ListChecks,
  PaperPlaneTilt,
  Plus,
  X,
} from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_PRESETS, type SamplePreset } from '../data/samplePresets';
import {
  loadCustomTemplatesFromStorage,
  resolveDecisionMap,
  saveCustomTemplatesToStorage,
} from '../lib/customTemplates';
import {
  applyReplyLinkAnswersPipeline,
  runInitialPipeline,
  runV2ReplyPipeline,
} from '../lib/pipeline/orchestrator';
import { buildSentQuestionsSnapshot } from '../lib/pipeline/optionReplyResolver';
import { computeDecisionMapSummary } from '../lib/pipeline/quoteLockVerifier';
import { sanitizePastedPlainText } from '../lib/sanitize';
import {
  addProjectToStore,
  createEmptyWorkspaceState,
  createInitialProjectsStore,
  deleteProjectFromStore,
  findOrCreateSampleProject,
  getActiveProject,
  loadProjectsStore,
  parseAndMergeProjectsBackup,
  renameProjectInStore,
  saveProjectsStore,
  savedProjectToWorkspace,
  serializeProjectsBackup,
  switchActiveProject,
  upsertProjectWorkspace,
  type ProjectsStoreState,
} from '../lib/projectsStore';
import type {
  ActiveEmailThread,
  ActiveReplyLinkState,
  CustomTemplate,
  DeliveryLogEntry,
  ExtractedLocalContacts,
  IncomingEmailReply,
  MediaSourceMeta,
  ProjectType,
  ReplyLinkAnswer,
  ReplyResolutionSource,
  SentQuestionItem,
  SourceChannel,
  VerifiedItem,
  WorkspaceState,
  WorkspaceTab,
} from '../lib/types';
import { AgenticChatEntry } from './AgenticChatEntry';
import {
  ClientMessagePane,
  type IncomingWhatsAppReply,
} from './ClientMessagePane';
import { DecisionMapTab } from './DecisionMapTab';
import { FinalBriefTab } from './FinalBriefTab';
import { Header } from './Header';
import { ProjectsPanel } from './ProjectsPanel';
import { ReplyAndSendTab } from './ReplyAndSendTab';
import { ReviewTab, type ReviewStatusFilter } from './ReviewTab';
import { ScopePdfView } from './ScopePdfView';
import { TemplateBuilderModal } from './TemplateBuilderModal';
import { Toast, type ToastMessage } from './Toast';
import { WhatsAppConnectModal } from './WhatsAppConnectModal';
import { WorkspaceErrorBoundary } from './WorkspaceErrorBoundary';

const THEME_STORAGE_KEY = 'briefready_theme';
const PHONE_STORAGE_KEY = 'briefready_active_phone';
const WHATSAPP_CLOUD_OPT_IN_KEY = 'briefready_whatsapp_cloud_opt_in';

const EMPTY_CONTACTS: ExtractedLocalContacts = {
  emails: [],
  phones: [],
  normalizedWhatsAppPhones: [],
  upis: [],
  links: [],
};

function createEmptyWorkspace(): WorkspaceState {
  return createEmptyWorkspaceState();
}

function mergeContacts(
  base: ExtractedLocalContacts,
  extra: ExtractedLocalContacts
): ExtractedLocalContacts {
  const uniq = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));
  return {
    emails: uniq(base.emails, extra.emails),
    phones: uniq(base.phones, extra.phones),
    normalizedWhatsAppPhones: uniq(
      base.normalizedWhatsAppPhones,
      extra.normalizedWhatsAppPhones
    ),
    upis: uniq(base.upis, extra.upis),
    links: uniq(base.links, extra.links),
  };
}

function readStoredTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {}
  return 'light';
}

function readStoredActivePhone(): string {
  try {
    return window.localStorage.getItem(PHONE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function readStoredWhatsAppCloudOptIn(): boolean {
  try {
    return window.localStorage.getItem(WHATSAPP_CLOUD_OPT_IN_KEY) === 'true';
  } catch {
    return false;
  }
}

function BriefReadyWorkspaceInner() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [projectsStore, setProjectsStore] = useState<ProjectsStoreState>(
    createInitialProjectsStore
  );
  const [storageQuotaWarning, setStorageQuotaWarning] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceState>(
    createEmptyWorkspace
  );
  const [customTemplates, setCustomTemplates] = useState<CustomTemplate[]>([]);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  const [activeClientPhone, setActiveClientPhone] = useState<string>('');
  const [incomingWhatsAppReply, setIncomingWhatsAppReply] =
    useState<IncomingWhatsAppReply | null>(null);
  const [entryProjectChoice, setEntryProjectChoice] = useState<
    'auto' | ProjectType
  >('auto');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('review');
  const [reviewFilter, setReviewFilter] = useState<ReviewStatusFilter>('all');
  const [mobilePane, setMobilePane] = useState<'thread' | 'brief'>('brief');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(
    null
  );
  const [focusedDecisionKey, setFocusedDecisionKey] = useState<string | null>(
    null
  );
  const [channelStatus, setChannelStatus] = useState({
    emailConfigured: false,
    whatsappConfigured: false,
  });
  const [whatsAppCloudOptIn, setWhatsAppCloudOptIn] = useState<boolean>(false);
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
  const [checkingWhatsAppReply, setCheckingWhatsAppReply] = useState(false);
  const [incomingEmailReply, setIncomingEmailReply] =
    useState<IncomingEmailReply | null>(null);
  const [checkingEmailReply, setCheckingEmailReply] = useState(false);
  const [autoCheckEmail, setAutoCheckEmail] = useState(false);
  const [lastEmailCheckedAt, setLastEmailCheckedAt] = useState<number | null>(
    null
  );
  const [creatingReplyLink, setCreatingReplyLink] = useState(false);
  const [checkingReplyLink, setCheckingReplyLink] = useState(false);
  const [applyingReplyLink, setApplyingReplyLink] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const hydratedRef = useRef(false);
  const projectsStoreRef = useRef<ProjectsStoreState>(projectsStore);
  const workspaceRef = useRef<WorkspaceState>(workspace);
  const tabByProjectRef = useRef<Record<string, WorkspaceTab>>({});
  const saveDebounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const emailCheckAbortRef = useRef<AbortController | null>(null);
  const replyLinkCheckAbortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastManualCheckSinceRef = useRef<number>(0);

  projectsStoreRef.current = projectsStore;
  workspaceRef.current = workspace;

  useEffect(() => {
    const savedTheme = readStoredTheme();
    const savedTemplates = loadCustomTemplatesFromStorage();
    const { store } = loadProjectsStore();
    const activeProject = getActiveProject(store);
    const hydratedWorkspace = savedProjectToWorkspace(
      activeProject,
      savedTemplates
    );
    const savedPhone =
      readStoredActivePhone() ||
      hydratedWorkspace.extractedContacts.normalizedWhatsAppPhones[0] ||
      '';
    const savedOptIn = readStoredWhatsAppCloudOptIn();

    lastManualCheckSinceRef.current = Date.now();
    hydratedRef.current = true;
    projectsStoreRef.current = store;
    workspaceRef.current = hydratedWorkspace;

    const root = document.documentElement;
    if (savedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    setTheme(savedTheme);
    setCustomTemplates(savedTemplates);
    setProjectsStore(store);
    setWorkspace(hydratedWorkspace);

    if (savedPhone) {
      setActiveClientPhone(savedPhone);
    }
    if (savedOptIn) {
      setWhatsAppCloudOptIn(savedOptIn);
    }
  }, []);

  const showToast = useCallback(
    (text: string, tone: 'success' | 'info' = 'success') => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: String(Date.now()), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3200);
    },
    []
  );

  const handleSetTheme = useCallback((next: 'light' | 'dark') => {
    setTheme(next);
    const root = document.documentElement;
    if (next === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {}
  }, []);

  const handleUpdateActivePhone = useCallback((phone: string) => {
    setActiveClientPhone(phone);
    try {
      if (phone) {
        window.localStorage.setItem(PHONE_STORAGE_KEY, phone);
      } else {
        window.localStorage.removeItem(PHONE_STORAGE_KEY);
      }
    } catch {}
  }, []);

  const handleChangeWhatsAppCloudOptIn = useCallback((enabled: boolean) => {
    setWhatsAppCloudOptIn(enabled);
    try {
      window.localStorage.setItem(
        WHATSAPP_CLOUD_OPT_IN_KEY,
        enabled ? 'true' : 'false'
      );
    } catch {}
  }, []);

  const handleWhatsAppStatusLoaded = useCallback((configured: boolean) => {
    setChannelStatus((prev) => ({
      ...prev,
      whatsappConfigured: configured,
    }));
  }, []);

  useEffect(() => {
    fetch('/api/channels/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((channels: { emailConfigured?: boolean } | null) => {
        if (!channels) return;
        setChannelStatus((prev) => ({
          ...prev,
          emailConfigured: Boolean(channels.emailConfigured),
        }));
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (!whatsAppCloudOptIn) return;
    fetch('/api/whatsapp/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((wa: { configured?: boolean } | null) => {
        setChannelStatus((prev) => ({
          ...prev,
          whatsappConfigured: Boolean(wa?.configured),
        }));
      })
      .catch(() => null);
  }, [whatsAppCloudOptIn]);

  const persistStore = useCallback(
    (nextStore: ProjectsStoreState) => {
      projectsStoreRef.current = nextStore;
      setProjectsStore(nextStore);
      const res = saveProjectsStore(nextStore);
      setStorageQuotaWarning(res.quotaWarning);
      if (res.quotaExceeded) {
        showToast(
          'Device storage is full. Export a backup and delete older projects.',
          'info'
        );
      }
    },
    [showToast]
  );

  const flushActiveWorkspaceToStore = useCallback((): ProjectsStoreState => {
    if (saveDebounceRef.current !== null) {
      window.clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }
    const currentStore = projectsStoreRef.current;
    const synced = upsertProjectWorkspace(
      currentStore,
      currentStore.activeProjectId,
      workspaceRef.current
    );
    projectsStoreRef.current = synced;
    return synced;
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    if (saveDebounceRef.current !== null) {
      window.clearTimeout(saveDebounceRef.current);
    }
    saveDebounceRef.current = window.setTimeout(() => {
      saveDebounceRef.current = null;
      const currentStore = projectsStoreRef.current;
      const nextStore = upsertProjectWorkspace(
        currentStore,
        currentStore.activeProjectId,
        workspace
      );
      persistStore(nextStore);
    }, 220);

    return () => {
      if (saveDebounceRef.current !== null) {
        window.clearTimeout(saveDebounceRef.current);
        saveDebounceRef.current = null;
      }
    };
  }, [workspace, persistStore]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      emailCheckAbortRef.current?.abort();
      replyLinkCheckAbortRef.current?.abort();
      if (saveDebounceRef.current !== null) {
        window.clearTimeout(saveDebounceRef.current);
      }
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const inWorkspace = Boolean(workspace.lastAnalyzedAt);
  const whatsAppCloudActive =
    whatsAppCloudOptIn && channelStatus.whatsappConfigured;

  const activeCustomDecisionMap = useMemo(
    () => resolveDecisionMap(workspace.projectType, customTemplates),
    [workspace.projectType, customTemplates]
  );

  const resolveMapForType = useCallback(
    (type: ProjectType, templatesList: CustomTemplate[] = customTemplates) => {
      if (!type.startsWith('custom:')) return null;
      return resolveDecisionMap(type, templatesList);
    },
    [customTemplates]
  );

  const handleCheckWhatsAppReply = useCallback(async () => {
    if (!whatsAppCloudActive || !activeClientPhone || checkingWhatsAppReply) {
      return;
    }
    setCheckingWhatsAppReply(true);
    try {
      const res = await fetch(
        `/api/whatsapp/poll?phone=${encodeURIComponent(
          activeClientPhone
        )}&since=${lastManualCheckSinceRef.current}`
      );
      if (!res.ok) {
        showToast('Could not check for WhatsApp replies right now', 'info');
        return;
      }
      const data = (await res.json()) as {
        messages?: Array<{
          body: string;
          senderName?: string;
          timestamp: number;
        }>;
      };
      const incoming = Array.isArray(data.messages) ? data.messages : [];
      if (incoming.length === 0) {
        showToast('No new WhatsApp replies yet', 'info');
        return;
      }

      const newestTs = Math.max(...incoming.map((m) => m.timestamp));
      lastManualCheckSinceRef.current = newestTs;
      const combinedBody = incoming.map((m) => m.body).join('\n');
      const senderName = incoming[incoming.length - 1]?.senderName;

      setIncomingWhatsAppReply((prev) => ({
        body: prev ? `${prev.body}\n${combinedBody}` : combinedBody,
        senderName: senderName || prev?.senderName,
        timestamp: newestTs,
        count: (prev?.count ?? 0) + incoming.length,
      }));
      showToast('Loaded new WhatsApp reply', 'success');
    } catch {
      showToast('Could not check for WhatsApp replies right now', 'info');
    } finally {
      setCheckingWhatsAppReply(false);
    }
  }, [
    whatsAppCloudActive,
    activeClientPhone,
    checkingWhatsAppReply,
    showToast,
  ]);

  const executeAnalysis = useCallback(
    async (
      messageText: string,
      overrideType?: ProjectType,
      titleHint?: string,
      channelHint?: SourceChannel,
      templatesOverride?: CustomTemplate[]
    ) => {
      const trimmed = messageText.trim();
      if (!trimmed) {
        showToast('Paste a client message to build your brief', 'info');
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setStepIndex(0);
      setActiveHighlightId(null);
      setIncomingWhatsAppReply(null);
      setIncomingEmailReply(null);
      setAutoCheckEmail(false);
      setLastEmailCheckedAt(null);
      emailCheckAbortRef.current?.abort();
      replyLinkCheckAbortRef.current?.abort();
      setReviewFilter('all');

      const templatesList = templatesOverride ?? customTemplates;
      const customMap = overrideType
        ? resolveMapForType(overrideType, templatesList)
        : null;

      setWorkspace((prev) => ({
        ...prev,
        rawMessage: trimmed,
        sourceChannel: channelHint ?? prev.sourceChannel,
        lastAnalyzedAt: prev.lastAnalyzedAt ?? new Date().toISOString(),
      }));

      try {
        const result = await runInitialPipeline({
          rawMessage: trimmed,
          overrideProjectType: overrideType,
          customDecisionMap: customMap,
          signal: controller.signal,
          onStep: ({ stepIndex: idx }) => setStepIndex(idx),
        });

        if (controller.signal.aborted) return;

        if (result.contacts.normalizedWhatsAppPhones[0]) {
          handleUpdateActivePhone(result.contacts.normalizedWhatsAppPhones[0]);
        }

        const resolvedMap = resolveDecisionMap(
          result.projectType,
          templatesList
        );

        setWorkspace((prev) => ({
          ...prev,
          rawMessage: result.cleanedMessage,
          replyV2Message: '',
          sourceChannel: channelHint ?? prev.sourceChannel,
          projectType: result.projectType,
          projectTypeOverridden: Boolean(overrideType),
          version: 'v1',
          pipelineMode: result.pipelineMode,
          pipelineNotice: result.pipelineNotice,
          items: result.items,
          v1Snapshot: null,
          briefTitle: titleHint || `${resolvedMap.label} Project Brief`,
          piiCounts: result.piiCounts,
          extractedContacts: result.contacts,
          deliveryLog: [],
          activeEmailThread: null,
          activeReplyLink: null,
          changeLog: [],
          sentQuestions: buildSentQuestionsSnapshot(
            result.projectType,
            result.items,
            undefined,
            customMap
          ),
          lastAnalyzedAt: new Date().toISOString(),
        }));

        if (result.truncated) {
          showToast('Message trimmed to 5,000 characters', 'info');
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        showToast('Brief updated from client message', 'info');
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [showToast, handleUpdateActivePhone, customTemplates, resolveMapForType]
  );

  const handleSaveCustomTemplates = useCallback(
    (nextTemplates: CustomTemplate[], selectTemplateId?: string) => {
      setCustomTemplates(nextTemplates);
      saveCustomTemplatesToStorage(nextTemplates);

      if (selectTemplateId) {
        if (inWorkspace) {
          setWorkspace((prev) => ({
            ...prev,
            projectType: selectTemplateId,
            projectTypeOverridden: true,
          }));
          if (workspace.rawMessage.trim()) {
            void executeAnalysis(
              workspace.rawMessage,
              selectTemplateId,
              undefined,
              undefined,
              nextTemplates
            );
          }
        } else {
          setEntryProjectChoice(selectTemplateId);
        }
      } else if (
        workspace.projectType.startsWith('custom:') &&
        !nextTemplates.some((t) => t.id === workspace.projectType)
      ) {
        setWorkspace((prev) => ({
          ...prev,
          projectType: 'website',
          projectTypeOverridden: false,
        }));
      }
    },
    [inWorkspace, workspace.rawMessage, workspace.projectType, executeAnalysis]
  );

  const abortAllInFlight = useCallback(() => {
    abortRef.current?.abort();
    emailCheckAbortRef.current?.abort();
    replyLinkCheckAbortRef.current?.abort();
    setLoading(false);
    setCreatingReplyLink(false);
    setCheckingReplyLink(false);
    setApplyingReplyLink(false);
    setCheckingEmailReply(false);
    setCheckingWhatsAppReply(false);
    setActiveHighlightId(null);
    setFocusedDecisionKey(null);
    setIncomingWhatsAppReply(null);
    setIncomingEmailReply(null);
    setAutoCheckEmail(false);
    setLastEmailCheckedAt(null);
    setReviewFilter('all');
  }, []);

  const handleSelectProject = useCallback(
    (projectId: string) => {
      const currentActiveId = projectsStoreRef.current.activeProjectId;
      if (projectId === currentActiveId) return;

      tabByProjectRef.current[currentActiveId] = activeTab;
      const flushed = flushActiveWorkspaceToStore();
      const target = flushed.projects.find((p) => p.id === projectId);
      if (!target) return;

      abortAllInFlight();
      const switched = switchActiveProject(flushed, projectId);
      persistStore(switched);

      const nextWs = savedProjectToWorkspace(target, customTemplates);
      workspaceRef.current = nextWs;
      setWorkspace(nextWs);
      setEntryProjectChoice('auto');
      setActiveTab(tabByProjectRef.current[projectId] ?? 'review');
      setMobilePane('brief');
      handleUpdateActivePhone(
        nextWs.extractedContacts.normalizedWhatsAppPhones[0] || ''
      );
    },
    [
      activeTab,
      flushActiveWorkspaceToStore,
      abortAllInFlight,
      persistStore,
      customTemplates,
      handleUpdateActivePhone,
    ]
  );

  const handleCreateProject = useCallback(() => {
    const currentActiveId = projectsStoreRef.current.activeProjectId;
    tabByProjectRef.current[currentActiveId] = activeTab;
    const flushed = flushActiveWorkspaceToStore();
    abortAllInFlight();

    const { store: nextStore, project, atCapacity } = addProjectToStore(flushed);
    persistStore(nextStore);

    const blankWs = savedProjectToWorkspace(project, customTemplates);
    workspaceRef.current = blankWs;
    setWorkspace(blankWs);
    setEntryProjectChoice('auto');
    setActiveTab('review');
    setMobilePane('brief');
    handleUpdateActivePhone('');

    if (atCapacity) {
      showToast(
        'Project limit reached — oldest brief was trimmed. Export a backup to archive projects.',
        'info'
      );
    } else {
      showToast('Started a new project', 'info');
    }
  }, [
    activeTab,
    flushActiveWorkspaceToStore,
    abortAllInFlight,
    persistStore,
    customTemplates,
    handleUpdateActivePhone,
    showToast,
  ]);

  const handleRenameProject = useCallback(
    (projectId: string, nextTitle: string) => {
      const flushed = flushActiveWorkspaceToStore();
      const updated = renameProjectInStore(flushed, projectId, nextTitle);
      persistStore(updated);
      if (projectId === updated.activeProjectId) {
        setWorkspace((prev) => ({
          ...prev,
          briefTitle: nextTitle.trim().slice(0, 120) || prev.briefTitle,
        }));
      }
      showToast('Project renamed');
    },
    [flushActiveWorkspaceToStore, persistStore, showToast]
  );

  const handleDeleteProject = useCallback(
    (projectId: string) => {
      const wasActive = projectId === projectsStoreRef.current.activeProjectId;
      const flushed = flushActiveWorkspaceToStore();
      if (wasActive) {
        abortAllInFlight();
      }
      delete tabByProjectRef.current[projectId];
      const { store: nextStore, createdReplacement } = deleteProjectFromStore(
        flushed,
        projectId
      );
      persistStore(nextStore);

      if (wasActive || createdReplacement) {
        const nextActive = getActiveProject(nextStore);
        const nextWs = savedProjectToWorkspace(nextActive, customTemplates);
        workspaceRef.current = nextWs;
        setWorkspace(nextWs);
        setEntryProjectChoice('auto');
        setActiveTab(
          createdReplacement
            ? 'review'
            : (tabByProjectRef.current[nextActive.id] ?? 'review')
        );
        setMobilePane('brief');
        handleUpdateActivePhone(
          nextWs.extractedContacts.normalizedWhatsAppPhones[0] || ''
        );
      }

      showToast(
        createdReplacement
          ? 'Project deleted — opened a fresh blank project'
          : 'Project deleted',
        'info'
      );
    },
    [
      flushActiveWorkspaceToStore,
      abortAllInFlight,
      persistStore,
      customTemplates,
      handleUpdateActivePhone,
      showToast,
    ]
  );

  const handleExportProjectsBackup = useCallback(() => {
    const flushed = flushActiveWorkspaceToStore();
    persistStore(flushed);
    const { filename, json } = serializeProjectsBackup(
      flushed,
      customTemplates
    );
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${flushed.projects.length} ${flushed.projects.length === 1 ? 'project' : 'projects'}`);
  }, [flushActiveWorkspaceToStore, persistStore, customTemplates, showToast]);

  const handleImportProjectsBackup = useCallback(
    (rawJson: string): { ok: boolean; error?: string } => {
      const flushed = flushActiveWorkspaceToStore();
      const result = parseAndMergeProjectsBackup(
        rawJson,
        flushed,
        customTemplates
      );
      if (result.ok === false) {
        return { ok: false, error: result.error };
      }

      abortAllInFlight();
      if (result.importedTemplatesCount > 0) {
        setCustomTemplates(result.templates);
        saveCustomTemplatesToStorage(result.templates);
      }
      persistStore(result.store);

      const nextActive = getActiveProject(result.store);
      const nextWs = savedProjectToWorkspace(nextActive, result.templates);
      workspaceRef.current = nextWs;
      setWorkspace(nextWs);
      setActiveTab('review');
      setMobilePane('brief');
      handleUpdateActivePhone(
        nextWs.extractedContacts.normalizedWhatsAppPhones[0] || ''
      );

      showToast(
        `Imported ${result.importedProjectsCount} ${
          result.importedProjectsCount === 1 ? 'project' : 'projects'
        }`
      );
      return { ok: true };
    },
    [
      flushActiveWorkspaceToStore,
      customTemplates,
      abortAllInFlight,
      persistStore,
      handleUpdateActivePhone,
      showToast,
    ]
  );

  const handleSelectPreset = useCallback(
    (preset: SamplePreset) => {
      const currentActiveId = projectsStoreRef.current.activeProjectId;
      tabByProjectRef.current[currentActiveId] = activeTab;
      const flushed = flushActiveWorkspaceToStore();
      abortAllInFlight();

      const { store: nextStore, project, reused } = findOrCreateSampleProject(
        flushed,
        {
          id: preset.id,
          shortLabel: preset.shortLabel,
          message: preset.message,
          channel: preset.channel,
        }
      );
      persistStore(nextStore);

      const nextWs = savedProjectToWorkspace(project, customTemplates);
      workspaceRef.current = nextWs;
      setWorkspace(nextWs);
      setEntryProjectChoice('auto');
      setActiveTab(
        reused ? (tabByProjectRef.current[project.id] ?? 'review') : 'review'
      );
      setMobilePane('brief');

      if (reused && nextWs.lastAnalyzedAt && nextWs.items.length > 0) {
        handleUpdateActivePhone(
          nextWs.extractedContacts.normalizedWhatsAppPhones[0] || ''
        );
        return;
      }

      void executeAnalysis(
        preset.message,
        undefined,
        preset.shortLabel,
        preset.channel
      );
    },
    [
      activeTab,
      flushActiveWorkspaceToStore,
      abortAllInFlight,
      persistStore,
      customTemplates,
      handleUpdateActivePhone,
      executeAnalysis,
    ]
  );

  const handleOverrideProjectType = useCallback(
    (nextType: ProjectType) => {
      setWorkspace((prev) => ({
        ...prev,
        projectType: nextType,
        projectTypeOverridden: true,
      }));
      if (workspace.rawMessage.trim()) {
        void executeAnalysis(workspace.rawMessage, nextType);
      }
    },
    [workspace.rawMessage, executeAnalysis]
  );

  const handleSubmitV2Reply = useCallback(
    async (
      replyText: string,
      resolvedVia: ReplyResolutionSource = 'Manual Paste'
    ) => {
      if (!replyText.trim() || !workspace.lastAnalyzedAt) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setStepIndex(0);

      try {
        const baselineV1Items = workspace.v1Snapshot
          ? workspace.v1Snapshot.items
          : workspace.items;

        const customMap = resolveMapForType(workspace.projectType);

        const result = await runV2ReplyPipeline({
          replyMessage: replyText,
          projectType: workspace.projectType,
          customDecisionMap: customMap,
          v1Items: baselineV1Items,
          sentQuestions: workspace.sentQuestions,
          resolvedVia,
          signal: controller.signal,
          onStep: ({ stepIndex: idx }) => setStepIndex(idx),
        });

        if (controller.signal.aborted) return;

        setWorkspace((prev) => ({
          ...prev,
          replyV2Message: result.cleanedReply,
          version: 'v2',
          pipelineMode: result.pipelineMode,
          pipelineNotice: result.pipelineNotice,
          v1Snapshot: prev.v1Snapshot ?? {
            version: 'v1',
            timestamp: prev.lastAnalyzedAt ?? new Date().toISOString(),
            items: prev.items,
            pipelineMode: prev.pipelineMode,
            notice: prev.pipelineNotice ?? undefined,
          },
          items: result.mergedItems,
          changeLog: [
            ...(prev.changeLog ?? []),
            ...result.changeLogEntries.filter(
              (e) =>
                !(prev.changeLog ?? []).some(
                  (existing) =>
                    existing.decisionKey === e.decisionKey &&
                    existing.resolvedVia === e.resolvedVia &&
                    existing.quoteProof === e.quoteProof
                )
            ),
          ],
          piiCounts: {
            phone: prev.piiCounts.phone + result.replyPiiCounts.phone,
            email: prev.piiCounts.email + result.replyPiiCounts.email,
            upi: prev.piiCounts.upi + result.replyPiiCounts.upi,
            link: prev.piiCounts.link + result.replyPiiCounts.link,
            total: prev.piiCounts.total + result.replyPiiCounts.total,
          },
          extractedContacts: mergeContacts(
            prev.extractedContacts,
            result.replyContacts
          ),
          lastAnalyzedAt: new Date().toISOString(),
        }));

        showToast(
          result.resolvedCount > 0
            ? `Draft 2 ready — ${result.resolvedCount} ${
                result.resolvedCount === 1 ? 'item' : 'items'
              } resolved`
            : 'Reply added — no open items were resolved yet',
          result.resolvedCount > 0 ? 'success' : 'info'
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        showToast('Could not process reply — please try again', 'info');
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [
      workspace.lastAnalyzedAt,
      workspace.v1Snapshot,
      workspace.items,
      workspace.projectType,
      workspace.sentQuestions,
      resolveMapForType,
      showToast,
    ]
  );

  const handleEnsureReplyLink = useCallback(
    async (
      questions: SentQuestionItem[],
      questionHash: string
    ): Promise<string | null> => {
      const existing = workspace.activeReplyLink;
      if (
        existing &&
        existing.status === 'pending' &&
        existing.questionHash === questionHash
      ) {
        return existing.url;
      }

      if (creatingReplyLink || questions.length === 0) return null;
      setCreatingReplyLink(true);
      try {
        const res = await fetch('/api/reply-links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectTitle: workspace.briefTitle,
            projectType: workspace.projectType,
            threadRef: workspace.activeEmailThread?.threadRef,
            questions: questions.map((q) => ({
              number: q.number,
              decisionKey: q.decisionKey,
              label: q.label || q.decisionKey,
              question: q.question,
              options: q.options,
            })),
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          code?: string;
          threadRef?: string;
          url?: string;
          expiresAt?: string;
          error?: string;
        };

        if (!res.ok || !data.ok || !data.code || !data.url) {
          showToast(
            data.error || 'Could not create client reply link right now',
            'info'
          );
          return null;
        }

        const nextLink: ActiveReplyLinkState = {
          code: data.code,
          threadRef: data.threadRef || data.code.slice(0, 7),
          url: data.url,
          createdAt: new Date().toISOString(),
          status: 'pending',
          expiresAt:
            data.expiresAt ||
            new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          questionHash,
          questions: questions.map((q) => ({
            number: q.number,
            decisionKey: q.decisionKey,
            label: q.label || q.decisionKey,
            question: q.question,
            options: q.options,
          })),
          applied: false,
        };

        setWorkspace((prev) => ({
          ...prev,
          activeReplyLink: nextLink,
        }));
        showToast('30-second client reply link created', 'success');
        return data.url;
      } catch {
        showToast('Could not create client reply link right now', 'info');
        return null;
      } finally {
        setCreatingReplyLink(false);
      }
    },
    [
      workspace.activeReplyLink,
      workspace.briefTitle,
      workspace.projectType,
      workspace.activeEmailThread?.threadRef,
      creatingReplyLink,
      showToast,
    ]
  );

  const handleCheckReplyLink = useCallback(
    async (options?: { silent?: boolean }) => {
      const link = workspace.activeReplyLink;
      if (!link || checkingReplyLink) return;

      replyLinkCheckAbortRef.current?.abort();
      const controller = new AbortController();
      replyLinkCheckAbortRef.current = controller;

      setCheckingReplyLink(true);
      try {
        const res = await fetch(
          `/api/reply-links/${encodeURIComponent(link.code)}`,
          { signal: controller.signal }
        );
        const data = (await res.json()) as {
          ok?: boolean;
          session?: {
            status: 'pending' | 'answered';
            answers?: ReplyLinkAnswer[];
            extraNote?: string;
            answeredAt?: string;
          };
          error?: string;
        };

        if (res.status === 410 || res.status === 404) {
          setWorkspace((prev) =>
            prev.activeReplyLink
              ? {
                  ...prev,
                  activeReplyLink: {
                    ...prev.activeReplyLink,
                    status: 'expired',
                  },
                }
              : prev
          );
          if (!options?.silent) {
            showToast('Reply link expired — generate a fresh link', 'info');
          }
          return;
        }

        if (!res.ok || !data.ok || !data.session) {
          if (!options?.silent) {
            showToast(
              data.error || 'Could not check reply link status right now',
              'info'
            );
          }
          return;
        }

        if (data.session.status === 'answered') {
          const alreadyKnown = link.status === 'answered';
          setWorkspace((prev) =>
            prev.activeReplyLink
              ? {
                  ...prev,
                  activeReplyLink: {
                    ...prev.activeReplyLink,
                    status: 'answered',
                    answers: data.session?.answers || [],
                    extraNote: data.session?.extraNote || '',
                    answeredAt:
                      data.session?.answeredAt || new Date().toISOString(),
                  },
                }
              : prev
          );
          if (!alreadyKnown || !options?.silent) {
            showToast('Client submitted answers via Reply Link!', 'success');
          }
        } else if (!options?.silent) {
          showToast('Waiting for client to submit answers', 'info');
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!options?.silent) {
          showToast('Could not check reply link status right now', 'info');
        }
      } finally {
        if (replyLinkCheckAbortRef.current === controller) {
          setCheckingReplyLink(false);
        }
      }
    },
    [workspace.activeReplyLink, checkingReplyLink, showToast]
  );

  useEffect(() => {
    const link = workspace.activeReplyLink;
    if (!link || link.status !== 'pending') return;

    const timer = window.setInterval(() => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        return;
      }
      void handleCheckReplyLink({ silent: true });
    }, 20_000);

    return () => {
      window.clearInterval(timer);
    };
  }, [workspace.activeReplyLink, handleCheckReplyLink]);

  const handleApplyReplyLink = useCallback(async () => {
    const link = workspace.activeReplyLink;
    if (
      !link ||
      link.status !== 'answered' ||
      link.applied ||
      applyingReplyLink
    ) {
      return;
    }

    setApplyingReplyLink(true);
    try {
      const baselineV1Items = workspace.v1Snapshot
        ? workspace.v1Snapshot.items
        : workspace.items;
      const customMap = resolveMapForType(workspace.projectType);

      const fallbackQuestions = (workspace.sentQuestions || []).map((q) => ({
        number: q.number,
        decisionKey: q.decisionKey,
        label: q.label || q.decisionKey,
        question: q.question,
        options: q.options,
      }));

      const result = await applyReplyLinkAnswersPipeline({
        projectType: workspace.projectType,
        customDecisionMap: customMap,
        v1Items: baselineV1Items,
        questions: link.questions ?? fallbackQuestions,
        answers: link.answers || [],
        extraNote: link.extraNote || '',
      });

      setWorkspace((prev) => ({
        ...prev,
        replyV2Message: result.cleanedReply,
        version: 'v2',
        pipelineMode: result.pipelineMode,
        pipelineNotice: result.pipelineNotice,
        v1Snapshot: prev.v1Snapshot ?? {
          version: 'v1',
          timestamp: prev.lastAnalyzedAt ?? new Date().toISOString(),
          items: prev.items,
          pipelineMode: prev.pipelineMode,
          notice: prev.pipelineNotice ?? undefined,
        },
        items: result.mergedItems,
        changeLog: [
          ...(prev.changeLog ?? []),
          ...result.changeLogEntries.filter(
            (e) =>
              !(prev.changeLog ?? []).some(
                (existing) =>
                  existing.decisionKey === e.decisionKey &&
                  existing.resolvedVia === e.resolvedVia &&
                  existing.quoteProof === e.quoteProof
              )
          ),
        ],
        activeReplyLink: prev.activeReplyLink
          ? { ...prev.activeReplyLink, applied: true }
          : null,
        deliveryLog: [
          ...prev.deliveryLog,
          {
            id: `reply-link-${Date.now().toString(36)}`,
            channel: 'reply_link',
            method: 'reply_received',
            recipient: link.code,
            questionCount: (link.answers || []).length,
            timestamp: link.answeredAt || new Date().toISOString(),
          },
        ],
        lastAnalyzedAt: new Date().toISOString(),
      }));

      setActiveTab('brief');
      showToast(
        `Brief updated to Draft 2 — ${result.resolvedCount} ${
          result.resolvedCount === 1 ? 'item' : 'items'
        } confirmed via Reply Link`,
        'success'
      );
    } catch {
      showToast('Could not apply reply link answers right now', 'info');
    } finally {
      setApplyingReplyLink(false);
    }
  }, [
    workspace.activeReplyLink,
    workspace.v1Snapshot,
    workspace.items,
    workspace.projectType,
    applyingReplyLink,
    resolveMapForType,
    showToast,
  ]);

  const handleApplyIncomingWhatsAppReply = useCallback(() => {
    if (!incomingWhatsAppReply) return;
    const textToApply = incomingWhatsAppReply.body;
    setIncomingWhatsAppReply(null);
    void handleSubmitV2Reply(textToApply, 'Manual Paste');
  }, [incomingWhatsAppReply, handleSubmitV2Reply]);

  const handleEmailSent = useCallback((thread: ActiveEmailThread) => {
    setIncomingEmailReply(null);
    setLastEmailCheckedAt(null);
    setWorkspace((prev) => ({
      ...prev,
      activeEmailThread: thread,
    }));
  }, []);

  const handleCheckEmailReply = useCallback(
    async (options?: { silent?: boolean }) => {
      const thread = workspace.activeEmailThread;
      if (!thread || checkingEmailReply) return;

      emailCheckAbortRef.current?.abort();
      const controller = new AbortController();
      emailCheckAbortRef.current = controller;

      setCheckingEmailReply(true);
      try {
        const res = await fetch('/api/email/check-reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientEmail: thread.clientEmail,
            threadRef: thread.threadRef,
            originalMessageId: thread.originalMessageId,
            sentAt: thread.sentAt,
            appliedReplyIds: thread.appliedReplyIds,
          }),
          signal: controller.signal,
        });

        const data = (await res.json()) as {
          found?: boolean;
          configured?: boolean;
          reply?: IncomingEmailReply;
          error?: string;
        };

        setLastEmailCheckedAt(Date.now());

        if (!res.ok) {
          if (res.status === 400 || res.status === 401) {
            setAutoCheckEmail(false);
          }
          if (!options?.silent) {
            showToast(
              data.error || 'Could not check Gmail inbox right now',
              'info'
            );
          }
          return;
        }

        if (data.found && data.reply) {
          const sanitizedText = sanitizePastedPlainText(data.reply.cleanText);
          setIncomingEmailReply({
            ...data.reply,
            cleanText: sanitizedText,
          });
          showToast(
            `Email reply received from ${data.reply.from}`,
            'success'
          );
        } else if (!options?.silent) {
          showToast('No new email reply yet', 'info');
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!options?.silent) {
          showToast('Could not check Gmail inbox right now', 'info');
        }
      } finally {
        if (emailCheckAbortRef.current === controller) {
          setCheckingEmailReply(false);
        }
      }
    },
    [workspace.activeEmailThread, checkingEmailReply, showToast]
  );

  useEffect(() => {
    if (!autoCheckEmail || !workspace.activeEmailThread || incomingEmailReply) {
      return;
    }

    const timer = window.setInterval(() => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        return;
      }
      void handleCheckEmailReply({ silent: true });
    }, 30_000);

    return () => {
      window.clearInterval(timer);
    };
  }, [
    autoCheckEmail,
    workspace.activeEmailThread,
    incomingEmailReply,
    handleCheckEmailReply,
  ]);

  const handleApplyIncomingEmailReply = useCallback(
    (editedText: string) => {
      if (!incomingEmailReply) return;
      const sanitized = sanitizePastedPlainText(editedText).trim();
      if (!sanitized) return;

      const replyToApply = incomingEmailReply;
      setIncomingEmailReply(null);
      setAutoCheckEmail(false);

      setWorkspace((prev) => {
        const prevThread = prev.activeEmailThread;
        const nextThread = prevThread
          ? {
              ...prevThread,
              appliedReplyIds: prevThread.appliedReplyIds.includes(
                replyToApply.messageId
              )
                ? prevThread.appliedReplyIds
                : [...prevThread.appliedReplyIds, replyToApply.messageId],
            }
          : null;

        return {
          ...prev,
          activeEmailThread: nextThread,
          deliveryLog: [
            ...prev.deliveryLog,
            {
              id: `reply-email-${Date.now().toString(36)}`,
              channel: 'email',
              method: 'reply_received',
              recipient: replyToApply.from,
              questionCount: 0,
              timestamp: new Date(
                replyToApply.receivedAt || Date.now()
              ).toISOString(),
            },
          ],
        };
      });

      void handleSubmitV2Reply(sanitized, 'Gmail IMAP');
    },
    [incomingEmailReply, handleSubmitV2Reply]
  );

  const handleDismissIncomingEmailReply = useCallback(() => {
    if (!incomingEmailReply) return;
    const dismissedId = incomingEmailReply.messageId;
    setIncomingEmailReply(null);
    setWorkspace((prev) => {
      if (!prev.activeEmailThread) return prev;
      if (prev.activeEmailThread.appliedReplyIds.includes(dismissedId)) {
        return prev;
      }
      return {
        ...prev,
        activeEmailThread: {
          ...prev.activeEmailThread,
          appliedReplyIds: [
            ...prev.activeEmailThread.appliedReplyIds,
            dismissedId,
          ],
        },
      };
    });
  }, [incomingEmailReply]);

  const handleUpdateItemSummary = useCallback(
    (itemId: string, nextSummary: string) => {
      setWorkspace((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                summary: nextSummary,
                status: 'confirmed_by_you',
                userEdited: true,
                hallucinationDowngraded: false,
                riskExplanation: undefined,
              }
            : item
        ),
      }));
      showToast('Saved as confirmed');
    },
    [showToast]
  );

  const handleManualConfirmDecision = useCallback(
    (decisionKey: string, summaryText: string) => {
      setWorkspace((prev) => {
        const mapCfg = resolveDecisionMap(prev.projectType, customTemplates);
        const spec = mapCfg.decisions.find((d) => d.key === decisionKey);
        const existingIdx = prev.items.findIndex(
          (item) => item.decisionKey === decisionKey
        );

        let nextItems: VerifiedItem[];
        if (existingIdx !== -1) {
          nextItems = prev.items.map((item, idx) =>
            idx === existingIdx
              ? {
                  ...item,
                  summary: summaryText,
                  status: 'confirmed_by_you',
                  userEdited: true,
                  hallucinationDowngraded: false,
                  riskExplanation: undefined,
                }
              : item
          );
        } else {
          nextItems = [
            ...prev.items,
            {
              id: `manual-${decisionKey}-${Date.now().toString(36)}`,
              category: spec?.category ?? 'Scope',
              decisionKey,
              decisionTitle: spec?.title ?? decisionKey,
              urgency: spec?.urgency ?? 'blocks_start',
              summary: summaryText,
              exactQuote: '',
              status: 'confirmed_by_you',
              startIndex: null,
              endIndex: null,
              source: 'manual',
              followUpQuestion: spec?.defaultQuestion ?? '',
              userEdited: true,
            },
          ];
        }

        return { ...prev, items: nextItems };
      });
      showToast('Saved to checklist');
    },
    [customTemplates, showToast]
  );

  const handleUpdateQuestion = useCallback(
    (itemId: string, nextQuestion: string) => {
      setWorkspace((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === itemId
            ? { ...item, followUpQuestion: nextQuestion }
            : item
        ),
      }));
    },
    []
  );

  const handleLogDelivery = useCallback((entry: DeliveryLogEntry) => {
    setWorkspace((prev) => ({
      ...prev,
      deliveryLog: [...prev.deliveryLog, entry],
    }));
  }, []);

  const handleSyncSentQuestions = useCallback((questions: SentQuestionItem[]) => {
    setWorkspace((prev) => ({
      ...prev,
      sentQuestions: questions,
    }));
  }, []);

  const handleHighlightFromRight = useCallback((item: VerifiedItem) => {
    setActiveHighlightId(item.id);
    setMobilePane('thread');
  }, []);

  const handleHighlightFromLeft = useCallback((itemId: string) => {
    setActiveHighlightId(itemId);
    setActiveTab('review');
    setReviewFilter('all');
    setMobilePane('brief');
  }, []);

  const handleResetWorkspace = useCallback(() => {
    handleCreateProject();
  }, [handleCreateProject]);

  const customMapProp = workspace.projectType.startsWith('custom:')
    ? activeCustomDecisionMap
    : null;

  const summary = useMemo(
    () =>
      computeDecisionMapSummary(
        workspace.projectType,
        workspace.items,
        customMapProp
      ),
    [workspace.projectType, workspace.items, customMapProp]
  );

  const counts = useMemo(() => {
    const confirmed = workspace.items.filter(
      (i) => i.status === 'confirmed' || i.status === 'confirmed_by_you'
    ).length;
    const unclear = workspace.items.filter((i) => i.status === 'unclear').length;
    const missing = workspace.items.filter((i) => i.status === 'missing').length;
    return { confirmed, unclear, missing, openQuestions: unclear + missing };
  }, [workspace.items]);

  const replyStatusBadge: 'ready' | 'waiting' | null =
    (workspace.activeReplyLink?.status === 'answered' &&
      !workspace.activeReplyLink.applied) ||
    Boolean(incomingEmailReply)
      ? 'ready'
      : workspace.activeReplyLink?.status === 'pending' ||
          Boolean(workspace.activeEmailThread)
        ? 'waiting'
        : null;

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    shortLabel: string;
    meta: string;
    icon: typeof ListChecks;
    badge?: 'ready' | 'waiting' | null;
  }> = [
    {
      id: 'review',
      label: '1. Review',
      shortLabel: '1. Review',
      meta: String(workspace.items.length),
      icon: ListChecks,
    },
    {
      id: 'decision_map',
      label: '2. Checklist',
      shortLabel: '2. List',
      meta: `${summary.settledCount}/${summary.totalCount}`,
      icon: Checks,
    },
    {
      id: 'reply_send',
      label: '3. Reply & Send',
      shortLabel: '3. Reply',
      meta: String(summary.totalCount - summary.settledCount),
      icon: PaperPlaneTilt,
      badge: replyStatusBadge,
    },
    {
      id: 'brief',
      label: '4. Final Brief',
      shortLabel: '4. Brief',
      meta: workspace.version === 'v2' ? 'Draft 2' : 'Draft 1',
      icon: FileText,
    },
  ];

  const settledPct = Math.round(
    (summary.settledCount / Math.max(1, summary.totalCount)) * 100
  );

  const renderSidebarBody = (closeDrawer?: () => void) => (
    <>
      {closeDrawer && (
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#09090B] px-3.5 py-2.5 shrink-0">
          <span className="text-xs font-bold tracking-[-0.01em] text-[#0F172A] dark:text-[#F4F4F6]">
            Workspace menu
          </span>
          <button
            type="button"
            aria-label="Close workspace menu"
            onClick={closeDrawer}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-[#F8FAFC] dark:bg-[#131318] text-[#475569] dark:text-[#D4D4DC] shrink-0"
          >
            <X size={15} weight="bold" />
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto">
        <ProjectsPanel
          projects={projectsStore.projects}
          activeProjectId={projectsStore.activeProjectId}
          customTemplates={customTemplates}
          quotaWarning={storageQuotaWarning}
          onSelectProject={(projectId) => {
            handleSelectProject(projectId);
            closeDrawer?.();
          }}
          onCreateProject={() => {
            handleCreateProject();
            closeDrawer?.();
          }}
          onRenameProject={handleRenameProject}
          onDeleteProject={handleDeleteProject}
          onExportBackup={handleExportProjectsBackup}
          onImportBackupJson={handleImportProjectsBackup}
        />

        <div className="p-3.5 space-y-3.5">
        <div className="space-y-2.5">
          <div className="space-y-0.5 min-w-0">
            <h1 className="font-heading text-[18px] font-semibold tracking-[-0.02em] leading-[1.15] text-[#0F172A] dark:text-[#F4F4F6] truncate">
              {workspace.briefTitle}
            </h1>
            <p className="text-[11px] text-[#64748B] dark:text-[#9A9AA6] truncate">
              {activeCustomDecisionMap.label} project
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-1 min-w-0">
              <div
                role="group"
                aria-label="Project type"
                className="grid flex-1 grid-cols-3 gap-0.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] p-0.5 min-w-0"
              >
                {(['website', 'logo', 'app'] as ProjectType[]).map((type) => {
                  const active = workspace.projectType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        handleOverrideProjectType(type);
                        closeDrawer?.();
                      }}
                      className={`rounded-md py-1 text-[11px] font-medium capitalize transition-colors truncate ${
                        active
                          ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                          : 'text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="sidebar-custom-template-btn"
                onClick={() => {
                  closeDrawer?.();
                  setTemplateModalOpen(true);
                }}
                className="inline-flex items-center gap-0.5 rounded-lg border border-dashed border-[#93C5FD] dark:border-blue-500/40 bg-white dark:bg-[#131318] px-2 py-1.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#EFF6FF] dark:hover:bg-blue-500/15 whitespace-nowrap shrink-0"
              >
                <Plus size={10} weight="bold" />
                <span>Custom</span>
              </button>
            </div>

            {customTemplates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {customTemplates.map((tpl) => {
                  const active = workspace.projectType === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        handleOverrideProjectType(tpl.id);
                        closeDrawer?.();
                      }}
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors max-w-[140px] truncate ${
                        active
                          ? 'border-[#BFDBFE] dark:border-blue-500/40 bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                          : 'border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] text-[#64748B] dark:text-[#9A9AA6] hover:text-[#0F172A]'
                      }`}
                    >
                      {tpl.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-1.5 border-t border-[#E2E8F0] dark:border-[#23232C] pt-3.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-[#334155] dark:text-[#D4D4DC]">
              Readiness
            </span>
            <span
              data-testid="decision-settled-counter"
              className="font-mono font-medium text-[#0F172A] dark:text-[#F4F4F6] tabular-nums"
            >
              {summary.settledCount}/{summary.totalCount} settled
            </span>
          </div>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#22222B]"
            role="progressbar"
            aria-valuenow={settledPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-[#059669] dark:bg-emerald-400 transition-all duration-300"
              style={{ width: `${settledPct}%` }}
            />
          </div>
          <p className="text-[11px] text-[#64748B] dark:text-[#9A9AA6]">
            {summary.openQuoteBlockers > 0
              ? `${summary.openQuoteBlockers} open ${
                  summary.openQuoteBlockers === 1 ? 'item' : 'items'
                } blocking quote`
              : 'All quote essentials settled'}
          </p>
        </div>

        <nav
          role="tablist"
          aria-label="Workspace views"
          className="space-y-1 border-t border-[#E2E8F0] dark:border-[#23232C] pt-3.5"
        >
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  setMobilePane('brief');
                  closeDrawer?.();
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#1A1A22] text-[#1D4ED8] dark:text-[#60A5FA] shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-[#E2E8F0] dark:ring-[#2E2E3A]'
                    : 'text-[#475569] dark:text-[#9A9AA6] hover:bg-white/60 dark:hover:bg-[#1A1A22]/75 hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                }`}
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <Icon
                    size={15}
                    weight={active ? 'duotone' : 'regular'}
                    className="shrink-0"
                  />
                  <span className="truncate">{tab.label}</span>
                </span>
                {tab.badge === 'ready' ? (
                  <span
                    data-testid="sidebar-reply-status-badge"
                    className="rounded-md bg-[#ECFDF5] dark:bg-emerald-500/20 border border-[#A7F3D0] dark:border-emerald-500/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#047857] dark:text-emerald-300 whitespace-nowrap shrink-0"
                  >
                    Reply ready
                  </span>
                ) : tab.badge === 'waiting' ? (
                  <span
                    data-testid="sidebar-reply-status-badge"
                    className="rounded-md bg-[#FFFBEB] dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/35 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#B45309] dark:text-amber-300 whitespace-nowrap shrink-0"
                  >
                    Waiting
                  </span>
                ) : (
                  <span className="font-mono text-[11px] text-[#64748B] dark:text-[#9A9AA6] tabular-nums shrink-0">
                    {tab.meta}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div
          data-testid="sidebar-mini-breakdown"
          className="grid grid-cols-3 gap-1.5 border-t border-[#E2E8F0] dark:border-[#23232C] pt-3.5"
        >
          {(
            [
              {
                id: 'confirmed',
                label: 'Confirmed',
                count: counts.confirmed,
                color: 'text-[#047857] dark:text-emerald-400',
              },
              {
                id: 'unclear',
                label: 'Clarity',
                count: counts.unclear,
                color: 'text-[#B45309] dark:text-amber-400',
              },
              {
                id: 'missing',
                label: 'Missing',
                count: counts.missing,
                color: 'text-[#475569] dark:text-[#9A9AA6]',
              },
            ] as const
          ).map((stat) => (
            <button
              key={stat.id}
              type="button"
              onClick={() => {
                setActiveTab('review');
                setReviewFilter(stat.id);
                setMobilePane('brief');
                closeDrawer?.();
              }}
              className="rounded-lg border border-[#E2E8F0] dark:border-[#23232C] bg-white dark:bg-[#131318] px-1.5 py-2 text-center hover:border-[#2563EB] dark:hover:border-[#60A5FA] transition-colors"
            >
              <div className={`font-mono text-sm font-bold tabular-nums leading-tight ${stat.color}`}>
                {stat.count}
              </div>
              <div className="text-[10px] font-medium text-[#64748B] dark:text-[#9A9AA6] truncate mt-0.5">
                {stat.label}
              </div>
            </button>
          ))}
        </div>
        </div>
      </div>

      <div className="border-t border-[#E2E8F0] dark:border-[#23232C] p-3.5 space-y-2.5">
        <div className="space-y-1">
          <p className="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#9A9AA6]">
            Sample projects
          </p>
          <div className="space-y-0.5">
            {SAMPLE_PRESETS.map((preset) => {
              const isActive =
                workspace.rawMessage.trim() === preset.message.trim();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    closeDrawer?.();
                    handleSelectPreset(preset);
                  }}
                  disabled={loading}
                  className={`w-full rounded-md px-2 py-1 text-left text-xs transition-colors truncate disabled:opacity-50 ${
                    isActive
                      ? 'font-semibold text-[#1D4ED8] dark:text-[#60A5FA] bg-[#EFF6FF] dark:bg-blue-500/20'
                      : 'text-[#475569] dark:text-[#9A9AA6] hover:bg-white dark:hover:bg-[#1A1A22] hover:text-[#0F172A] dark:hover:text-[#F4F4F6]'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          data-testid="sidebar-reset-btn"
          onClick={() => {
            closeDrawer?.();
            handleResetWorkspace();
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] px-3 py-1.5 text-xs font-medium text-[#475569] dark:text-[#D4D4DC] hover:border-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white transition-colors"
        >
          <ArrowCounterClockwise size={13} weight="regular" />
          <span>Reset / New Project</span>
        </button>
      </div>
    </>
  );

  return (
    <>
      <div className="no-print min-h-screen bg-white dark:bg-[#09090B] text-[#0F172A] dark:text-[#F4F4F6] flex flex-col transition-colors">
        <Header
          version={workspace.version}
          hasSession={inWorkspace}
          theme={theme}
          onSetTheme={handleSetTheme}
          onReset={handleResetWorkspace}
          onTryExample={() => handleSelectPreset(SAMPLE_PRESETS[0])}
        />

        {!inWorkspace ? (
          <main className="flex flex-1 flex-col">
            <AgenticChatEntry
              key={projectsStore.activeProjectId}
              theme={theme}
              onSetTheme={handleSetTheme}
              draftMessage={workspace.rawMessage}
              sourceChannel={workspace.sourceChannel}
              selectedProjectType={entryProjectChoice}
              customTemplates={customTemplates}
              mediaSourceMeta={workspace.mediaSourceMeta ?? null}
              loading={loading}
              whatsAppCloudActive={whatsAppCloudActive}
              onOpenWhatsAppModal={() => setWhatsAppModalOpen(true)}
              onOpenTemplateBuilder={() => setTemplateModalOpen(true)}
              onChangeDraft={(text) =>
                setWorkspace((prev) => ({ ...prev, rawMessage: text }))
              }
              onChangeMediaSourceMeta={(meta: MediaSourceMeta | null) =>
                setWorkspace((prev) => ({ ...prev, mediaSourceMeta: meta }))
              }
              onChangeChannel={(sourceChannel) =>
                setWorkspace((prev) => ({ ...prev, sourceChannel }))
              }
              onChangeProjectType={setEntryProjectChoice}
              onSubmit={() =>
                void executeAnalysis(
                  workspace.rawMessage,
                  entryProjectChoice === 'auto'
                    ? undefined
                    : entryProjectChoice,
                  undefined,
                  workspace.sourceChannel
                )
              }
              onSelectSample={handleSelectPreset}
              savedProjects={projectsStore.projects
                .filter(
                  (p) =>
                    p.id !== projectsStore.activeProjectId &&
                    Boolean(p.briefData.lastAnalyzedAt)
                )
                .map((p) => ({
                  id: p.id,
                  title: p.title,
                  briefVersion: p.briefVersion,
                }))}
              onResumeProject={handleSelectProject}
              onToast={showToast}
            />
          </main>
        ) : (
          <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row min-w-0">
            <div className="lg:hidden border-b border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] px-3 py-2.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    data-testid="mobile-sidebar-toggle-btn"
                    aria-label="Open workspace menu"
                    onClick={() => setMobileSidebarOpen(true)}
                    className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] text-[#334155] dark:text-[#E4E4EA] shrink-0"
                  >
                    <List size={18} weight="bold" />
                  </button>
                  <div className="min-w-0">
                    <p className="font-heading text-base font-semibold tracking-[-0.02em] leading-[1.15] text-[#0F172A] dark:text-[#F4F4F6] truncate">
                      {workspace.briefTitle}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#9A9AA6] tabular-nums truncate">
                      {summary.settledCount}/{summary.totalCount} settled
                      {summary.openQuoteBlockers > 0
                        ? ` · ${summary.openQuoteBlockers} open`
                        : ' · Ready'}
                    </p>
                  </div>
                </div>
                <div
                  role="group"
                  aria-label="Mobile view switcher"
                  className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] p-0.5 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => setMobilePane('brief')}
                    className={`rounded-md px-3 min-h-[38px] text-xs font-medium transition-colors ${
                      mobilePane === 'brief'
                        ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                        : 'text-[#64748B] dark:text-[#9A9AA6]'
                    }`}
                  >
                    Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobilePane('thread')}
                    className={`rounded-md px-3 min-h-[38px] text-xs font-medium transition-colors ${
                      mobilePane === 'thread'
                        ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                        : 'text-[#64748B] dark:text-[#9A9AA6]'
                    }`}
                  >
                    Thread
                  </button>
                </div>
              </div>

              {mobilePane === 'brief' && (
                <div
                  role="tablist"
                  aria-label="Mobile workspace tabs"
                  className="grid grid-cols-4 gap-1 rounded-lg border border-[#E2E8F0] dark:border-[#2E2E3A] bg-white dark:bg-[#131318] p-0.5"
                >
                  {navItems.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(tab.id)}
                        className={`relative rounded-md px-1 min-h-[40px] text-[11px] font-medium truncate transition-colors ${
                          active
                            ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                            : 'text-[#64748B] dark:text-[#9A9AA6]'
                        }`}
                      >
                        {tab.shortLabel}
                        {tab.badge && (
                          <span
                            aria-hidden="true"
                            className={`ml-1 inline-block h-1.5 w-1.5 rounded-full align-middle ${
                              tab.badge === 'ready'
                                ? 'bg-[#059669]'
                                : 'bg-[#D97706]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {mobileSidebarOpen && (
              <div
                data-testid="mobile-sidebar-drawer"
                className="fixed inset-0 z-50 flex lg:hidden"
              >
                <button
                  type="button"
                  aria-label="Dismiss workspace menu"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
                />
                <aside
                  aria-label="Mobile workspace navigation"
                  className="relative z-10 flex w-[288px] max-w-[85vw] flex-col justify-between bg-[#F8FAFC] dark:bg-[#0E0E12] border-r border-[#E2E8F0] dark:border-[#23232C] shadow-2xl overflow-y-auto"
                >
                  {renderSidebarBody(() => setMobileSidebarOpen(false))}
                </aside>
              </div>
            )}

            <aside
              aria-label="Workspace navigation"
              className="hidden lg:flex w-[264px] shrink-0 flex-col justify-between border-r border-[#E2E8F0] dark:border-[#23232C] bg-[#F8FAFC] dark:bg-[#0E0E12] lg:sticky lg:top-14 lg:h-[calc(100vh-56px)] overflow-y-auto"
            >
              {renderSidebarBody()}
            </aside>

            <section
              aria-label="Brief workspace"
              className={`flex-1 min-w-0 bg-white dark:bg-[#09090B] ${
                mobilePane === 'brief' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="mx-auto max-w-[780px] px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
                <div role="tabpanel" className="min-w-0">
                  {activeTab === 'review' && (
                    <ReviewTab
                      items={workspace.items}
                      loading={loading}
                      stepIndex={stepIndex}
                      pipelineMode={workspace.pipelineMode}
                      pipelineNotice={workspace.pipelineNotice}
                      activeHighlightId={activeHighlightId}
                      filter={reviewFilter}
                      onChangeFilter={setReviewFilter}
                      onSelectHighlight={handleHighlightFromRight}
                      onUpdateItemSummary={handleUpdateItemSummary}
                      onNextTab={() => setActiveTab('decision_map')}
                    />
                  )}

                  {activeTab === 'decision_map' && (
                    <DecisionMapTab
                      projectType={workspace.projectType}
                      customDecisionMap={customMapProp}
                      items={workspace.items}
                      focusedDecisionKey={focusedDecisionKey}
                      onSelectHighlight={handleHighlightFromRight}
                      onManualConfirmDecision={handleManualConfirmDecision}
                      onNextTab={() => setActiveTab('reply_send')}
                    />
                  )}

                  {activeTab === 'reply_send' && (
                    <ReplyAndSendTab
                      projectType={workspace.projectType}
                      customDecisionMap={customMapProp}
                      sourceChannel={workspace.sourceChannel}
                      version={workspace.version}
                      briefTitle={workspace.briefTitle}
                      briefNotes={workspace.briefNotes}
                      items={workspace.items}
                      extractedContacts={workspace.extractedContacts}
                      activeClientPhone={activeClientPhone}
                      whatsAppCloudOptIn={whatsAppCloudOptIn}
                      channelStatus={channelStatus}
                      activeReplyLink={workspace.activeReplyLink ?? null}
                      creatingReplyLink={creatingReplyLink}
                      checkingReplyLink={checkingReplyLink}
                      applyingReplyLink={applyingReplyLink}
                      onEnsureReplyLink={handleEnsureReplyLink}
                      onCheckReplyLink={() => void handleCheckReplyLink()}
                      onApplyReplyLink={() => void handleApplyReplyLink()}
                      onOpenWhatsAppModal={() => setWhatsAppModalOpen(true)}
                      onChangeClientPhone={handleUpdateActivePhone}
                      onUpdateQuestion={handleUpdateQuestion}
                      onLogDelivery={handleLogDelivery}
                      onEmailSent={handleEmailSent}
                      onSyncSentQuestions={handleSyncSentQuestions}
                      onNextTab={() => setActiveTab('brief')}
                      onToast={showToast}
                    />
                  )}

                  {activeTab === 'brief' && (
                    <FinalBriefTab
                      briefTitle={workspace.briefTitle}
                      briefNotes={workspace.briefNotes}
                      projectType={workspace.projectType}
                      customDecisionMap={customMapProp}
                      version={workspace.version}
                      items={workspace.items}
                      v1Snapshot={workspace.v1Snapshot}
                      changeLog={workspace.changeLog ?? []}
                      onChangeTitle={(briefTitle) =>
                        setWorkspace((prev) => ({ ...prev, briefTitle }))
                      }
                      onChangeNotes={(briefNotes) =>
                        setWorkspace((prev) => ({ ...prev, briefNotes }))
                      }
                      onManualConfirmDecision={handleManualConfirmDecision}
                      onCopySuccess={(msg) => showToast(msg, 'success')}
                      onBackToReplySend={() => setActiveTab('reply_send')}
                      onReset={handleResetWorkspace}
                    />
                  )}
                </div>
              </div>
            </section>

            <div
              className={`w-full lg:w-[376px] xl:w-[404px] shrink-0 lg:border-l border-[#E2E8F0] dark:border-[#23232C] lg:sticky lg:top-14 lg:h-[calc(100vh-56px)] min-w-0 ${
                mobilePane === 'thread' ? 'block' : 'hidden lg:block'
              }`}
            >
              <ClientMessagePane
                rawMessage={workspace.rawMessage}
                replyV2Message={workspace.replyV2Message}
                sourceChannel={workspace.sourceChannel}
                projectType={workspace.projectType}
                mediaSourceMeta={workspace.mediaSourceMeta ?? null}
                items={workspace.items}
                deliveryLog={workspace.deliveryLog}
                activeHighlightId={activeHighlightId}
                loading={loading}
                lastAnalyzedAt={workspace.lastAnalyzedAt}
                version={workspace.version}
                incomingWhatsAppReply={incomingWhatsAppReply}
                canCheckWhatsAppReply={
                  whatsAppCloudActive && Boolean(activeClientPhone)
                }
                checkingWhatsAppReply={checkingWhatsAppReply}
                onCheckWhatsAppReply={() => void handleCheckWhatsAppReply()}
                onApplyIncomingReply={handleApplyIncomingWhatsAppReply}
                onDismissIncomingReply={() => setIncomingWhatsAppReply(null)}
                activeEmailThread={workspace.activeEmailThread ?? null}
                incomingEmailReply={incomingEmailReply}
                checkingEmailReply={checkingEmailReply}
                autoCheckEmail={autoCheckEmail}
                lastEmailCheckedAt={lastEmailCheckedAt}
                onCheckEmailReply={() => void handleCheckEmailReply()}
                onToggleAutoCheckEmail={() =>
                  setAutoCheckEmail((prev) => !prev)
                }
                onApplyIncomingEmailReply={handleApplyIncomingEmailReply}
                onDismissIncomingEmailReply={handleDismissIncomingEmailReply}
                onChangeRawMessage={(text) =>
                  setWorkspace((prev) => ({ ...prev, rawMessage: text }))
                }
                onAnalyze={() =>
                  void executeAnalysis(
                    workspace.rawMessage,
                    workspace.projectTypeOverridden
                      ? workspace.projectType
                      : undefined
                  )
                }
                onHighlightClick={handleHighlightFromLeft}
                onSubmitV2Reply={(text) =>
                  void handleSubmitV2Reply(text, 'Manual Paste')
                }
              />
            </div>
          </main>
        )}

        <WhatsAppConnectModal
          open={whatsAppModalOpen}
          cloudApiOptIn={whatsAppCloudOptIn}
          onChangeCloudApiOptIn={handleChangeWhatsAppCloudOptIn}
          onStatusLoaded={handleWhatsAppStatusLoaded}
          onClose={() => setWhatsAppModalOpen(false)}
        />

        <TemplateBuilderModal
          open={templateModalOpen}
          templates={customTemplates}
          activeProjectType={
            inWorkspace ? workspace.projectType : entryProjectChoice
          }
          onClose={() => setTemplateModalOpen(false)}
          onSaveTemplates={handleSaveCustomTemplates}
          onToast={showToast}
        />

        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>

      {inWorkspace && (
        <ScopePdfView
          title={workspace.briefTitle}
          projectType={workspace.projectType}
          customDecisionMap={customMapProp}
          version={workspace.version}
          items={workspace.items}
          notes={workspace.briefNotes}
          changeLog={workspace.changeLog ?? []}
        />
      )}
    </>
  );
}

export function BriefReadyWorkspace() {
  return (
    <WorkspaceErrorBoundary>
      <BriefReadyWorkspaceInner />
    </WorkspaceErrorBoundary>
  );
}
