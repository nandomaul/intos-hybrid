import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronRight,
  Database,
  Languages,
  KeyRound,
  LogOut,
  Menu,
  Plus,
  Moon,
  Settings,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { ChatSurface } from './components/ChatSurface';
import { Composer } from './components/Composer';
import { ExploreOverlay } from './components/ExploreOverlay';
import { JudgeTour, type JudgeTourSelection } from './components/JudgeTour';
import { AppearanceSettings, PersonalMemorySettings, ProfileSettings, safeProfileAvatar, useAppearanceTheme } from './components/PersonalSettings';
import type { ExperimentEntry } from './components/ExperimentDraftEditor';
import { FluidDialog, type FluidDialogState } from './components/FluidDialog';
import { FullView } from './components/FullView';
import { IconRail } from './components/IconRail';
import { LibraryPanel } from './components/LibraryPanel';
import { OfflineIndicator, OfflineMemorySettings } from './components/OfflineMemory';
import { OpportunityPlan, opportunityPlanSources } from './components/OpportunityPlan';
import { groupLabel, t, toolLabel } from './i18n';
import { appleSpring, popSpring } from './motion';
import { buildAppPath, parseAppPath, type QuestRouteTab } from './routing';
import { useIntelligenceStore } from './hooks/useIntelligenceStore';
import { saveSelectedQuestDraft } from './quest/service';
import { answerDecision, type DecisionReply, type ResponseDepth } from './decision/chatRuntime';
import { explicitTask } from './decision/conversation';
import { makeExperimentEntry } from './decision/experimentSeed';
import { JUDGE_SAMPLE_IDS, judgeSampleTasks } from './decision/judgeSamples';
import { hasMessageTrend } from './decision/MessageTrendChart';
import { useDecisionTasks } from './decision/taskStore';
import { isDemoSession, workspaceStorage } from './decision/workspaceStorage';
import { useOfflineReadiness } from './decision/offlineReadiness';
import type { AppLanguage, AttachmentItem, ChatMessage, Conversation, ToolId } from './types';
import './styles.css';
import './fluidMotion.css';
import './v26.css';
import './workspaceNavigation.css';

type PanelType = 'library' | 'search' | 'pinned' | null;
const historyPanelKey = 'intos:history-panel';
const entryKey = 'intos:workspace-entry';
const demoQuery = isDemoSession ? window.location.search : '';

function initialHistoryPanel(): PanelType {
  if (!window.matchMedia('(min-width: 1160px)').matches) return null;
  try { return workspaceStorage().getItem(historyPanelKey) === 'closed' ? null : 'library'; }
  catch { return 'library'; }
}
type SettingsSection = 'account' | 'appearance' | 'language' | 'memory' | 'integrations' | 'labs';

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface WorkspaceRouteContext {
  experimentEntry?: ExperimentEntry;
  preferredPlanId?: string;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const customEndpoint = import.meta.env.VITE_AI_API_URL?.trim();

async function askCustomEndpoint(endpoint: string, message: string, signal: AbortSignal, language: AppLanguage, responseDepth: ResponseDepth) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, mode: 'general', attachments: [], language, testingMode: false, responseDepth }),
    signal, credentials: 'omit', referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error('Custom endpoint failed.');
  const result = await response.json();
  const text = typeof result?.text === 'string' ? result.text.trim() : typeof result?.message === 'string' ? result.message.trim() : '';
  if (!text) throw new Error('Empty response.');
  return text;
}

function App() {
  const {
    state,
    activeConversation,
    activeProject,
    selectConversation,
    navigateTo,
    createConversation,
    addMessage,
    setMode,
    setTool,
    togglePinned,
    renameConversation,
    renameProject,
    archiveConversation,
    deleteConversation,
    createProjectFromActive,
    updatePreferences,
    resetPrototype,
  } = useIntelligenceStore();

  const language = state.preferences.language;
  const idLanguage = language === 'id';
  const judgeChats = useMemo(() => isDemoSession
    ? JUDGE_SAMPLE_IDS.flatMap(id => state.conversations.filter(chat => chat.id === id && !chat.archived))
    : [], [state.conversations]);
  useAppearanceTheme(state.preferences.appearanceTheme);
  const offlineReady = useOfflineReadiness();
  const avatar = safeProfileAvatar(state.preferences.avatarDataUrl);
  const avatarSource = avatar || `${import.meta.env.BASE_URL}assets/profile/avatar.png`;
  const hasUserHistory = state.conversations.some(chat => chat.messages.some(message => message.role === 'user'));
  const [signedIn, setSignedIn] = useState(() => {
    try {
      const status = workspaceStorage().getItem(entryKey);
      if (status === 'signed-in') return true;
      if (status === 'signed-out') return false;
    } catch { /* The entry flow can run without browser storage. */ }
    return !isDemoSession && hasUserHistory;
  });
  const [starterDraft, setStarterDraft] = useState<{ conversationId: string; text: string }>();
  const [exploreOpen, setExploreOpen] = useState(false);
  const [panel, setPanel] = useState<PanelType>(initialHistoryPanel);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('account');
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [attachmentDrafts, setAttachmentDrafts] = useState<Record<string, AttachmentItem[]>>({});
  const attachments = activeConversation ? attachmentDrafts[activeConversation.id] ?? [] : [];
  const setAttachments = (items: AttachmentItem[]) => {
    if (activeConversation) setAttachmentDrafts(current => ({ ...current, [activeConversation.id]: items }));
  };
  const tasks = useDecisionTasks();
  const requests = useRef(new Map<string, AbortController>());
  const [startedAt, setStartedAt] = useState<Record<string, number>>({});
  const [clock, setClock] = useState(Date.now);
  const since = activeConversation ? startedAt[activeConversation.id] : undefined;
  const thinking = since !== undefined;
  const thinkingSeconds = since ? Math.max(0, Math.floor((clock - since) / 1000)) : 0;
  const thinkingLabel = t(language, thinkingSeconds >= 2 ? 'buildingResponse' : thinkingSeconds >= 1 ? 'readingContext' : 'thinking');
  const [toast, setToastState] = useState<ToastState | null>(null);
  const [fullViewTool, setFullViewTool] = useState<ToolId | null>(null);
  const [fullViewSubView, setFullViewSubView] = useState<QuestRouteTab | null>(null);
  const [experimentEntry, setExperimentEntry] = useState<ExperimentEntry>();
  const [routingReady, setRoutingReady] = useState(false);
  const [scrollToBottomSignal, setScrollToBottomSignal] = useState(0);
  const [dialog, setDialog] = useState<FluidDialogState | null>(null);
  const [preferredPlanId, setPreferredPlanId] = useState<string>();
  const [focusMessageId, setFocusMessageId] = useState<string>();
  const stateRef = useRef(state);
  const workspaceEntries = useRef(new Map<number, WorkspaceRouteContext>());
  const nextWorkspaceEntry = useRef(0);

  const setToast = (message: string, actionLabel?: string, onAction?: () => void) => setToastState({ message, actionLabel, onAction });

  const initials = useMemo(
    () => state.preferences.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    [state.preferences.name],
  );

  useEffect(() => {
    if (!window.matchMedia('(min-width: 1160px)').matches) return;
    try { workspaceStorage().setItem(historyPanelKey, panel ? 'open' : 'closed'); }
    catch { /* History remains available for the current tab. */ }
  }, [panel]);

  useEffect(() => { document.documentElement.lang = language; }, [language]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let frame = 0;
    const applyLocation = () => {
      const snapshot = stateRef.current;
      const route = parseAppPath(window.location.pathname, snapshot);
      const linked = snapshot.conversations.find((conversation) => conversation.id === route.conversationId);
      if (route.fullView && linked) selectConversation(linked.id);
      else navigateTo(route.mode, route.toolId, route.conversationId);
      const context = route.fullView ? workspaceEntries.current.get(window.history.state?.workspaceEntry) : undefined;
      setFullViewTool(route.fullView ? route.toolId : null);
      setFullViewSubView(route.subView);
      setExperimentEntry(context?.experimentEntry);
      setPreferredPlanId(context?.preferredPlanId);
      setFocusMessageId(undefined);
      setProfileOpen(false);
      setExploreOpen(false);

      const targetConversation = snapshot.conversations.find((conversation) => conversation.id === route.conversationId)
        ?? snapshot.conversations.find((conversation) => conversation.mode === route.mode && !conversation.archived);
      if (targetConversation) {
        const canonicalPath = buildAppPath(snapshot, targetConversation, route.fullView ? route.toolId : null, route.subView);
        if (window.location.pathname !== canonicalPath) window.history.replaceState({ intos: true }, '', canonicalPath + demoQuery);
      }
    };

    applyLocation();
    frame = window.requestAnimationFrame(() => setRoutingReady(true));
    window.addEventListener('popstate', applyLocation);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('popstate', applyLocation);
    };
  }, [navigateTo, selectConversation]);

  useEffect(() => {
    if (!routingReady || !activeConversation) return;
    const nextPath = buildAppPath(state, activeConversation, fullViewTool, fullViewSubView);
    if (window.location.pathname === nextPath) return;
    const entry = fullViewTool && (experimentEntry || preferredPlanId) ? ++nextWorkspaceEntry.current : undefined;
    if (entry !== undefined) workspaceEntries.current.set(entry, { experimentEntry, preferredPlanId });
    window.history.pushState({ intos: true, workspaceEntry: entry }, '', nextPath + demoQuery);
  }, [activeConversation, experimentEntry, fullViewSubView, fullViewTool, preferredPlanId, routingReady, state]);

  useEffect(() => {
    if (!thinking) return;
    const interval = window.setInterval(() => setClock(Date.now()), 500);
    return () => window.clearInterval(interval);
  }, [thinking]);

  useEffect(() => {
    const pending = requests.current;
    return () => { for (const controller of pending.values()) controller.abort(); pending.clear(); };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToastState(null), toast.actionLabel ? 5200 : 2800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  if (!activeConversation) return null;

  const closePanelOnMobile = () => { if (window.matchMedia('(max-width: 1024px)').matches) setPanel(null); };
  const requestScrollToBottom = () => setScrollToBottomSignal((current) => current + 1);
  const showFullView = (toolId: ToolId, tab: QuestRouteTab = toolId === 'quest-lab' ? 'experiment' : 'board', entry?: ExperimentEntry) => {
    setFullViewTool(toolId);
    setFullViewSubView(toolId === 'quest-lab' ? tab : null);
    setExperimentEntry(entry);
    setFocusMessageId(undefined);
  };
  const closeFullView = () => {
    setPreferredPlanId(undefined);
    setFullViewTool(null);
    setFullViewSubView(null);
    setExperimentEntry(undefined);
    setFocusMessageId(undefined);
  };

  const newChat = (projectId?: string) => {
    setExploreOpen(false);
    createConversation(projectId);
    closePanelOnMobile();
    setProfileOpen(false);
    closeFullView();
  };

  const openConversation = (id: string) => {
    selectConversation(id);
    setExploreOpen(false);
    closePanelOnMobile();
    closeFullView();
  };

  const finishRequest = (conversationId: string, request: AbortController) => {
    if (requests.current.get(conversationId) !== request) return;
    requests.current.delete(conversationId);
    setStartedAt(current => {
      const next = { ...current };
      delete next[conversationId];
      return next;
    });
  };

  const sendMessage = async (raw: string, retry?: ChatMessage) => {
    const content = raw.trim();
    const conversationId = activeConversation.id;
    if (!content || requests.current.has(conversationId)) return;
    const request = new AbortController();
    requests.current.set(conversationId, request);
    const startedPerformance = performance.now();
    const start = Date.now();
    setClock(start);
    setStartedAt(current => ({ ...current, [conversationId]: start }));
    const isStarter = !!(starterDraft?.conversationId === conversationId
      && starterDraft.text.trim() === content);
    const userMessage: ChatMessage = retry ?? {
      id: uid('message'), role: 'user', content, createdAt: new Date(start).toISOString(),
      attachments: fullViewTool ? undefined : attachments,
      sample: isStarter || undefined,
    };
    if (!retry) {
      if (starterDraft?.conversationId === conversationId) setStarterDraft(undefined);
      addMessage(conversationId, userMessage);
      if (!fullViewTool) setAttachments([]);
    }
    const image = userMessage.attachments?.find(a => a.type === 'image' && a.previewUrl);
    const contextMessages = retry
      ? activeConversation.messages.slice(0, activeConversation.messages.findIndex(m => m.id === retry.id))
      : activeConversation.messages;
    const history = contextMessages.map(m => ({ role: m.role, text: m.content }));
    if (fullViewTool || activeProject) {
      const context = [
        fullViewTool ? 'Open workspace: ' + toolLabel(fullViewTool, language) : '',
        activeProject && state.preferences.memoryEnabled
          ? 'Saved project: ' + activeProject.name + '. Current focus: ' + activeProject.memory.currentFocus : '',
      ].filter(Boolean).join(' ');
      if (context) history.push({ role: 'assistant', text: context });
    }
    const localized = (id: string, en: string) => language === 'id' ? id : en;
    let reply: DecisionReply;
    try {
      const task = explicitTask(content);
      if (task && !retry) {
        const saved = tasks.addTask(task.title, task.date);
        reply = { panel:'tasks', source:'local', suggestions:[], text: saved
          ? localized(`Tugas “${task.title}” sudah ditambahkan${task.date ? ' untuk ' + task.date : ''}.`, `Added “${task.title}” to your tasks${task.date ? ' for ' + task.date : ''}.`)
          : localized('Judul atau tanggal tugas belum valid. Periksa daftar tugas di bawah.', 'Check the task title and date, or add it from the list below.') };
      } else if (hasMessageTrend(content)) {
        reply = { panel:'none', source:'local', suggestions:[], text: localized('Grafik ini memakai nilai dan label dari pesanmu.', 'This chart uses the values and labels in your message.') };
      } else {
        const useCustom = !isDemoSession && !!retry && !state.preferences.testingMode && Boolean(customEndpoint);
        reply = await answerDecision({
          text: content, history, language, sample: !!userMessage.sample, tasks: tasks.tasks, hasImage: !!image,
          personalContext: state.preferences.memoryEnabled ? state.preferences.personalContext : undefined,
          allowCloud: !isDemoSession && !!retry && !useCustom, signal: request.signal, depth: state.preferences.responseDepth,
        });
        if (useCustom && reply.source === 'local') {
          try {
            const timeout = AbortSignal.timeout(45000);
            const text = await askCustomEndpoint(customEndpoint, content, AbortSignal.any([request.signal, timeout]), language, state.preferences.responseDepth);
            reply = { ...reply, text, source: 'cloud', notice: undefined };
          } catch {
            request.signal.throwIfAborted();
            reply.notice = localized('Endpoint khusus tidak memberi jawaban. Panduan lokal tetap tersedia.', 'The custom endpoint did not reply. The local guide remains available.');
          }
        }
      }
      const durationMs = Math.max(0, Math.round(performance.now() - startedPerformance));
      // Keep the transition readable for instant local commands.
      const remaining = 280 - (Date.now() - start);
      if (remaining > 0) await new Promise(resolve => window.setTimeout(resolve, remaining));
      if (request.signal.aborted) return;
      addMessage(conversationId, {id:uid('message'), role:'assistant', content:reply.text, decision: reply, replyTo:userMessage.id,
        referenceAttachmentId:image?.id, createdAt:new Date().toISOString(), durationMs});
    } catch {
      if (!request.signal.aborted) addMessage(conversationId, {id: uid('message'), role:'assistant', replyTo:userMessage.id,
        content: localized('Belum bisa menyelesaikan permintaan ini. Coba kirim ulang.', 'This request could not be completed. Please try again.'),
        durationMs: Math.max(0, Math.round(performance.now() - startedPerformance)), createdAt:new Date().toISOString()});
    } finally {
      finishRequest(conversationId, request);
    }
  };

  const stopResponse = () => {
    const request = requests.current.get(activeConversation.id);
    if (!request) return;
    request.abort();
    finishRequest(activeConversation.id, request);
    setToast(language === 'id' ? 'Respons dihentikan.' : 'Response stopped.');
  };

  const openExperiment = (entry: ExperimentEntry) => {
    showFullView('quest-lab', 'experiment', entry);
    closePanelOnMobile();
  };

  const saveQuestDraft = async () => {
    try {
      const draftId = await saveSelectedQuestDraft();
      if (!draftId) {
        setToast(language === 'id' ? 'Pilih Quest yang punya rencana eksperimen.' : 'Choose a Quest with an experiment plan first.');
        return;
      }
      openExperiment({ draftId });
      setToast(language === 'id' ? 'Draft Quest disimpan secara lokal.' : 'Quest draft saved locally.');
    } catch {
      setToast(language === 'id' ? 'Draft Quest gagal disimpan.' : 'Could not save the Quest draft.');
    }
  };

  const handleAction = (actionId: string) => {
    if (actionId === 'open-tasks' || actionId === 'open-calendar') {
      showFullView(actionId === 'open-tasks' ? 'tasks' : 'calendar');
      closePanelOnMobile();
      return;
    }
    if (actionId === 'open-judge-demo') { launchLabs(); return; }
    if (actionId.startsWith('decision-map:')) {
      const id = actionId.slice('decision-map:'.length);
      if (!opportunityPlanSources(activeConversation).some(source => source.id === id)) return;
      setPreferredPlanId(id);
      showFullView('opportunity-board');
      closePanelOnMobile();
      return;
    }
    if (actionId.startsWith('decision-cloud:') || actionId.startsWith('decision-experiment:')) {
      const assistant = activeConversation.messages.find(m => m.id === actionId.slice(actionId.indexOf(':') + 1) && m.role === 'assistant');
      const user = activeConversation.messages.find(m => m.id === assistant?.replyTo && m.role === 'user');
      if (!assistant?.decision || !user) return;
      if (actionId.startsWith('decision-cloud:')) {
        if (!isDemoSession && !thinking && assistant.decision.source === 'local' && assistant.decision.notice) void sendMessage(user.content, user);
      } else {
        const question = user.content.match(/[^.!?]*\?+/g)?.at(-1)?.trim() || user.content;
        const evidence = assistant.decision.evidence;
        const index = activeConversation.messages.indexOf(user);
        const recentUser = activeConversation.messages.slice(0,index).filter(m => m.role === 'user');
        // Only an exact quote previously entered by this user can be carried as supporting evidence.
        const supporting = evidence && !user.content.includes(evidence) && recentUser.some(m=>m.content.includes(evidence)) ? evidence + '\n' : '';
        openExperiment(makeExperimentEntry(question, supporting + user.content, !!user.sample));
      }
      return;
    }
    if (actionId.startsWith('prompt:')) { void sendMessage(actionId.replace('prompt:', '')); return; }
    if (actionId === 'open-quest-lab') {
      showFullView('quest-lab', 'board');
      return;
    }
    if (actionId === 'save-quest-draft') { void saveQuestDraft(); return; }
    if (actionId === 'plan-experiment') { openExperiment('blank'); return; }
    if (actionId === 'try-experiment-sample') { openExperiment('sample'); return; }
    if (actionId === 'save-project') { setProjectName(activeConversation.title); setProjectDialogOpen(true); return; }
    if (actionId === 'open-workspace') {
      showFullView('projects');
      closePanelOnMobile();
      return;
    }
    if (actionId === 'review-ui') { setMode('workspace'); setToast(language === 'id' ? 'Memori Workspace dipulihkan.' : 'Workspace memory restored.'); return; }
    if (actionId === 'analyze-target') { setMode('opportunity'); setToast(language === 'id' ? 'Memori Opportunity dipulihkan.' : 'Opportunity memory restored.'); return; }
    if (actionId === 'open-memory' || actionId === 'save-memory') { setProjectDialogOpen(true); return; }
    if (actionId === 'build-approach') { void sendMessage(language === 'id' ? 'Lanjutkan analisis ini dan berikan langkah berikutnya yang paling jelas.' : 'Continue this analysis and give me the clearest next action.'); return; }
  };

  const confirmProject = () => {
    if (activeProject) { setProjectDialogOpen(false); return; }
    if (!projectName.trim()) return;
    const savedName = projectName.trim();
    createProjectFromActive(savedName);
    setProjectDialogOpen(false);
    setToast(language === 'id' ? `Disimpan sebagai proyek “${savedName}”.` : `Saved as project “${savedName}”.`);
  };

  const openSettings = (section: SettingsSection = 'account') => {
    setSettingsSection(section);
    setSettingsOpen(true);
    setProfileOpen(false);
  };

  const offlineControl = <OfflineIndicator language={language} onOpenMemory={() => openSettings('memory')} />;

  const requestRenameConversation = useCallback((conversationId: string) => {
    const conversation = state.conversations.find((item) => item.id === conversationId);
    if (!conversation) return;
    setDialog({
      type: 'prompt',
      title: t(language, 'renameConversation'),
      body: language === 'id' ? 'Nama baru akan tersimpan lokal dan langsung muncul di riwayat.' : 'The new name is stored locally and appears immediately in history.',
      initialValue: conversation.title,
      placeholder: t(language, 'conversationName'),
      confirmLabel: t(language, 'save'),
      onConfirm: (value) => { if (value) renameConversation(conversationId, value); },
    });
  }, [language, renameConversation, state.conversations]);

  const requestRenameProject = useCallback((projectId: string) => {
    const project = state.projects.find((item) => item.id === projectId);
    if (!project) return;
    setDialog({
      type: 'prompt',
      title: t(language, 'renameProject'),
      initialValue: project.name,
      placeholder: t(language, 'projectName'),
      confirmLabel: t(language, 'save'),
      onConfirm: (value) => { if (value) renameProject(projectId, value); },
    });
  }, [language, renameProject, state.projects]);

  const requestDeleteConversation = useCallback((conversationId: string) => {
    const conversation = state.conversations.find((item) => item.id === conversationId);
    if (!conversation) return;
    setDialog({
      type: 'confirm',
      title: t(language, 'confirmDeleteTitle'),
      body: `${conversation.title}\n\n${t(language, 'confirmDeleteBody')}`,
      danger: true,
      confirmLabel: t(language, 'confirmDelete'),
      onConfirm: () => deleteConversation(conversationId),
    });
  }, [deleteConversation, language, state.conversations]);

  const requestReset = () => setDialog({
    type: 'confirm', title: t(language, 'confirmResetTitle'), body: t(language, 'confirmResetBody'), danger: true,
    confirmLabel: t(language, 'confirmReset'), onConfirm: () => { resetPrototype(); setSettingsOpen(false); },
  });

  const goHome = () => {
    setExploreOpen(false);
    closePanelOnMobile();
    setProfileOpen(false);
    closeFullView();
    setTool('ask-anything');
  };

  const launchLabs = () => {
    const url = new URL(import.meta.env.BASE_URL, window.location.origin);
    url.pathname += 'general';
    url.searchParams.set('demo', '1');
    url.searchParams.set('lang', language);
    window.open(url.href, '_blank', 'noopener,noreferrer');
  };

  const signOut = () => {
    try { workspaceStorage().setItem(entryKey, 'signed-out'); } catch { /* Applies for the current tab. */ }
    for (const request of requests.current.values()) request.abort();
    requests.current.clear();
    setStartedAt({});
    setSignedIn(false);
    setStarterDraft(undefined);
    setProfileOpen(false);
    setSettingsOpen(false);
    setExploreOpen(false);
    setDialog(null);
    setProjectDialogOpen(false);
  };

  const finishTour = (selection: JudgeTourSelection) => {
    const storage = workspaceStorage();
    try {
      storage.setItem(entryKey, 'signed-in');
      if (isDemoSession && !storage.getItem('intos:judge-agenda')) {
        judgeSampleTasks(language).forEach(({ title, date, time }) => tasks.addTask(title, date, time));
        storage.setItem('intos:judge-agenda', 'seeded');
      }
    } catch { /* The entry flow can continue without browser storage. */ }
    if (isDemoSession || selection.starterPrompt.trim()) {
      const conversationId = createConversation(undefined, undefined, 'general', 'ask-anything');
      setStarterDraft(selection.starterPrompt.trim() ? { conversationId, text: selection.starterPrompt } : undefined);
      closeFullView();
    }
    setSignedIn(true);
  };

  if (!signedIn) {
    return <JudgeTour language={language} kind={isDemoSession ? 'demo' : hasUserHistory ? 'signin' : 'onboarding'} cacheReady={offlineReady}
      onLanguageChange={nextLanguage => updatePreferences({ language: nextLanguage })} onComplete={finishTour} />;
  }

  return (
    <div className={`app-shell ${panel ? 'panel-open' : ''} ${fullViewTool ? 'full-view-active' : ''} ${state.preferences.compactMode ? 'compact-mode' : ''}`} lang={language}>
      <IconRail
        activePanel={panel}
        exploreActive={exploreOpen}
        profileImage={avatarSource}
        onExplore={() => { setExploreOpen(current => !current); setProfileOpen(false); }}
        language={language}
        onPanelChange={(next) => { setPanel(next); setExploreOpen(false); setProfileOpen(false); }}
        onHome={goHome}
        onNewChat={() => newChat()}
        onProfile={() => { setExploreOpen(false); setProfileOpen((current) => !current); }}
        userInitials={initials}
        offlineControl={fullViewTool ? undefined : offlineControl}
      />

      <LibraryPanel
        panel={panel}
        language={language}
        projects={state.projects}
        conversations={state.conversations}
        judgeChats={judgeChats}
        activeConversationId={activeConversation.id}
        onClose={() => setPanel(null)}
        onNewChat={newChat}
        onSelectConversation={openConversation}
        onSaveAsProject={(id) => {
          const conversation = state.conversations.find(item => item.id === id);
          if (!conversation || conversation.projectId) return;
          selectConversation(id);
          closeFullView();
          closePanelOnMobile();
          setProjectName(conversation.title);
          setProjectDialogOpen(true);
        }}
        onTogglePinned={togglePinned}
        onArchiveConversation={archiveConversation}
        onRequestRenameConversation={requestRenameConversation}
        onRequestRenameProject={requestRenameProject}
        onRequestDeleteConversation={requestDeleteConversation}
      />

      <main className="main-stage">
        {isDemoSession && <div className="lab-session-label"><KeyRound size={12} aria-hidden="true" />{idLanguage ? 'Labs · sesi sementara' : 'Labs · temporary session'}</div>}
        <header className="mobile-topbar">
          <motion.button className="icon-button" onClick={() => setPanel(panel ? null : 'library')} aria-expanded={!!panel} aria-label={language === 'id' ? 'Riwayat chat' : 'Chat history'} whileTap={{ scale: .84 }}><Menu size={20} /></motion.button>
          <button type="button" className="mobile-brand" onClick={goHome} aria-label={idLanguage ? 'Beranda INTOS' : 'INTOS home'}><span className="mobile-brand-fallback"><Sparkles size={16} /></span><img src={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} alt="" onLoad={(event) => { const fallback = event.currentTarget.previousElementSibling as HTMLElement | null; if (fallback) fallback.style.opacity = '0'; }} onError={(event) => { event.currentTarget.style.display = 'none'; }} /><strong>INTOS</strong></button>
          <div className="intos-mobile-offline">{offlineControl}</div>
          <div className="mobile-account-buttons">
          <button type="button" className="icon-button" onClick={() => newChat()} aria-label={t(language, 'newChat')}><Plus size={18} /></button>
          <motion.button className="mobile-avatar" aria-label={t(language, 'profile')} onClick={() => setProfileOpen((current) => !current)} whileTap={{ scale: .88 }}><span>{initials}</span><img src={avatarSource} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} /></motion.button>
          </div>
        </header>

        {fullViewTool ? (
          <div className="route-motion route-motion-workspace" key="workspace">
          <FullView
            key={activeConversation.id}
            activeTool={fullViewTool}
            project={activeProject}
            conversation={activeConversation}
            language={language}
            userName={state.preferences.name}
            thinking={thinking}
            thinkingSeconds={thinkingSeconds}
            offlineControl={offlineControl}
            opportunityPlan={fullViewTool === 'opportunity-board' ? <OpportunityPlan
              sources={opportunityPlanSources(activeConversation)}
              preferredSourceId={preferredPlanId}
              tasks={tasks.tasks}
              language={language}
              onAddTask={tasks.addTask}
              onViewTasks={() => showFullView('tasks')}
              onExperiment={(source, option) => {
                const question = source.question.match(/[^.!?]*\?+/g)?.at(-1)?.trim() || source.question;
                const notes = [source.evidence, source.question, option.action].filter(Boolean);
                const answer = activeConversation.messages.find(message => message.id === source.id);
                const original = activeConversation.messages.find(message => message.id === answer?.replyTo);
                openExperiment(makeExperimentEntry(question, [...new Set(notes)].join('\n'), !!original?.sample));
              }}
            /> : undefined}
            questTab={fullViewTool === 'quest-lab' ? (fullViewSubView ?? 'board') : undefined}
            experimentEntry={experimentEntry}
            onQuestTabChange={setFullViewSubView}
            onBack={closeFullView}
            onViewMessage={(id) => { closeFullView(); setFocusMessageId(id); }}
            onAction={handleAction}
            onToolChange={showFullView}
            onSend={(message) => void sendMessage(message)}
          />
          </div>
        ) : (
          <div className="chat-mode-stage route-motion route-motion-chat" key={`chat-${activeConversation.id}`}>
              <ChatSurface
                conversation={activeConversation}
                language={language}
                userName={state.preferences.name}
                thinking={thinking}
                testingMode={state.preferences.testingMode}
                thinkingLabel={thinkingLabel}
                thinkingSeconds={thinkingSeconds}
                activeTool={activeConversation.activeTool}
                judgeChats={judgeChats}
                onOpenConversation={openConversation}
                onAction={handleAction}
                focusMessageId={focusMessageId}
                scrollToBottomSignal={scrollToBottomSignal}
              />
              <Composer
                language={language}
                mode={activeConversation.mode}
                activeTool={activeConversation.activeTool}
                projectName={activeProject?.name}
                attachments={attachments}
                thinking={thinking}
                dismissSignal={`${activeConversation.id}:${panel ?? 'none'}`}
                starterDraft={starterDraft?.conversationId === activeConversation.id ? starterDraft.text : undefined}
                responseDepth={state.preferences.responseDepth}
                onResponseDepthChange={(depth) => updatePreferences({ responseDepth: depth })}
                onToolChange={toolId => { setExploreOpen(false); setTool(toolId); }}
                onAttachmentsChange={setAttachments}
                onSend={(message) => void sendMessage(message)}
                onStop={stopResponse}
                onOpenFullView={showFullView}
                onRequestScrollToBottom={requestScrollToBottom}
              />
          </div>
        )}
      </main>

      <AnimatePresence>
        {exploreOpen && <ExploreOverlay language={language} onClose={() => setExploreOpen(false)} onOpenTool={(toolId, fullView) => {
          setExploreOpen(false);
          setTool(toolId);
          if (fullView) { showFullView(toolId); closePanelOnMobile(); }
        }} />}
      </AnimatePresence>

      <AnimatePresence>{panel && <motion.button className="mobile-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPanel(null)} aria-label={idLanguage ? 'Tutup riwayat chat' : 'Close chat history'} />}</AnimatePresence>

      <AnimatePresence>
        {profileOpen && (
          <motion.div className="profile-popover" initial={{ opacity: 0, y: 10, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 7, scale: .985 }} transition={popSpring}>
            <div className="profile-summary"><span className="profile-avatar-large"><span>{initials}</span><img src={avatarSource} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} /></span><div><strong>{state.preferences.name}</strong><span>{state.preferences.username ? '@' + state.preferences.username : (idLanguage ? 'Profil lokal' : 'Local profile')}</span></div><ChevronRight size={16} /></div>
            <div className="profile-menu-list">
              <button onClick={() => openSettings('account')}><UserRound size={16} /><span>{t(language, 'profile')}</span></button>
              <button onClick={() => openSettings('appearance')}><Moon size={16} /><span>{t(language, 'appearance')}</span></button>
              <button onClick={() => openSettings('language')}><Languages size={16} /><span>{t(language, 'language')}</span></button>
              <button onClick={() => openSettings('memory')}><Database size={16} /><span>{t(language, 'memory')}</span></button>
              <button onClick={() => openSettings('integrations')}><Settings size={16} /><span>{t(language, 'settings')}</span></button>
            </div>
            <button className="profile-logout" onClick={signOut}><LogOut size={16} /> {t(language, 'logout')}</button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {projectDialogOpen && (
          <motion.div className="modal-layer" role="presentation" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={() => setProjectDialogOpen(false)}>
            <motion.section className="modal-card project-modal" role="dialog" aria-modal="true" initial={{ opacity: 0, y: 18, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .985 }} transition={appleSpring} onMouseDown={(event) => event.stopPropagation()}>
              <header className="modal-header"><div><span className="eyebrow">{activeProject ? t(language, 'projectMemoryAction') : t(language, 'saveProject')}</span><h2>{activeProject?.name ?? (language === 'id' ? 'Simpan percakapan ini' : 'Save this conversation')}</h2></div><motion.button className="icon-button" onClick={() => setProjectDialogOpen(false)} aria-label={t(language, 'close')} whileTap={{ scale: .84 }}><X size={18} /></motion.button></header>
              {activeProject ? <div className="memory-detail-grid"><article><span>{idLanguage ? 'Tujuan' : 'Goal'}</span><p>{activeProject.memory.goal}</p></article><article><span>{idLanguage ? 'Fokus sekarang' : 'Current focus'}</span><p>{activeProject.memory.currentFocus}</p></article><article><span>{idLanguage ? 'Keputusan terakhir' : 'Last decision'}</span><p>{activeProject.memory.lastDecision}</p></article><article><span>{idLanguage ? 'Langkah berikutnya' : 'Next action'}</span><p>{activeProject.memory.nextAction}</p></article></div> : <div className="modal-form"><label>{t(language, 'projectName')}<input value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder={idLanguage ? 'Nama proyek' : 'Project name'} autoFocus onKeyDown={(event) => { if (event.key === 'Enter') confirmProject(); }} /></label><p>{language === 'id' ? 'Percakapan aktif menjadi diskusi utama. Sub-chat dapat ditambahkan dari panel proyek.' : 'The active conversation becomes the main discussion. Sub-chats can be added from the project panel.'}</p></div>}
              <footer className="modal-footer"><button className="secondary-button" onClick={() => setProjectDialogOpen(false)}>{t(language, 'close')}</button>{!activeProject && <button className="primary-button" onClick={confirmProject} disabled={!projectName.trim()}>{t(language, 'save')}</button>}</footer>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {settingsOpen && (
          <motion.div className="modal-layer settings-layer" role="presentation" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={() => setSettingsOpen(false)}>
            <motion.section className="settings-modal" role="dialog" aria-modal="true" initial={{ opacity: 0, y: 18, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .992 }} transition={appleSpring} onMouseDown={(event) => event.stopPropagation()}>
              <header className="settings-mobile-header"><strong>{t(language, 'settings')}</strong><button className="icon-button" onClick={() => setSettingsOpen(false)}><X size={18} /></button></header>
              <aside className="settings-sidebar">
                <div className="settings-title"><span className="eyebrow">Intelligence OS</span><h2>{t(language, 'settings')}</h2></div>
                {([
                  ['account', UserRound, t(language, 'account')],
                  ['appearance', Moon, t(language, 'appearance')],
                  ['language', Languages, t(language, 'language')],
                  ['memory', Database, t(language, 'memory')],
                  ['integrations', Sparkles, idLanguage ? 'Pemrosesan AI' : 'AI processing'],
                  ['labs', KeyRound, 'Labs'],
                ] as const).map(([id, Icon, label]) => <button key={id} className={settingsSection === id ? 'is-active' : ''} onClick={() => setSettingsSection(id)}><Icon size={16} /> {label}</button>)}
                <button className="settings-close-desktop" onClick={() => setSettingsOpen(false)}><X size={16} /> {t(language, 'close')}</button>
              </aside>
              <div className="settings-content">
                {settingsSection === 'account' && <ProfileSettings language={language} preferences={state.preferences} updatePreferences={updatePreferences} />}
                {settingsSection === 'appearance' && <AppearanceSettings language={language} preferences={state.preferences} updatePreferences={updatePreferences} />}
                {settingsSection === 'language' && <section><span className="eyebrow">{t(language, 'language')}</span><h2>{t(language, 'chooseLanguage')}</h2><p className="settings-lead">{t(language, 'chooseLanguageLead')}</p><div className="language-choice"><motion.button className={language === 'en' ? 'is-active' : ''} onClick={() => updatePreferences({ language: 'en' })} whileTap={{ scale: .97 }}><strong>{idLanguage ? 'Bahasa Inggris' : 'English'}</strong><span>{idLanguage ? 'Antarmuka bahasa Inggris' : 'English interface'}</span></motion.button><motion.button className={language === 'id' ? 'is-active' : ''} onClick={() => updatePreferences({ language: 'id' })} whileTap={{ scale: .97 }}><strong>{idLanguage ? 'Bahasa Indonesia' : 'Indonesian'}</strong><span>{idLanguage ? 'Antarmuka bahasa Indonesia' : 'Indonesian interface'}</span></motion.button></div></section>}
                {settingsSection === 'memory' && <section>
                  <PersonalMemorySettings language={language} preferences={state.preferences} updatePreferences={updatePreferences} />
                  <OfflineMemorySettings state={state} />
                  <details className="base-memory-details"><summary>{t(language, 'localMemory')}</summary>
                    <div className="base-memory-settings">{Object.values(state.baseMemories).map(memory =>
                      <article key={memory.mode}><div><strong>{groupLabel(memory.mode, language)}</strong><span>{memory.messageCount} {t(language, 'messages')}</span></div>
                        <p>{memory.messageCount ? memory.summary : t(language, 'noContext')}</p>
                      </article>,
                    )}</div>
                  </details>
                  {!isDemoSession && <button className="danger-button" onClick={requestReset}>{t(language, 'resetData')}</button>}
                </section>}
                {settingsSection === 'integrations' && <section>
                  <h2>{language === 'id' ? 'Pemrosesan AI' : 'AI processing'}</h2>
                  <p className="settings-lead">{language === 'id' ? (isDemoSession ? 'Sesi Labs memakai pemrosesan lokal. Model Chrome digunakan jika tersedia.' : 'INTOS mencoba model di Chrome. Kamu bisa mengizinkan pemrosesan cloud untuk satu pesan.') : (isDemoSession ? 'Labs processes requests locally. Chrome’s on-device model is used when available.' : 'INTOS tries Chrome’s on-device model. You can allow cloud processing for a single message.')}</p>
                  {!isDemoSession && customEndpoint && <div className="settings-toggle-row">
                    <div><strong>{language === 'id' ? 'Gunakan endpoint khusus' : 'Use custom endpoint'}</strong><span>{language === 'id' ? 'Berlaku ketika kamu mengizinkan cloud untuk satu pesan.' : 'Applies when you allow cloud processing for a message.'}</span></div>
                    <button type="button" role="switch" aria-label={language === 'id' ? 'Endpoint khusus' : 'Custom endpoint'} aria-checked={!state.preferences.testingMode} className={`switch ${state.preferences.testingMode ? '' : 'is-on'}`} onClick={() => updatePreferences({ testingMode: !state.preferences.testingMode })}><span /></button>
                  </div>}
                </section>}
                {settingsSection === 'labs' && <section className="labs-settings">
                  <h2>{idLanguage ? 'Uji presentasi' : 'Presentation practice'}</h2>
                  <p className="settings-lead">{idLanguage ? 'Buka tab baru untuk mencoba INTOS dari awal. Chat, tugas, dan eksperimen di Labs hilang saat tab ditutup atau dimuat ulang.' : 'Open a fresh tab to walk through INTOS. Labs chats, tasks, and experiments disappear when you close or reload that tab.'}</p>
                  <button type="button" className="primary-button labs-open" onClick={launchLabs}><KeyRound size={16} />{idLanguage ? 'Buka demo di tab baru' : 'Open demo in a new tab'}</button>
                </section>}
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && <motion.div className="toast-message" initial={{ opacity: 0, y: 14, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 9, scale: .985 }} transition={popSpring}><span>{toast.message}</span>{toast.actionLabel && toast.onAction && <button onClick={toast.onAction}>{toast.actionLabel}</button>}</motion.div>}
      </AnimatePresence>

      <FluidDialog dialog={dialog} language={language} onClose={() => setDialog(null)} />
    </div>
  );
}

export default App;
