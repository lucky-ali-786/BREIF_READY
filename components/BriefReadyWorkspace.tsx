'use client';

import {
  Checks,
  FileText,
  ListChecks,
  PaperPlaneTilt,
} from '@phosphor-icons/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_PRESETS, type SamplePreset } from '../data/samplePresets';
import {
  runInitialPipeline,
  runV2ReplyPipeline,
} from '../lib/pipeline/orchestrator';
import { buildSentQuestionsSnapshot } from '../lib/pipeline/optionReplyResolver';
import { computeDecisionMapSummary } from '../lib/pipeline/quoteLockVerifier';
import { DECISION_MAPS } from '../lib/pipeline/ruleScan';
import { sanitizePastedPlainText } from '../lib/sanitize';
import {
  clearWorkspaceStorage,
  loadWorkspaceFromStorage,
  saveWorkspaceToStorage,
} from '../lib/storage';
import type {
  ActiveEmailThread,
  DeliveryLogEntry,
  ExtractedLocalContacts,
  IncomingEmailReply,
  ProjectType,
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
import { ReplyAndSendTab } from './ReplyAndSendTab';
import { ReviewTab, type ReviewStatusFilter } from './ReviewTab';
import { Toast, type ToastMessage } from './Toast';
import { WhatsAppConnectModal } from './WhatsAppConnectModal';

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
  return {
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
    extractedContacts: EMPTY_CONTACTS,
    deliveryLog: [],
    activeEmailThread: null,
    sentQuestions: [],
    lastAnalyzedAt: null,
  };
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
  } catch {
  }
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

export function BriefReadyWorkspace() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [workspace, setWorkspace] = useState<WorkspaceState>(
    createEmptyWorkspace
  );
  const [activeClientPhone, setActiveClientPhone] = useState<string>('');
  const [incomingWhatsAppReply, setIncomingWhatsAppReply] =
    useState<IncomingWhatsAppReply | null>(null);
  const [entryProjectChoice, setEntryProjectChoice] = useState<
    'auto' | ProjectType
  >('auto');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('review');
  const [reviewFilter, setReviewFilter] = useState<ReviewStatusFilter>('all');
  const [mobilePane, setMobilePane] = useState<'thread' | 'brief'>('brief');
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
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const hydratedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const emailCheckAbortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastManualCheckSinceRef = useRef<number>(0);

  useEffect(() => {
    const savedTheme = readStoredTheme();
    const savedWorkspace = loadWorkspaceFromStorage();
    const savedPhone =
      readStoredActivePhone() ||
      savedWorkspace?.extractedContacts.normalizedWhatsAppPhones[0] ||
      '';
    const savedOptIn = readStoredWhatsAppCloudOptIn();

    lastManualCheckSinceRef.current = Date.now();
    hydratedRef.current = true;

    const root = document.documentElement;
    if (savedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    setTheme(savedTheme);
    if (savedWorkspace) {
      setWorkspace(savedWorkspace);
    }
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

  useEffect(() => {
    if (!hydratedRef.current) return;
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleUpdateActivePhone = useCallback((phone: string) => {
    setActiveClientPhone(phone);
    try {
      if (phone) {
        window.localStorage.setItem(PHONE_STORAGE_KEY, phone);
      } else {
        window.localStorage.removeItem(PHONE_STORAGE_KEY);
      }
    } catch {
    }
  }, []);

  const handleChangeWhatsAppCloudOptIn = useCallback((enabled: boolean) => {
    setWhatsAppCloudOptIn(enabled);
    try {
      window.localStorage.setItem(
        WHATSAPP_CLOUD_OPT_IN_KEY,
        enabled ? 'true' : 'false'
      );
    } catch {
    }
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

  useEffect(() => {
    if (!hydratedRef.current) return;
    if (workspace.lastAnalyzedAt) {
      saveWorkspaceToStorage(workspace);
    }
  }, [workspace]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      emailCheckAbortRef.current?.abort();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const inWorkspace = Boolean(workspace.lastAnalyzedAt);
  const whatsAppCloudActive =
    whatsAppCloudOptIn && channelStatus.whatsappConfigured;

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
      channelHint?: SourceChannel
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
      setReviewFilter('all');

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
          signal: controller.signal,
          onStep: ({ stepIndex: idx }) => setStepIndex(idx),
        });

        if (controller.signal.aborted) return;

        if (result.contacts.normalizedWhatsAppPhones[0]) {
          handleUpdateActivePhone(result.contacts.normalizedWhatsAppPhones[0]);
        }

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
          briefTitle:
            titleHint ||
            `${DECISION_MAPS[result.projectType].label} Project Brief`,
          piiCounts: result.piiCounts,
          extractedContacts: result.contacts,
          deliveryLog: [],
          activeEmailThread: null,
          sentQuestions: buildSentQuestionsSnapshot(
            result.projectType,
            result.items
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
    [showToast, handleUpdateActivePhone]
  );

  const handleSelectPreset = useCallback(
    (preset: SamplePreset) => {
      setEntryProjectChoice('auto');
      void executeAnalysis(
        preset.message,
        undefined,
        preset.shortLabel,
        preset.channel
      );
    },
    [executeAnalysis]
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
    async (replyText: string) => {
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

        const result = await runV2ReplyPipeline({
          replyMessage: replyText,
          projectType: workspace.projectType,
          v1Items: baselineV1Items,
          sentQuestions: workspace.sentQuestions,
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
      showToast,
    ]
  );

  const handleApplyIncomingWhatsAppReply = useCallback(() => {
    if (!incomingWhatsAppReply) return;
    const textToApply = incomingWhatsAppReply.body;
    setIncomingWhatsAppReply(null);
    void handleSubmitV2Reply(textToApply);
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

      void handleSubmitV2Reply(sanitized);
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
        const spec = DECISION_MAPS[prev.projectType].decisions.find(
          (d) => d.key === decisionKey
        );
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
    [showToast]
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
    abortRef.current?.abort();
    emailCheckAbortRef.current?.abort();
    clearWorkspaceStorage();
    setLoading(false);
    setActiveHighlightId(null);
    setFocusedDecisionKey(null);
    setIncomingWhatsAppReply(null);
    setIncomingEmailReply(null);
    setAutoCheckEmail(false);
    setLastEmailCheckedAt(null);
    setEntryProjectChoice('auto');
    setActiveTab('review');
    setReviewFilter('all');
    setMobilePane('brief');
    setWorkspace(createEmptyWorkspace());
    showToast('Ready for a new client brief', 'info');
  }, [showToast]);

  const summary = useMemo(
    () => computeDecisionMapSummary(workspace.projectType, workspace.items),
    [workspace.projectType, workspace.items]
  );

  const counts = useMemo(() => {
    const confirmed = workspace.items.filter(
      (i) => i.status === 'confirmed' || i.status === 'confirmed_by_you'
    ).length;
    const unclear = workspace.items.filter((i) => i.status === 'unclear').length;
    const missing = workspace.items.filter((i) => i.status === 'missing').length;
    return { confirmed, unclear, missing, openQuestions: unclear + missing };
  }, [workspace.items]);

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    meta: string;
    icon: typeof ListChecks;
  }> = [
    {
      id: 'review',
      label: 'Review',
      meta: String(workspace.items.length),
      icon: ListChecks,
    },
    {
      id: 'decision_map',
      label: 'Checklist',
      meta: `${summary.settledCount}/${summary.totalCount}`,
      icon: Checks,
    },
    {
      id: 'reply_send',
      label: 'Reply & Send',
      meta: String(summary.totalCount - summary.settledCount),
      icon: PaperPlaneTilt,
    },
    {
      id: 'brief',
      label: 'Final Brief',
      meta: workspace.version === 'v2' ? 'Draft 2' : 'Draft 1',
      icon: FileText,
    },
  ];

  const settledPct = Math.round(
    (summary.settledCount / Math.max(1, summary.totalCount)) * 100
  );

  return (
    <div className="min-h-screen bg-white dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] flex flex-col transition-colors">
      <Header
        version={workspace.version}
        hasSession={inWorkspace}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onReset={handleResetWorkspace}
        onTryExample={() => handleSelectPreset(SAMPLE_PRESETS[0])}
      />

      {!inWorkspace ? (
        <main className="flex flex-1 flex-col">
          <AgenticChatEntry
            draftMessage={workspace.rawMessage}
            sourceChannel={workspace.sourceChannel}
            selectedProjectType={entryProjectChoice}
            loading={loading}
            whatsAppCloudActive={whatsAppCloudActive}
            onOpenWhatsAppModal={() => setWhatsAppModalOpen(true)}
            onChangeDraft={(text) =>
              setWorkspace((prev) => ({ ...prev, rawMessage: text }))
            }
            onChangeChannel={(sourceChannel) =>
              setWorkspace((prev) => ({ ...prev, sourceChannel }))
            }
            onChangeProjectType={setEntryProjectChoice}
            onSubmit={() =>
              void executeAnalysis(
                workspace.rawMessage,
                entryProjectChoice === 'auto' ? undefined : entryProjectChoice,
                undefined,
                workspace.sourceChannel
              )
            }
            onSelectSample={handleSelectPreset}
            onToast={showToast}
          />
        </main>
      ) : (
        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row min-w-0">
          <div className="lg:hidden border-b border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0F172A] px-4 py-3 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                  {workspace.briefTitle}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {summary.settledCount} of {summary.totalCount} settled
                  {summary.openQuoteBlockers > 0
                    ? ` · ${summary.openQuoteBlockers} before quoting`
                    : ' · Ready to quote'}
                </p>
              </div>
              <div
                role="group"
                aria-label="Mobile view switcher"
                className="inline-flex rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setMobilePane('brief')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    mobilePane === 'brief'
                      ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  Brief
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePane('thread')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    mobilePane === 'thread'
                      ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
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
                className="grid grid-cols-4 gap-1 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] p-0.5"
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
                      className={`rounded-md px-2 py-1.5 text-[11px] font-medium truncate transition-colors ${
                        active
                          ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                          : 'text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <aside
            aria-label="Workspace navigation"
            className="hidden lg:flex w-[256px] shrink-0 flex-col justify-between border-r border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0F172A] lg:sticky lg:top-14 lg:h-[calc(100vh-56px)] overflow-y-auto"
          >
            <div className="p-5 space-y-6">
              <div className="space-y-3">
                <div className="space-y-0.5">
                  <h1 className="text-[15px] font-bold tracking-[-0.015em] text-[#0F172A] dark:text-[#F1F5F9] truncate">
                    {workspace.briefTitle}
                  </h1>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {DECISION_MAPS[workspace.projectType].label} project
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Project type"
                  className="grid grid-cols-3 gap-0.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#111C31] p-0.5"
                >
                  {(['website', 'logo', 'app'] as ProjectType[]).map((type) => {
                    const active = workspace.projectType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => handleOverrideProjectType(type)}
                        className={`rounded-md py-1 text-[11px] font-medium capitalize transition-colors ${
                          active
                            ? 'bg-[#EFF6FF] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#60A5FA]'
                            : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-[#334155] dark:text-[#CBD5E1]">
                    Readiness
                  </span>
                  <span
                    data-testid="decision-settled-counter"
                    className="font-mono font-medium text-[#0F172A] dark:text-[#F1F5F9] tabular-nums"
                  >
                    {summary.settledCount}/{summary.totalCount} settled
                  </span>
                </div>
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1E293B]"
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
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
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
                className="space-y-1 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-5"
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
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors ${
                        active
                          ? 'bg-white dark:bg-[#162033] text-[#1D4ED8] dark:text-[#60A5FA] shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-[#E2E8F0] dark:ring-[#334155]'
                          : 'text-[#475569] dark:text-[#94A3B8] hover:bg-white/60 dark:hover:bg-[#162033]/60 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Icon
                          size={15}
                          weight={active ? 'duotone' : 'regular'}
                          className="shrink-0"
                        />
                        <span className="truncate">{tab.label}</span>
                      </span>
                      <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums shrink-0">
                        {tab.meta}
                      </span>
                    </button>
                  );
                })}
              </nav>

              <div className="space-y-1 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-5">
                <p className="px-3 pb-1 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Breakdown
                </p>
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
                      label: 'Needs clarity',
                      count: counts.unclear,
                      color: 'text-[#B45309] dark:text-amber-400',
                    },
                    {
                      id: 'missing',
                      label: 'Missing',
                      count: counts.missing,
                      color: 'text-[#475569] dark:text-[#94A3B8]',
                    },
                  ] as const
                ).map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => {
                      setActiveTab('review');
                      setReviewFilter(row.id);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-1.5 text-xs text-[#475569] dark:text-[#CBD5E1] hover:bg-white/70 dark:hover:bg-[#162033] hover:text-[#0F172A] dark:hover:text-white transition-colors"
                  >
                    <span>{row.label}</span>
                    <span
                      className={`font-mono font-medium tabular-nums ${row.color}`}
                    >
                      {row.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[#E2E8F0] dark:border-[#1E293B] p-4 space-y-1.5">
              <p className="px-2 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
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
                      onClick={() => handleSelectPreset(preset)}
                      disabled={loading}
                      className={`w-full rounded-md px-2 py-1.5 text-left text-xs transition-colors truncate disabled:opacity-50 ${
                        isActive
                          ? 'font-semibold text-[#1D4ED8] dark:text-[#60A5FA] bg-[#EFF6FF] dark:bg-blue-500/20'
                          : 'text-[#475569] dark:text-[#94A3B8] hover:bg-white dark:hover:bg-[#162033] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      {preset.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          <section
            aria-label="Brief workspace"
            className={`flex-1 min-w-0 bg-white dark:bg-[#0B1120] ${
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
                    activeHighlightId={activeHighlightId}
                    filter={reviewFilter}
                    onChangeFilter={setReviewFilter}
                    onSelectHighlight={handleHighlightFromRight}
                    onUpdateItemSummary={handleUpdateItemSummary}
                  />
                )}

                {activeTab === 'decision_map' && (
                  <DecisionMapTab
                    projectType={workspace.projectType}
                    items={workspace.items}
                    focusedDecisionKey={focusedDecisionKey}
                    onSelectHighlight={handleHighlightFromRight}
                    onManualConfirmDecision={handleManualConfirmDecision}
                  />
                )}

                {activeTab === 'reply_send' && (
                  <ReplyAndSendTab
                    projectType={workspace.projectType}
                    sourceChannel={workspace.sourceChannel}
                    version={workspace.version}
                    briefTitle={workspace.briefTitle}
                    briefNotes={workspace.briefNotes}
                    items={workspace.items}
                    extractedContacts={workspace.extractedContacts}
                    activeClientPhone={activeClientPhone}
                    whatsAppCloudOptIn={whatsAppCloudOptIn}
                    channelStatus={channelStatus}
                    onOpenWhatsAppModal={() => setWhatsAppModalOpen(true)}
                    onChangeClientPhone={handleUpdateActivePhone}
                    onUpdateQuestion={handleUpdateQuestion}
                    onLogDelivery={handleLogDelivery}
                    onEmailSent={handleEmailSent}
                    onSyncSentQuestions={handleSyncSentQuestions}
                    onToast={showToast}
                  />
                )}

                {activeTab === 'brief' && (
                  <FinalBriefTab
                    briefTitle={workspace.briefTitle}
                    briefNotes={workspace.briefNotes}
                    projectType={workspace.projectType}
                    version={workspace.version}
                    items={workspace.items}
                    v1Snapshot={workspace.v1Snapshot}
                    onChangeTitle={(briefTitle) =>
                      setWorkspace((prev) => ({ ...prev, briefTitle }))
                    }
                    onChangeNotes={(briefNotes) =>
                      setWorkspace((prev) => ({ ...prev, briefNotes }))
                    }
                    onManualConfirmDecision={handleManualConfirmDecision}
                    onCopySuccess={(msg) => showToast(msg, 'success')}
                  />
                )}
              </div>
            </div>
          </section>

          <div
            className={`w-full lg:w-[376px] xl:w-[404px] shrink-0 lg:border-l border-[#E2E8F0] dark:border-[#1E293B] lg:sticky lg:top-14 lg:h-[calc(100vh-56px)] min-w-0 ${
              mobilePane === 'thread' ? 'block' : 'hidden lg:block'
            }`}
          >
            <ClientMessagePane
              rawMessage={workspace.rawMessage}
              replyV2Message={workspace.replyV2Message}
              sourceChannel={workspace.sourceChannel}
              projectType={workspace.projectType}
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
              onSubmitV2Reply={handleSubmitV2Reply}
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

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
