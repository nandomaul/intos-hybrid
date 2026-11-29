import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  ChevronRight,
  Compass,
  CircleHelp,
  CreditCard,
  Database,
  Languages,
  LogOut,
  Menu,
  Moon,
  Pin,
  Plus,
  Search,
  Palette,
  Settings,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { ChatSurface } from './components/ChatSurface';
import { Composer } from './components/Composer';
import { ExploreOverlay } from './components/ExploreOverlay';
import type { ExperimentEntry } from './components/ExperimentDraftEditor';
import { FluidDialog, type FluidDialogState } from './components/FluidDialog';
import { FullView } from './components/FullView';
import { IconRail } from './components/IconRail';
import { LibraryPanel } from './components/LibraryPanel';
import { t } from './i18n';
import { appleSpring, popSpring } from './motion';
import { buildAppPath, parseAppPath, type QuestRouteTab } from './routing';
import { useIntelligenceStore } from './hooks/useIntelligenceStore';
import { saveSelectedQuestDraft } from './quest/service';
import { generateReply } from './services/ai';
import type { AttachmentItem, ChatMessage, ToolId } from './types';
import './styles.css';
import './fluidMotion.css';
import './v26.css';

type PanelType = 'library' | 'search' | 'pinned' | null;
type SettingsSection = 'account' | 'appearance' | 'language' | 'memory' | 'integrations';

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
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
    toggleCanvas,
    togglePinned,
    renameConversation,
    renameProject,
    archiveConversation,
    deleteConversation,
    clearConversationHistory,
    createProjectFromActive,
    updatePreferences,
    resetPrototype,
  } = useIntelligenceStore();

  const language = state.preferences.language;
  const [panel, setPanel] = useState<PanelType>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('account');
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [thinking, setThinking] = useState(false);
  const [thinkingLabel, setThinkingLabel] = useState(t(language, 'thinking'));
  const [thinkingSeconds, setThinkingSeconds] = useState(0);
  const [toast, setToastState] = useState<ToastState | null>(null);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [fullViewTool, setFullViewTool] = useState<ToolId | null>(null);
  const [fullViewSubView, setFullViewSubView] = useState<QuestRouteTab | null>(null);
  const [experimentEntry, setExperimentEntry] = useState<ExperimentEntry>();
  const [routingReady, setRoutingReady] = useState(false);
  const [scrollToBottomSignal, setScrollToBottomSignal] = useState(0);
  const [dialog, setDialog] = useState<FluidDialogState | null>(null);
  const requestRef = useRef(0);
  const stateRef = useRef(state);

  const setToast = (message: string, actionLabel?: string, onAction?: () => void) => setToastState({ message, actionLabel, onAction });

  const initials = useMemo(
    () => state.preferences.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    [state.preferences.name],
  );

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    let frame = 0;
    const applyLocation = () => {
      const snapshot = stateRef.current;
      const route = parseAppPath(window.location.pathname, snapshot);
      navigateTo(route.mode, route.toolId, route.conversationId);
      setFullViewTool(route.fullView ? route.toolId : null);
      setFullViewSubView(route.subView);
      setExperimentEntry(undefined);
      setExploreOpen(false);
      setPanel(null);
      setProfileOpen(false);

      const targetConversation = snapshot.conversations.find((conversation) => conversation.id === route.conversationId)
        ?? snapshot.conversations.find((conversation) => conversation.mode === route.mode && !conversation.archived);
      if (targetConversation) {
        const canonicalPath = buildAppPath(snapshot, targetConversation, route.fullView ? route.toolId : null, route.subView);
        if (window.location.pathname !== canonicalPath) window.history.replaceState({ intos: true }, '', canonicalPath);
      }
    };

    applyLocation();
    frame = window.requestAnimationFrame(() => setRoutingReady(true));
    window.addEventListener('popstate', applyLocation);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('popstate', applyLocation);
    };
  }, [navigateTo]);

  useEffect(() => {
    if (!routingReady || !activeConversation) return;
    const nextPath = buildAppPath(state, activeConversation, fullViewTool, fullViewSubView);
    if (window.location.pathname === nextPath) return;
    window.history.pushState({ intos: true }, '', nextPath);
  }, [activeConversation, fullViewSubView, fullViewTool, routingReady, state]);

  useEffect(() => {
    if (!thinking) {
      setThinkingSeconds(0);
      setThinkingLabel(t(language, 'thinking'));
      return;
    }
    const interval = window.setInterval(() => setThinkingSeconds((current) => current + 1), 1000);
    const stageOne = window.setTimeout(() => setThinkingLabel(t(language, 'readingContext')), 900);
    const stageTwo = window.setTimeout(() => setThinkingLabel(t(language, 'buildingResponse')), 1900);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(stageOne);
      window.clearTimeout(stageTwo);
    };
  }, [language, thinking]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToastState(null), toast.actionLabel ? 5200 : 2800);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  if (!activeConversation) return null;

  const activeBaseMemory = state.baseMemories[activeConversation.mode];
  const closePanelOnMobile = () => { if (window.matchMedia('(max-width: 900px)').matches) setPanel(null); };
  const requestScrollToBottom = () => setScrollToBottomSignal((current) => current + 1);
  const showFullView = (toolId: ToolId, tab: QuestRouteTab = 'board', entry?: ExperimentEntry) => {
    setFullViewTool(toolId);
    setFullViewSubView(toolId === 'quest-lab' ? tab : null);
    setExperimentEntry(entry);
  };
  const closeFullView = () => {
    setFullViewTool(null);
    setFullViewSubView(null);
    setExperimentEntry(undefined);
  };

  const newChat = (projectId?: string) => {
    createConversation(projectId);
    closePanelOnMobile();
    setProfileOpen(false);
    setAttachments([]);
    closeFullView();
    setExploreOpen(false);
  };

  const sendMessage = async (content: string) => {
    if (thinking) return;
    const conversationId = activeConversation.id;
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    const currentAttachments = attachments;

    addMessage(conversationId, { id: uid('message'), role: 'user', content, createdAt: new Date().toISOString(), attachments: currentAttachments });
    window.requestAnimationFrame(requestScrollToBottom);
    setThinking(true);


    setAttachments([]);
    const text = await generateReply({ message: content, mode: activeConversation.mode, projectName: activeProject?.name, attachments: currentAttachments, language, testingMode: state.preferences.testingMode });
    if (requestRef.current !== requestId) return;

    const isQuestIntent = /\bquest\b|eksperimen|tahap 5|lima posisi|5 posisi|algorithm/i.test(content);
    const assistantMessage: ChatMessage = {
      id: uid('message'),
      role: 'assistant',
      content: text,
      createdAt: new Date().toISOString(),
      actions: isQuestIntent
        ? [
            { id: 'open-quest-lab', label: language === 'id' ? 'Buka Algorithm Quest' : 'Open Algorithm Quest', kind: 'primary' },
            { id: 'save-quest-draft', label: language === 'id' ? 'Simpan draft Quest' : 'Save Quest draft', kind: 'secondary' },
          ]
        : activeConversation.mode === 'general'
          ? [
              { id: 'save-project', label: language === 'id' ? 'Simpan sebagai proyek' : 'Save as project', kind: 'primary' },
              { id: 'open-workspace', label: language === 'id' ? 'Buka workspace' : 'Open workspace', kind: 'secondary' },
            ]
          : [
              { id: 'continue-analysis', label: language === 'id' ? 'Lanjutkan analisis' : 'Continue analysis', kind: 'primary' },
              { id: 'save-memory', label: language === 'id' ? 'Simpan ke memori' : 'Save to memory', kind: 'secondary' },
            ],
    };

    addMessage(conversationId, assistantMessage);
    setThinking(false);
  };

  const stopResponse = () => {
    requestRef.current += 1;
    setThinking(false);
    setThinkingLabel(t(language, 'stopped'));
    setToast(language === 'id' ? 'Respons dihentikan.' : 'Response stopped.');
  };

  const openExperiment = (entry: ExperimentEntry) => {
    setTool('quest-lab');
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
    if (actionId.startsWith('prompt:')) { void sendMessage(actionId.replace('prompt:', '')); return; }
    if (actionId === 'open-quest-lab') {
      setTool('quest-lab');
      showFullView('quest-lab');
      setToast(language === 'id' ? 'Algorithm Quest dibuka pada memori Opportunity.' : 'Algorithm Quest opened inside Opportunity memory.');
      return;
    }
    if (actionId === 'save-quest-draft') { void saveQuestDraft(); return; }
    if (actionId === 'plan-experiment') { openExperiment('blank'); return; }
    if (actionId === 'try-experiment-sample') { openExperiment('sample'); return; }
    if (actionId === 'save-project') { setProjectName(activeConversation.title); setProjectDialogOpen(true); return; }
    if (actionId === 'open-workspace' || actionId === 'review-ui') { setMode('workspace'); setToast(language === 'id' ? 'Memori Workspace dipulihkan.' : 'Workspace memory restored.'); return; }
    if (actionId === 'analyze-target' || actionId === 'update-1') { setMode('opportunity'); setToast(language === 'id' ? 'Memori Opportunity dipulihkan.' : 'Opportunity memory restored.'); return; }
    if (actionId === 'update-3') { setMode('system'); setToast(language === 'id' ? 'Memori System dipulihkan.' : 'System memory restored.'); return; }
    if (actionId === 'open-memory' || actionId === 'save-memory' || actionId === 'update-2') { setProjectDialogOpen(true); return; }
    if (actionId === 'build-approach' || actionId === 'continue-analysis') { void sendMessage(language === 'id' ? 'Lanjutkan analisis ini dan berikan langkah berikutnya yang paling jelas.' : 'Continue this analysis and give me the clearest next action.'); return; }
    setToast(language === 'id' ? 'Aksi terhubung ke percakapan aktif.' : 'Action connected to the active conversation.');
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

  const requestRenameConversation = useCallback((conversationId: string) => {
    const conversation = state.conversations.find((item) => item.id === conversationId);
    if (!conversation) return;
    setDialog({
      type: 'prompt',
      title: t(language, 'renameConversation'),
      body: language === 'id' ? 'Nama baru akan tersimpan lokal dan langsung muncul di history.' : 'The new name is stored locally and appears immediately in history.',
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

  const requestClearHistory = useCallback(() => {
    setDialog({
      type: 'confirm', title: t(language, 'confirmClearTitle'), body: t(language, 'confirmClearBody'), danger: true,
      confirmLabel: t(language, 'confirmClear'), onConfirm: clearConversationHistory,
    });
  }, [clearConversationHistory, language]);

  const requestReset = () => setDialog({
    type: 'confirm', title: t(language, 'confirmResetTitle'), body: t(language, 'confirmResetBody'), danger: true,
    confirmLabel: t(language, 'confirmReset'), onConfirm: () => { resetPrototype(); setSettingsOpen(false); },
  });

  const goHome = () => {
    setExploreOpen(false);
    setPanel(null);
    setProfileOpen(false);
    closeFullView();
    setMode('general');
    setTool('ask-anything');
  };

  return (
    <div className={`app-shell ${panel ? 'panel-open' : ''} ${fullViewTool ? 'full-view-active' : ''} ${state.preferences.compactMode ? 'compact-mode' : ''}`} lang={language}>
      <IconRail
        activePanel={panel}
        exploreActive={exploreOpen}
        onPanelChange={(next) => { setExploreOpen(false); setPanel(next); setProfileOpen(false); }}
        onHome={goHome}
        onExplore={() => { setExploreOpen((current) => !current); setPanel(null); setProfileOpen(false); }}
        onNewChat={() => newChat()}
        onProfile={() => { setExploreOpen(false); setPanel(null); setProfileOpen((current) => !current); }}
        userInitials={initials}
      />

      <LibraryPanel
        panel={panel}
        language={language}
        projects={state.projects}
        conversations={state.conversations}
        activeConversationId={activeConversation.id}
        onClose={() => setPanel(null)}
        onNewChat={newChat}
        onSelectConversation={(id) => { selectConversation(id); closePanelOnMobile(); setAttachments([]); closeFullView(); }}
        onTogglePinned={togglePinned}
        onArchiveConversation={archiveConversation}
        onRequestRenameConversation={requestRenameConversation}
        onRequestRenameProject={requestRenameProject}
        onRequestDeleteConversation={requestDeleteConversation}
        onRequestClearHistory={requestClearHistory}
      />

      <main className="main-stage">
        <header className="mobile-topbar">
          <motion.button className="icon-button" onClick={() => setPanel('library')} aria-label="Open navigation" whileTap={{ scale: .84 }}><Menu size={20} /></motion.button>
          <button type="button" className="mobile-brand" onClick={goHome} aria-label="Intelligence OS home"><span className="mobile-brand-fallback"><Sparkles size={16} /></span><img src={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} alt="" onLoad={(event) => { const fallback = event.currentTarget.previousElementSibling as HTMLElement | null; if (fallback) fallback.style.opacity = '0'; }} onError={(event) => { event.currentTarget.style.display = 'none'; }} /><strong>Intelligence</strong></button>
          <motion.button className="mobile-avatar" onClick={() => setProfileOpen((current) => !current)} whileTap={{ scale: .88 }}><span>{initials}</span><img src={`${import.meta.env.BASE_URL}assets/profile/avatar.png`} alt="Profile" onError={(event) => { event.currentTarget.style.display = 'none'; }} /></motion.button>
        </header>

        <nav className="mobile-quick-nav" aria-label={language === 'id' ? 'Akses cepat' : 'Quick access'}>
          <button type="button" onClick={() => newChat()} aria-label={t(language, 'newChat')}><Plus size={17} /><span>{language === 'id' ? 'Baru' : 'New'}</span></button>
          <button type="button" className={panel === 'search' ? 'is-active' : ''} onClick={() => { setExploreOpen(false); setPanel(panel === 'search' ? null : 'search'); setProfileOpen(false); }} aria-label={t(language, 'search')}><Search size={17} /><span>{t(language, 'search')}</span></button>
          <button type="button" className={panel === 'pinned' ? 'is-active' : ''} onClick={() => { setExploreOpen(false); setPanel(panel === 'pinned' ? null : 'pinned'); setProfileOpen(false); }} aria-label={t(language, 'pinned')}><Pin size={17} /><span>{t(language, 'pinned')}</span></button>
          <button type="button" className={exploreOpen ? 'is-active' : ''} onClick={() => { setExploreOpen((current) => !current); setPanel(null); setProfileOpen(false); }} aria-label="Explore"><Compass size={17} /><span>Explore</span></button>
        </nav>

        {fullViewTool ? (
          <FullView
            key={`full-${activeConversation.id}`}
            activeTool={fullViewTool}
            project={activeProject}
            conversation={activeConversation}
            language={language}
            userName={state.preferences.name}
            thinking={thinking}
            testingMode={state.preferences.testingMode}
            questTab={fullViewTool === 'quest-lab' ? (fullViewSubView ?? 'board') : undefined}
            experimentEntry={experimentEntry}
            onQuestTabChange={setFullViewSubView}
            onBack={experimentEntry === 'blank' || experimentEntry === 'sample' ? goHome : closeFullView}
            onToolChange={(toolId) => { setTool(toolId); showFullView(toolId); }}
            onSend={(message) => void sendMessage(message)}
          />
        ) : (
          <div className="chat-mode-stage" key={`chat-${activeConversation.id}`}>
              <ChatSurface
                conversation={activeConversation}
                project={activeProject}
                baseMemory={activeBaseMemory}
                language={language}
                userName={state.preferences.name}
                thinking={thinking}
                testingMode={state.preferences.testingMode}
                thinkingLabel={thinkingLabel}
                thinkingSeconds={thinkingSeconds}
                canvasExpanded={state.canvasExpanded}
                activeTool={activeConversation.activeTool}
                onToggleCanvas={toggleCanvas}
                onOpenFullView={showFullView}
                onAction={handleAction}
                onSaveAsProject={() => { setProjectName(activeConversation.title); setProjectDialogOpen(true); }}
                onTogglePinned={() => togglePinned(activeConversation.id)}
                onArchive={() => archiveConversation(activeConversation.id)}
                onRequestRename={() => requestRenameConversation(activeConversation.id)}
                onRequestDelete={() => requestDeleteConversation(activeConversation.id)}
                scrollToBottomSignal={scrollToBottomSignal}
              />
              <Composer
                language={language}
                mode={activeConversation.mode}
                activeTool={activeConversation.activeTool}
                projectName={activeProject?.name}
                attachments={attachments}
                thinking={thinking}
                dismissSignal={`${activeConversation.id}:${panel ?? 'none'}:${exploreOpen ? 'explore' : 'idle'}:${fullViewTool ?? 'chat'}`}
                onToolChange={(toolId) => {
                  setExploreOpen(false);
                  setTool(toolId);
                }}
                onAttachmentsChange={setAttachments}
                onSend={(message) => void sendMessage(message)}
                onStop={stopResponse}
                onOpenFullView={(toolId) => {
                  setExploreOpen(false);
                  showFullView(toolId);
                }}
                onRequestScrollToBottom={requestScrollToBottom}
              />
          </div>
        )}
      </main>

      <AnimatePresence>
        {exploreOpen && <ExploreOverlay language={language} onClose={() => setExploreOpen(false)} onOpenTool={(toolId, fullView = false) => { setTool(toolId); setExploreOpen(false); if (fullView) showFullView(toolId); }} />}
      </AnimatePresence>

      <AnimatePresence>{panel && <motion.button className="mobile-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPanel(null)} aria-label="Close navigation" />}</AnimatePresence>

      <AnimatePresence>
        {profileOpen && (
          <motion.div className="profile-popover" initial={{ opacity: 0, y: 10, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 7, scale: .985 }} transition={popSpring}>
            <div className="profile-summary"><span className="profile-avatar-large"><span>{initials}</span><img src={`${import.meta.env.BASE_URL}assets/profile/avatar.png`} alt="Profile" onError={(event) => { event.currentTarget.style.display = 'none'; }} /></span><div><strong>{state.preferences.name}</strong><span>{state.preferences.plan} workspace</span></div><ChevronRight size={16} /></div>
            <div className="profile-menu-list">
              <button onClick={() => openSettings('account')}><UserRound size={16} /><span>{t(language, 'profile')}</span></button>
              <button onClick={() => openSettings('appearance')}><Palette size={16} /><span>{t(language, 'appearance')}</span></button>
              <button onClick={() => openSettings('language')}><Languages size={16} /><span>{t(language, 'language')}</span></button>
              <button onClick={() => openSettings('memory')}><Database size={16} /><span>{t(language, 'memory')}</span></button>
              <button onClick={() => setToast(language === 'id' ? 'Billing masih berupa gimmick lokal.' : 'Billing is still a local prototype.')}><CreditCard size={16} /><span>{t(language, 'upgrade')}</span></button>
              <button onClick={() => openSettings('integrations')}><Settings size={16} /><span>{t(language, 'settings')}</span></button>
              <button onClick={() => setToast(language === 'id' ? 'Pusat bantuan prototipe dibuka.' : 'Prototype help center opened.')}><CircleHelp size={16} /><span>{t(language, 'help')}</span></button>
            </div>
            <button className="profile-logout" onClick={() => setToast(language === 'id' ? 'Logout dinonaktifkan di prototipe lokal.' : 'Logout is disabled in the local prototype.')}><LogOut size={16} /> {t(language, 'logout')}</button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {projectDialogOpen && (
          <motion.div className="modal-layer" role="presentation" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={() => setProjectDialogOpen(false)}>
            <motion.section className="modal-card project-modal" role="dialog" aria-modal="true" initial={{ opacity: 0, y: 18, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .985 }} transition={appleSpring} onMouseDown={(event) => event.stopPropagation()}>
              <header className="modal-header"><div><span className="eyebrow">{activeProject ? t(language, 'projectMemoryAction') : t(language, 'saveProject')}</span><h2>{activeProject?.name ?? (language === 'id' ? 'Simpan percakapan ini' : 'Save this conversation')}</h2></div><motion.button className="icon-button" onClick={() => setProjectDialogOpen(false)} aria-label="Close dialog" whileTap={{ scale: .84 }}><X size={18} /></motion.button></header>
              {activeProject ? <div className="memory-detail-grid"><article><span>Goal</span><p>{activeProject.memory.goal}</p></article><article><span>Current focus</span><p>{activeProject.memory.currentFocus}</p></article><article><span>Last decision</span><p>{activeProject.memory.lastDecision}</p></article><article><span>Next action</span><p>{activeProject.memory.nextAction}</p></article></div> : <div className="modal-form"><label>{t(language, 'projectName')}<input value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="Algorithm Trend Radar" autoFocus onKeyDown={(event) => { if (event.key === 'Enter') confirmProject(); }} /></label><p>{language === 'id' ? 'Percakapan aktif menjadi diskusi utama. Sub-chat dapat ditambahkan dari panel proyek.' : 'The active conversation becomes the main discussion. Sub-chats can be added from the project panel.'}</p></div>}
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
                  ['integrations', Sparkles, t(language, 'integrations')],
                ] as const).map(([id, Icon, label]) => <button key={id} className={settingsSection === id ? 'is-active' : ''} onClick={() => setSettingsSection(id)}><Icon size={16} /> {label}</button>)}
                <button className="settings-close-desktop" onClick={() => setSettingsOpen(false)}><X size={16} /> {t(language, 'close')}</button>
              </aside>
              <div className="settings-content">
                {settingsSection === 'account' && <section><span className="eyebrow">{t(language, 'account')}</span><h2>{t(language, 'personalDetails')}</h2><p className="settings-lead">{t(language, 'personalLead')}</p><label className="settings-field">{t(language, 'displayName')}<input value={state.preferences.name} onChange={(event) => updatePreferences({ name: event.target.value })} /></label><label className="settings-field">{t(language, 'workspacePlan')}<input value={state.preferences.plan} readOnly /></label></section>}
                {settingsSection === 'appearance' && <section><span className="eyebrow">{t(language, 'appearance')}</span><h2>{t(language, 'cleanDefault')}</h2><p className="settings-lead">Apple-style motion uses soft springs, subtle blur, and reduced-motion support.</p><div className="settings-toggle-row"><div><strong>{t(language, 'compactSpacing')}</strong><span>{t(language, 'compactHelp')}</span></div><button className={`switch ${state.preferences.compactMode ? 'is-on' : ''}`} onClick={() => updatePreferences({ compactMode: !state.preferences.compactMode })}><span /></button></div></section>}
                {settingsSection === 'language' && <section><span className="eyebrow">{t(language, 'language')}</span><h2>{t(language, 'chooseLanguage')}</h2><p className="settings-lead">{t(language, 'chooseLanguageLead')}</p><div className="language-choice"><motion.button className={language === 'en' ? 'is-active' : ''} onClick={() => updatePreferences({ language: 'en' })} whileTap={{ scale: .97 }}><strong>{t(language, 'english')}</strong><span>English interface</span></motion.button><motion.button className={language === 'id' ? 'is-active' : ''} onClick={() => updatePreferences({ language: 'id' })} whileTap={{ scale: .97 }}><strong>{t(language, 'indonesian')}</strong><span>Antarmuka Indonesia</span></motion.button></div></section>}
                {settingsSection === 'memory' && <section><span className="eyebrow">{t(language, 'memory')}</span><h2>{t(language, 'localMemory')}</h2><p className="settings-lead">{t(language, 'localMemoryLead')}</p><div className="base-memory-settings">{Object.values(state.baseMemories).map((memory) => <article key={memory.mode}><div><strong>{memory.title}</strong><span>{memory.messageCount} {t(language, 'messages')}</span></div><p>{memory.summary || t(language, 'noContext')}</p></article>)}</div><div className="settings-toggle-row"><div><strong>{t(language, 'projectMemory')}</strong><span>{t(language, 'projectMemoryHelp')}</span></div><button className={`switch ${state.preferences.memoryEnabled ? 'is-on' : ''}`} onClick={() => updatePreferences({ memoryEnabled: !state.preferences.memoryEnabled })}><span /></button></div><button className="danger-button" onClick={requestReset}>{t(language, 'resetData')}</button></section>}
                {settingsSection === 'integrations' && <section><span className="eyebrow">{t(language, 'integrations')}</span><h2>{language === 'id' ? 'Hubungkan intelligence nyata' : 'Connect real intelligence tools'}</h2><p className="settings-lead">{language === 'id' ? 'Mode pengujian offline memungkinkan chat panjang dan terstruktur sebelum endpoint server dipasang.' : 'Offline testing mode enables long structured chat flows before a secure server endpoint is connected.'}</p><div className="settings-toggle-row"><div><strong>{language === 'id' ? 'Mode pengujian offline' : 'Offline testing mode'}</strong><span>{language === 'id' ? 'Balasan dibuat lokal, tanpa API dan tanpa mengirim data keluar browser.' : 'Replies are generated locally without an API or external data transfer.'}</span></div><button className={`switch ${state.preferences.testingMode ? 'is-on' : ''}`} onClick={() => updatePreferences({ testingMode: !state.preferences.testingMode })}><span /></button></div><div className="integration-settings-list"><article><span className="integration-logo"><Sparkles size={18} /></span><div><strong>LLM API</strong><span>VITE_AI_API_URL</span></div><small>{state.preferences.testingMode ? 'Offline test active' : 'Adapter ready'}</small></article><article><span className="integration-logo"><Bell size={18} /></span><div><strong>Automation</strong><span>Scheduled jobs and notifications</span></div><small>Planned</small></article><article><span className="integration-logo"><Database size={18} /></span><div><strong>Supabase</strong><span>Database, auth, and storage</span></div><small>Planned</small></article></div></section>}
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
