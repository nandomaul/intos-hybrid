import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronRight,
  CircleHelp,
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
import { BrandMark } from './components/BrandMark';
import { AdaptiveCanvas } from './components/AdaptiveCanvas';
import { Composer } from './components/Composer';
import { JudgeTour } from './components/JudgeTour';
import { AppearanceSettings, PersonalMemorySettings, ProfileSettings, safeProfileAvatar } from './components/PersonalSettings';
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
import { pricingSampleInput } from './quest/draft';
import { generateExperimentDraft } from './quest/generateDraft';
import { saveSelectedQuestDraft } from './quest/service';
import { answerDecision, type DecisionReply, type ResponseDepth } from './decision/chatRuntime';
import { replyLanguages, isReplyLanguage, type ReplyLanguage } from './decision/replyLanguage';
import { bogorAreas } from './decision/bogorOpportunities';
import { mapChatReply, type MapChatPin } from './decision/mapChatContext';
import { explicitTask } from './decision/conversation';
import { makeExperimentEntry } from './decision/experimentSeed';
import { JUDGE_SAMPLE_IDS, judgeSampleConversations, judgeSampleTasks } from './decision/judgeSamples';
import { getTool } from './data/toolCatalog';
import { hasMessageTrend } from './decision/MessageTrendChart';
import { useDecisionTasks } from './decision/taskStore';
import { isDemoSession, workspaceStorage } from './decision/workspaceStorage';
import type { AppLanguage, AttachmentItem, ChatMessage, Conversation, ToolId } from './types';
import './styles.css';
import './fluidMotion.css';
import './v26.css';
import './workspaceNavigation.css';
import './components/chatExperience.css';
import './components/mobileR6.css';

type PanelType = 'library' | 'search' | 'pinned' | null;
const historyPanelKey = 'intos:history-panel';
const entryKey = 'intos:workspace-entry';
const demoQuery = isDemoSession ? window.location.search : '';

function initialHistoryPanel(): PanelType {
  if (!window.matchMedia('(min-width: 1160px)').matches) return null;
  try { return workspaceStorage().getItem(historyPanelKey) === 'closed' ? null : 'library'; }
  catch { return 'library'; }
}
type SettingsSection = 'account' | 'appearance' | 'language' | 'memory' | 'integrations' | 'labs' | 'about';

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface WorkspaceRouteContext {
  experimentEntry?: ExperimentEntry;
  preferredPlanId?: string;
  mapArea?: string;
}

interface InlinePanel extends WorkspaceRouteContext {
  conversationId: string;
  toolId: ToolId;
  tab?: QuestRouteTab;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const customEndpoint = import.meta.env.VITE_AI_API_URL?.trim();

async function askCustomEndpoint(endpoint: string, message: string, signal: AbortSignal, language: ReplyLanguage, responseDepth: ResponseDepth) {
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

  const opportunitySources = useMemo(() => {
    const sources = opportunityPlanSources(activeConversation);
    if (sources.length || !activeConversation) return sources;
    const sample = judgeSampleConversations(state.preferences.language).find(chat => chat.id === 'labs-bogor');
    return opportunityPlanSources(sample).map(source => ({ ...source, conversationId: activeConversation.id }));
  }, [activeConversation, state.preferences.language]);
  const language = state.preferences.language;
  const idLanguage = language === 'id';
  const judgeChats = useMemo(() => isDemoSession
    ? JUDGE_SAMPLE_IDS.flatMap(id => state.conversations.filter(chat => chat.id === id && !chat.archived))
    : [], [state.conversations]);
  const replyLanguage = state.preferences.replyLanguage ?? language;
  const avatar = safeProfileAvatar(state.preferences.avatarDataUrl);
  const avatarSource = avatar || `${import.meta.env.BASE_URL}assets/profile/avatar.png`;
  const hasUserHistory = state.conversations.some(chat => chat.messages.some(message => message.role === 'user' && !message.sample));
  const [signedIn, setSignedIn] = useState(() => {
    try {
      const status = workspaceStorage().getItem(entryKey);
      if (status === 'signed-in') return true;
      if (status === 'signed-out') return false;
    } catch { /* The entry flow can run without browser storage. */ }
    return !isDemoSession && hasUserHistory;
  });
  const [panel, setPanel] = useState<PanelType>(initialHistoryPanel);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('account');
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [attachmentDrafts, setAttachmentDrafts] = useState<Record<string, AttachmentItem[]>>({});
  const [chatPins, setChatPins] = useState<Partial<Record<string, MapChatPin>>>({});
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
  const [expandedMapArea, setExpandedMapArea] = useState<string>();
  const [focusMessageId, setFocusMessageId] = useState<string>();
  const [inlinePanel, setInlinePanel] = useState<InlinePanel>();
  const [deferInlineTool, setDeferInlineTool] = useState(false);
  const [canvasScrollSignal, setCanvasScrollSignal] = useState(0);
  const stateRef = useRef(state);
  const workspaceEntries = useRef(new Map<number, WorkspaceRouteContext>());
  const nextWorkspaceEntry = useRef(0);
  const chatStage = useRef<HTMLDivElement>(null);
  const workspaceFocus = useRef<HTMLElement | null>(null);
  const chatScrollBeforeExpand = useRef<number | null>(null);
  const pendingRestore = useRef(false);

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
      setExpandedMapArea(context?.mapArea);
      setFocusMessageId(undefined);
      const origin: InlinePanel | undefined = window.history.state?.returnPanel;
      setInlinePanel(origin?.conversationId === route.conversationId ? origin : route.fullView && linked
        ? { conversationId: linked.id, toolId: route.toolId, tab: route.subView ?? undefined }
        : undefined);
      setDeferInlineTool(route.fullView);
      setProfileOpen(false);

      const targetConversation = snapshot.conversations.find((conversation) => conversation.id === route.conversationId)
        ?? snapshot.conversations.find((conversation) => conversation.mode === route.mode && !conversation.archived);
      if (targetConversation) {
        const canonicalPath = buildAppPath(snapshot, targetConversation, route.fullView ? route.toolId : null, route.subView);
        if (window.location.pathname !== canonicalPath) window.history.replaceState({ ...window.history.state, intos: true }, '', canonicalPath + demoQuery);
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
    const entry = fullViewTool && (experimentEntry || preferredPlanId || expandedMapArea) ? ++nextWorkspaceEntry.current : undefined;
    if (entry !== undefined) workspaceEntries.current.set(entry, { experimentEntry, preferredPlanId, mapArea: expandedMapArea });
    const returnPanel = inlinePanel?.conversationId === activeConversation.id ? {
      conversationId: inlinePanel.conversationId, toolId: inlinePanel.toolId, tab: inlinePanel.tab,
      preferredPlanId: inlinePanel.preferredPlanId, mapArea: inlinePanel.mapArea,
    } : undefined;
    if (fullViewTool && !window.history.state?.workspaceOpen) {
      window.history.replaceState({ ...window.history.state, returnPanel }, '');
    }
    window.history.pushState({ intos: true, workspaceOpen: !!fullViewTool, workspaceEntry: entry, returnPanel }, '', nextPath + demoQuery);
  }, [activeConversation, expandedMapArea, experimentEntry, fullViewSubView, fullViewTool, inlinePanel, preferredPlanId, routingReady, state]);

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

  useLayoutEffect(() => {
    if (fullViewTool || !pendingRestore.current) return;
    pendingRestore.current = false;
    const scroll = chatStage.current?.querySelector<HTMLElement>('.chat-scroll');
    if (scroll && chatScrollBeforeExpand.current !== null) scroll.scrollTop = chatScrollBeforeExpand.current;
    const fallback = chatStage.current?.querySelector<HTMLElement>('.canvas-open-button, textarea');
    const previous = workspaceFocus.current;
    (previous?.isConnected && previous.getClientRects().length ? previous : fallback)?.focus({ preventScroll: true });
    chatScrollBeforeExpand.current = null;
    workspaceFocus.current = null;
  }, [fullViewTool]);

  if (!activeConversation) return null;

  const inline = inlinePanel?.conversationId === activeConversation.id ? inlinePanel : undefined;
  const chatPin = chatPins[activeConversation.id];
  const setChatPin = (pin: MapChatPin) => setChatPins(current => ({ ...current, [activeConversation.id]: pin }));
  const removeChatPin = () => setChatPins(current => {
    const next = { ...current };
    delete next[activeConversation.id];
    return next;
  });
  const chatTool = inline?.toolId ?? activeConversation.activeTool;
  const visiblePlanId = chatTool === 'opportunity-board'
    ? (opportunitySources.find(source => source.id === inline?.preferredPlanId) ?? opportunitySources[0])?.id
    : undefined;
  const focusCanvas = () => setCanvasScrollSignal(signal => signal + 1);
  const closePanelOnMobile = () => { if (window.matchMedia('(max-width: 1024px)').matches) setPanel(null); };
  const requestScrollToBottom = () => setScrollToBottomSignal((current) => current + 1);
  const showFullView = (toolId: ToolId, tab: QuestRouteTab = toolId === 'quest-lab' ? 'experiment' : 'board', entry?: ExperimentEntry) => {
    if (!fullViewTool) {
      workspaceFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      chatScrollBeforeExpand.current = chatStage.current?.querySelector<HTMLElement>('.chat-scroll')?.scrollTop ?? null;
    }
    setFullViewTool(toolId);
    setFullViewSubView(toolId === 'quest-lab' ? tab : null);
    setExperimentEntry(entry);
    setFocusMessageId(undefined);
  };
  const closeFullView = () => {
    setDeferInlineTool(false);
    setPreferredPlanId(undefined);
    setExpandedMapArea(undefined);
    setFullViewTool(null);
    setFullViewSubView(null);
    setExperimentEntry(undefined);
    setFocusMessageId(undefined);
  };

  const closeInlineTool = () => {
    closeFullView();
    setInlinePanel({ conversationId: activeConversation.id, toolId: 'ask-anything' });
    requestScrollToBottom();
  };

  const openWorkspaceTool = (toolId: ToolId, options: WorkspaceRouteContext & { tab?: QuestRouteTab } = {}) => {
    if (toolId === 'ask-anything') { closeInlineTool(); return; }
    const tab = options.tab ?? (toolId === 'quest-lab' ? 'experiment' : undefined);
    if (!fullViewTool) {
      setDeferInlineTool(true);
      setInlinePanel({ conversationId: activeConversation.id, toolId, ...options, tab });
      focusCanvas();
    }
    if (toolId === 'maps' && options.mapArea) {
      const area = bogorAreas.find(item => item.name === options.mapArea);
      if (area) setChatPin({ ...area, source: 'area' });
    }
    setPreferredPlanId(options.preferredPlanId);
    setExpandedMapArea(options.mapArea);
    showFullView(toolId, tab, options.experimentEntry);
    if (!fullViewTool) chatScrollBeforeExpand.current = 0;
    closePanelOnMobile();
  };

  const expandChatTool = () => {
    setPreferredPlanId(inline?.preferredPlanId);
    setExpandedMapArea(inline?.mapArea);
    showFullView(chatTool, inline?.tab, inline?.experimentEntry);
    closePanelOnMobile();
  };

  const newChat = (projectId?: string) => {
    createConversation(projectId, undefined, projectId ? undefined : 'general');
    closePanelOnMobile();
    setProfileOpen(false);
    closeFullView();
    setInlinePanel(undefined);
  };

  const openConversation = (id: string) => {
    selectConversation(id);
    closePanelOnMobile();
    closeFullView();
    setInlinePanel(undefined);
    if (id === 'labs-agenda' && isDemoSession) seedSampleAgenda();
  };

  function seedSampleAgenda() {
    const storage = workspaceStorage();
    if (storage.getItem('intos:judge-agenda')) return;
    judgeSampleTasks(language).forEach(({ title, date, time }) => tasks.addTask(title, date, time));
    storage.setItem('intos:judge-agenda', 'seeded');
  }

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
    const userMessage: ChatMessage = retry ?? {
      id: uid('message'), role: 'user', content, createdAt: new Date(start).toISOString(),
      attachments: fullViewTool ? undefined : attachments,
    };
    if (!retry) {
      addMessage(conversationId, userMessage);
      if (!fullViewTool) setAttachments([]);
    }
    const image = userMessage.attachments?.find(a => a.type === 'image' && a.previewUrl);
    const contextMessages = retry
      ? activeConversation.messages.slice(0, activeConversation.messages.findIndex(m => m.id === retry.id))
      : activeConversation.messages;
    const history = contextMessages.map(m => ({ role: m.role, text: m.content }));
    const contextTool = fullViewTool ?? chatTool;
    if (contextTool !== 'ask-anything' || activeProject) {
      const context = [
        contextTool !== 'ask-anything' ? 'Open view: ' + toolLabel(contextTool, language) : '',
        activeProject && state.preferences.memoryEnabled
          ? 'Saved project: ' + activeProject.name + '. Current focus: ' + activeProject.memory.currentFocus : '',
      ].filter(Boolean).join(' ');
      if (context) history.push({ role: 'assistant', text: context });
    }
    const localized = (id: string, en: string) => language === 'id' ? id : en;
    let reply: DecisionReply;
    try {
      const task = explicitTask(content);
      const pinnedReply = !retry ? mapChatReply(content, chatPin, replyLanguage) : undefined;
      if (task && !retry) {
        const saved = tasks.addTask(task.title, task.date);
        reply = { panel:'tasks', source:'local', suggestions:[], text: saved
          ? localized(`Tugas “${task.title}” sudah ditambahkan${task.date ? ' untuk ' + task.date : ''}.`, `Added “${task.title}” to your tasks${task.date ? ' for ' + task.date : ''}.`)
          : localized('Judul atau tanggal tugas belum valid. Periksa daftar tugas di bawah.', 'Check the task title and date, or add it from the list below.') };
      } else if (hasMessageTrend(content)) {
        reply = { panel:'none', source:'local', suggestions:[], text: localized('Grafik ini memakai nilai dan label dari pesanmu.', 'This chart uses the values and labels in your message.') };
      } else if (pinnedReply) {
        reply = pinnedReply;
      } else {
        const useCustom = !isDemoSession && !!retry && !state.preferences.testingMode && Boolean(customEndpoint);
        reply = await answerDecision({
          text: content, history, language: replyLanguage, sample: !!userMessage.sample, tasks: tasks.tasks, hasImage: !!image,
          personalContext: state.preferences.memoryEnabled ? state.preferences.personalContext : undefined,
          allowCloud: !isDemoSession && !!retry && !useCustom, signal: request.signal, depth: state.preferences.responseDepth,
        });
        if (useCustom && reply.source === 'local') {
          try {
            const timeout = AbortSignal.timeout(45000);
            const text = await askCustomEndpoint(customEndpoint, content, AbortSignal.any([request.signal, timeout]), replyLanguage, state.preferences.responseDepth);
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

  const improveDecision = (prompt: string) => {
    if (requests.current.has(activeConversation.id)) {
      setToast(idLanguage ? 'Tunggu jawaban saat ini sebelum meminta revisi.' : 'Wait for the current answer before requesting a revision.');
      return;
    }
    closeInlineTool();
    void sendMessage(prompt);
  };

  const openExperiment = (entry: ExperimentEntry) => {
    openWorkspaceTool('quest-lab', { tab: 'experiment', experimentEntry: entry });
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
      openWorkspaceTool(actionId === 'open-tasks' ? 'tasks' : 'calendar');
      closePanelOnMobile();
      return;
    }
    if (actionId === 'open-judge-demo') { launchLabs(); return; }
    if (actionId.startsWith('decision-map:')) {
      const id = actionId.slice('decision-map:'.length);
      if (!opportunitySources.some(source => source.id === id)) return;
      openWorkspaceTool('opportunity-board', { preferredPlanId: id });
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
      openWorkspaceTool('quest-lab', { tab: 'board' });
      return;
    }
    if (actionId === 'save-quest-draft') { void saveQuestDraft(); return; }
    if (actionId === 'plan-experiment') { openExperiment('blank'); return; }
    if (actionId === 'try-experiment-sample') { openExperiment('sample'); return; }
    if (actionId === 'generate-experiment-sample' && !isDemoSession) {
      const input = pricingSampleInput(language);
      setInlinePanel({ conversationId: activeConversation.id, toolId: 'ask-anything' });
      showFullView('quest-lab', 'experiment', {
        entryId: uid('home-draft'),
        input,
        generation: generateExperimentDraft(input, language),
      });
      closePanelOnMobile();
      return;
    }
    if (actionId === 'save-project') { setProjectName(activeConversation.title); setProjectDialogOpen(true); return; }
    if (actionId === 'open-workspace') {
      openWorkspaceTool('projects');
      closePanelOnMobile();
      return;
    }
    if (actionId === 'review-ui') { openWorkspaceTool('projects'); return; }
    if (actionId === 'analyze-target') { openWorkspaceTool('opportunity-board'); return; }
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
    closePanelOnMobile();
    setProfileOpen(false);
    closeFullView();
    setInlinePanel(undefined);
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
    setProfileOpen(false);
    setSettingsOpen(false);
    setDialog(null);
    setProjectDialogOpen(false);
  };

  const finishTour = () => {
    newChat();
    const storage = workspaceStorage();
    try {
      storage.setItem(entryKey, 'signed-in');
      if (isDemoSession) seedSampleAgenda();
    } catch { /* The entry flow can continue without browser storage. */ }
    setSignedIn(true);
  };

  if (!signedIn) {
    return <JudgeTour language={language} kind={isDemoSession ? 'demo' : 'workspace'}
      onLanguageChange={nextLanguage => updatePreferences({ language: nextLanguage })} onComplete={finishTour} />;
  }

  const aboutLabel = idLanguage ? 'Tentang INTOS' : 'About INTOS';
  const aboutButton = <button type="button" className="icon-button" aria-label={aboutLabel} title={aboutLabel}
    aria-pressed={settingsSection === 'about'} onClick={() => setSettingsSection('about')}>
    <CircleHelp size={18} aria-hidden="true" />
  </button>;

  const planFor = (sourceId: string | undefined, onSelectSource: (id: string) => void) => <OpportunityPlan
    sources={opportunitySources}
    preferredSourceId={sourceId}
    onSelectSource={onSelectSource}
    tasks={tasks.tasks}
    language={language}
    onAddTask={tasks.addTask}
    canViewLocation={location => bogorAreas.some(area => area.name === location)}
    onViewLocation={mapArea => openWorkspaceTool('maps', { mapArea })}
    onViewTasks={() => openWorkspaceTool('tasks')}
    onExperiment={(source, option) => {
      const question = source.question.match(/[^.!?]*\?+/g)?.at(-1)?.trim() || source.question;
      const notes = [source.evidence, source.question, option.action, option.testRule, option.risk].filter(Boolean);
      const answer = activeConversation.messages.find(message => message.id === source.id);
      const original = activeConversation.messages.find(message => message.id === answer?.replyTo);
      openExperiment(makeExperimentEntry(question, [...new Set(notes)].join('\n'), !!source.sample || !!original?.sample));
    }}
  />;

  return (
    <div className={`app-shell ${panel ? 'panel-open' : ''} ${fullViewTool ? 'full-view-active' : ''} ${state.preferences.compactMode ? 'compact-mode' : ''}`} lang={language}>
      <IconRail
        activePanel={panel}
        profileImage={avatarSource}
        language={language}
        onPanelChange={(next) => { setPanel(next); setProfileOpen(false); }}
        onHome={goHome}
        onNewChat={() => newChat()}
        onProfile={() => setProfileOpen(current => !current)}
        userInitials={initials}
        offlineControl={fullViewTool ? undefined : offlineControl}
      />

      <LibraryPanel
        panel={panel}
        language={language}
        projects={state.projects}
        conversations={state.conversations}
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
          <button type="button" className="mobile-brand" onClick={goHome} aria-label={idLanguage ? 'Beranda INTOS' : 'INTOS home'}>
            <BrandMark /><strong>INTOS</strong>
          </button>
          <div className="intos-mobile-offline">{offlineControl}</div>
          <div className="mobile-account-buttons">
          <button type="button" className="icon-button" onClick={() => newChat()} aria-label={t(language, 'newChat')}><Plus size={18} /></button>
          <motion.button className="mobile-avatar" aria-label={t(language, 'profile')} onClick={() => setProfileOpen((current) => !current)} whileTap={{ scale: .88 }}><span>{initials}</span><img src={avatarSource} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} /></motion.button>
          </div>
        </header>

        {fullViewTool && (
          <div className="route-motion route-motion-workspace" key="workspace">
          <FullView
            key={activeConversation.id}
            activeTool={fullViewTool}
            project={activeProject}
            workspace={state}
            onSettings={openSettings}
            onImproveDecision={improveDecision}
            conversation={activeConversation}
            language={language}
            userName={state.preferences.name}
            thinking={thinking}
            thinkingSeconds={thinkingSeconds}
            offlineControl={offlineControl}
            opportunityPlan={fullViewTool === 'opportunity-board' ? planFor(preferredPlanId, setPreferredPlanId) : undefined}
            questTab={fullViewTool === 'quest-lab' ? (fullViewSubView ?? 'experiment') : undefined}
            experimentEntry={experimentEntry}
            mapArea={expandedMapArea}
            chatPin={chatPin}
            onChatPinChange={setChatPin}
            onRemoveChatPin={removeChatPin}
            onQuestTabChange={setFullViewSubView}
            onBack={() => { pendingRestore.current = true; closeFullView(); }}
            onViewMessage={(id) => { closeFullView(); setFocusMessageId(id); }}
            onAction={handleAction}
            onToolChange={openWorkspaceTool}
            onSend={(message) => void sendMessage(message)}
          />
          </div>
        )}
          <div className="chat-mode-stage route-motion route-motion-chat" key={`chat-${activeConversation.id}`}
            ref={chatStage} hidden={!!fullViewTool} inert={!!fullViewTool}>
              <ChatSurface
                conversation={activeConversation}
                language={language}
                userName={state.preferences.name}
                thinking={thinking}
                testingMode={state.preferences.testingMode}
                thinkingLabel={thinkingLabel}
                thinkingSeconds={thinkingSeconds}
                activeTool={chatTool}
                judgeChats={judgeChats}
                onOpenConversation={openConversation}
                bogorSampleId={state.conversations.find(chat => chat.id === 'labs-bogor' && !chat.archived)?.id}
                canvasScrollSignal={canvasScrollSignal}
                visiblePlanId={visiblePlanId}
                canvas={chatTool === 'ask-anything' || (fullViewTool && deferInlineTool) ? undefined : <AdaptiveCanvas
                  activeTool={chatTool}
                  project={activeProject}
                  workspace={state}
                  onSettings={openSettings}
                  onImproveDecision={improveDecision}
                  language={language}
                  opportunityPlan={chatTool === 'opportunity-board' ? planFor(inline?.preferredPlanId, id => {
                    setInlinePanel({ ...inline, conversationId: activeConversation.id, toolId: 'opportunity-board', preferredPlanId: id });
                  }) : undefined}
                  questTab={inline?.tab}
                  experimentEntry={inline?.experimentEntry}
                  mapArea={inline?.mapArea}
                  mapSessionKey={activeConversation.id}
                  isVisible={!fullViewTool}
                  chatPin={chatPin}
                  onChatPinChange={setChatPin}
                  onQuestTabChange={tab => setInlinePanel({
                    ...inline, tab, conversationId: activeConversation.id, toolId: 'quest-lab',
                  })}
                  onClose={closeInlineTool}
                  onToolChange={openWorkspaceTool}
                  onOpenFullView={expandChatTool}
                />}
                onAction={handleAction}
                focusMessageId={focusMessageId}
                scrollToBottomSignal={scrollToBottomSignal}
              />
              <Composer
                language={language}
                mode={getTool(chatTool).mode}
                activeTool={chatTool}
                projectName={activeProject?.name}
                attachments={attachments}
                chatPin={chatPin}
                onRemoveChatPin={removeChatPin}
                thinking={thinking}
                dismissSignal={`${activeConversation.id}:${panel ?? 'none'}:${fullViewTool ? 'workspace' : 'chat'}`}
                responseDepth={state.preferences.responseDepth}
                onResponseDepthChange={(depth) => updatePreferences({ responseDepth: depth })}
                onToolChange={openWorkspaceTool}
                onAttachmentsChange={setAttachments}
                onSend={(message) => void sendMessage(message)}
                onStop={stopResponse}
                onOpenFullView={expandChatTool}
                onRequestScrollToBottom={requestScrollToBottom}
              />
          </div>
      </main>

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
              <header className="settings-mobile-header"><strong>{t(language, 'settings')}</strong><div className="settings-header-actions">
                {aboutButton}
                <button type="button" className="icon-button" aria-label={t(language, 'close')} onClick={() => setSettingsOpen(false)}><X size={18} aria-hidden="true" /></button>
              </div></header>
              <aside className="settings-sidebar">
                <div className="settings-title"><div><span className="eyebrow">Intelligence OS</span><h2>{t(language, 'settings')}</h2></div>
                  {aboutButton}
                </div>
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
                {settingsSection === 'about' && <section aria-labelledby="about-intos-title">
                  <h2 id="about-intos-title">{idLanguage ? 'Apa itu INTOS?' : 'What is INTOS?'}</h2>
                  <p className="settings-lead">{idLanguage
                    ? 'INTOS membantu kamu memilih peluang yang layak dicoba. Mulai dari pertanyaan di chat, bandingkan pilihan di Papan Peluang, lalu uji satu ide.'
                    : 'INTOS helps you decide which opportunity to try. Start with a question in chat, compare options on the Opportunity Board, then test one idea.'}</p>
                  <p className="settings-lead">{idLanguage
                    ? 'Misalnya, untuk menguji harga paket, bandingkan dua iklan. Tentukan ukuran keberhasilan sebelum tes, catat hasilnya, lalu simpan keputusan dan alasannya di Memori.'
                    : 'For example, test package pricing with two ads. Choose a success measure before the test, record the results, then save your decision and reasoning in Memory.'}</p>
                </section>}
                {settingsSection === 'account' && <ProfileSettings language={language} preferences={state.preferences} updatePreferences={updatePreferences} />}
                {settingsSection === 'appearance' && <AppearanceSettings language={language} preferences={state.preferences} updatePreferences={updatePreferences} />}
                {settingsSection === 'language' && <section className="workspace-language-settings">
                  <h2>{t(language, 'language')}</h2>
                  <label>{t(language, 'chooseLanguage')}
                    <select value={language} onChange={event => updatePreferences({ language: event.target.value as AppLanguage })}>
                      <option value="en" lang="en">English</option>
                      <option value="id" lang="id">Bahasa Indonesia</option>
                    </select>
                  </label>
                  <label>{idLanguage ? 'Bahasa jawaban AI' : 'AI response language'}
                    <select value={state.preferences.replyLanguage ?? ''} onChange={event => {
                      const value = event.target.value;
                      updatePreferences({ replyLanguage: isReplyLanguage(value) ? value : undefined });
                    }}>
                      <option value="">{idLanguage ? 'Ikuti bahasa antarmuka' : 'Match interface language'}</option>
                      {Object.entries(replyLanguages).map(([code, { label }]) => <option value={code} key={code} lang={code}>{label}</option>)}
                    </select>
                  </label>
                  <p className="settings-lead">{idLanguage
                    ? 'Berlaku untuk jawaban baru. Panduan luring tersedia dalam Indonesia dan Inggris. Bahasa lain memerlukan model AI yang mendukung.'
                    : 'Applies to new replies. The offline guide supports English and Indonesian. Other languages require a compatible AI model.'}</p>
                </section>}
                {settingsSection === 'memory' && <section>
                  <PersonalMemorySettings language={language} preferences={state.preferences} updatePreferences={updatePreferences} />
                  <OfflineMemorySettings state={state} />
                  <details className="base-memory-details" open><summary>{t(language, 'localMemory')}</summary>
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
