import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowUp, ChevronDown, PanelRightClose, PanelRightOpen, Sparkles } from 'lucide-react';
import { getTool, getToolGroup } from '../data/toolCatalog';
import { groupLabel, t, toolLabel } from '../i18n';
import { formatElapsedTime } from '../chatTiming';
import type { AppLanguage, Conversation, IntelligenceMode, Project, ToolId } from '../types';
import type { AlgorithmTab } from './QuestLab';
import type { ExperimentEntry } from './ExperimentDraftEditor';
import { ToolBody } from './AdaptiveCanvas';
import './workspaceView.css';

interface FullViewProps {
  activeTool: ToolId;
  project?: Project;
  conversation: Conversation;
  language: AppLanguage;
  userName: string;
  thinking: boolean;
  thinkingSeconds: number;
  offlineControl?: ReactNode;
  opportunityPlan?: ReactNode;
  onBack: () => void;
  onToolChange: (toolId: ToolId) => void;
  onSend: (message: string) => void;
  onAction?: (actionId: string) => void;
  onViewMessage?: (messageId: string) => void;
  questTab?: AlgorithmTab;
  experimentEntry?: ExperimentEntry;
  onQuestTabChange?: (tab: AlgorithmTab) => void;
}

const primaryTools: Record<IntelligenceMode, readonly ToolId[]> = {
  general: ['new-analysis', 'daily-update', 'search-chat'],
  opportunity: ['opportunity-board', 'quest-lab', 'finance', 'calendar', 'memory'],
  development: ['agent-lab', 'findings', 'evaluation'],
  workspace: ['projects', 'tasks', 'decision-room', 'shared-memory'],
  system: ['data-sources', 'api-ai', 'settings'],
};

function workspaceLabel(tool: ToolId, language: AppLanguage) {
  if (tool === 'quest-lab') return language === 'id' ? 'Eksperimen' : 'Experiments';
  return toolLabel(tool, language);
}

export function FullView({
  activeTool, project, conversation, language, userName, thinking, thinkingSeconds, offlineControl, opportunityPlan,
  onBack, onToolChange, onSend, onAction, onViewMessage, questTab, experimentEntry, onQuestTabChange,
}: FullViewProps) {
  const [message, setMessage] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const moreId = useId();
  const chatId = useId();
  const chatHeadingId = useId();
  const headingId = useId();
  const stage = useRef<HTMLElement>(null);
  const miniScroll = useRef<HTMLDivElement>(null);
  const stickToLatest = useRef(true);
  const moreMenu = useRef<HTMLDivElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const group = getToolGroup(activeTool);
  const isIndonesian = language === 'id';
  const tools = primaryTools[group.id];
  const primary = tools.map(getTool);
  const extras = group.tools.filter((tool) => !tools.includes(tool.id));
  const currentLabel = workspaceLabel(activeTool, language);
  const backLabel = t(language, 'backChat');
  const moreLabel = isIndonesian ? 'Lainnya' : 'More';
  const chatLabel = chatOpen
    ? (isIndonesian ? 'Minimalkan chat' : 'Minimize chat')
    : (isIndonesian ? 'Tampilkan chat' : 'Show chat');
  const ChatIcon = chatOpen ? PanelRightClose : PanelRightOpen;
  const clock = new Intl.DateTimeFormat(isIndonesian ? 'id-ID' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  const lastMessage = conversation.messages.at(-1)?.id;

  useLayoutEffect(() => {
    if ((stage.current?.clientWidth ?? 0) > 900) setChatOpen(true);
  }, []);

  useLayoutEffect(() => {
    const scroll = miniScroll.current;
    if (chatOpen && scroll && stickToLatest.current) scroll.scrollTop = scroll.scrollHeight;
  }, [chatOpen, thinking, lastMessage]);

  useLayoutEffect(() => {
    if (!moreOpen || !moreMenu.current || !moreButton.current) return;
    const menu = moreMenu.current;
    const anchor = moreButton.current.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const gutter = 8;
    const gap = 5;
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    const below = viewportHeight - anchor.bottom - gap - gutter;
    const above = anchor.top - gap - gutter;
    const openBelow = below >= height || below >= above;
    const left = anchor.left + width > viewportWidth - gutter ? anchor.right - width : anchor.left;
    menu.style.left = `${Math.max(gutter, Math.min(left, viewportWidth - width - gutter))}px`;
    menu.style.top = `${openBelow ? anchor.bottom + gap : Math.max(gutter, anchor.top - gap - height)}px`;
    menu.style.maxHeight = `${Math.max(openBelow ? below : above, 0)}px`;
    menu.querySelector('button')?.focus({ preventScroll: true });
  }, [moreOpen]);

  useEffect(() => {
    if (!moreOpen) return;
    const dismissOutside = (event: Event) => {
      if (!(event.target instanceof Node)) return;
      if (!moreMenu.current?.contains(event.target) && !moreButton.current?.contains(event.target)) setMoreOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMoreOpen(false);
      moreButton.current?.focus();
    };
    const dismissOnResize = () => setMoreOpen(false);
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', onEscape);
    window.addEventListener('resize', dismissOnResize);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', onEscape);
      window.removeEventListener('resize', dismissOnResize);
    };
  }, [moreOpen]);

  const submit = () => {
    const trimmed = message.trim();
    if (!trimmed || thinking) return;
    stickToLatest.current = true;
    onSend(trimmed);
    setMessage('');
  };

  const selectTool = (toolId: ToolId, fromMore = false) => {
    setMoreOpen(false);
    if (fromMore) moreButton.current?.focus();
    if (toolId !== activeTool) onToolChange(toolId);
  };

  const backButton = (
    <button type="button" className="workspace-back" onClick={onBack} aria-label={backLabel} title={backLabel}>
      <ArrowLeft size={18} aria-hidden="true" />
    </button>
  );

  return (
    <section className="workspace-view-stage" aria-labelledby={headingId} ref={stage}>
      <header className="workspace-view-header">
        <div className="workspace-view-header-main">
          {!chatOpen && backButton}
          <span>{groupLabel(group.id, language)}</span>
        </div>
        <div className="workspace-view-actions">
          {offlineControl}
          <button
            type="button" className="workspace-chat-toggle" aria-expanded={chatOpen} aria-controls={chatId}
            aria-label={chatLabel} title={chatLabel} onClick={() => setChatOpen((open) => !open)}
          ><ChatIcon size={18} /></button>
        </div>
      </header>

      <nav className="workspace-file-tabs" aria-label={groupLabel(group.id, language)}>
        {primary.map(({ id, icon: Icon }) => (
          <button key={id} type="button" aria-current={id === activeTool ? 'page' : undefined} onClick={() => selectTool(id)}>
            <Icon size={15} /><span>{workspaceLabel(id, language)}</span>
          </button>
        ))}
        {extras.length > 0 && <>
          <button ref={moreButton} type="button" className={extras.some((tool) => tool.id === activeTool) ? 'has-current-tool' : ''}
            aria-expanded={moreOpen} aria-controls={moreOpen ? moreId : undefined} onClick={() => setMoreOpen((open) => !open)}
          >{moreLabel} <ChevronDown size={13} aria-hidden="true" /></button>
          {moreOpen && createPortal(<div id={moreId} className="workspace-more-panel" ref={moreMenu} lang={language} role="group" aria-label={moreLabel}>
            {extras.map(({ id, icon: Icon }) => (
              <button key={id} type="button" aria-current={id === activeTool ? 'page' : undefined} onClick={() => selectTool(id, true)}>
                <Icon size={15} aria-hidden="true" /><span>{workspaceLabel(id, language)}</span>
              </button>
            ))}
          </div>, document.body)}
        </>}
      </nav>

      <div className={`workspace-view-layout${chatOpen ? ' is-chat-open' : ''}`}>
        <div className="workspace-table-stage">
          <div className="workspace-content-heading"><h1 id={headingId}>{currentLabel}</h1></div>
          <div key={activeTool} className="workspace-tool-body">
            {activeTool === 'opportunity-board' && opportunityPlan}
            <ToolBody toolId={activeTool} project={project} language={language} questTab={questTab} experimentEntry={experimentEntry} onQuestTabChange={onQuestTabChange} onContinue={onBack} />
          </div>
        </div>

        <div className="workspace-chat-drawer" inert={!chatOpen}>
          <aside className="workspace-mini-chat" id={chatId} aria-labelledby={chatHeadingId}>
            <header className="workspace-mini-header">
              {chatOpen && backButton}
              <div className="workspace-mini-title">
                <span>{isIndonesian ? 'Chat ruang kerja' : 'Workspace chat'}</span>
                <h2 id={chatHeadingId} title={conversation.title}>{conversation.title}</h2>
              </div>
            </header>
            <div className="workspace-mini-stream">
              <div className="workspace-mini-messages" ref={miniScroll} onScroll={(event) => {
                const scroll = event.currentTarget;
                stickToLatest.current = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 48;
              }}>
                {conversation.messages.map((item) => {
                  const elapsed = item.role === 'assistant' ? formatElapsedTime(item.durationMs, language) : undefined;
                  const sample = item.role === 'assistant' && item.sample;
                  const source = sample ? (isIndonesian ? 'Balasan contoh' : 'Sample reply')
                    : item.decision && (isIndonesian
                      ? { device: 'AI di perangkat', cloud: 'AI daring', local: 'Lokal' }
                      : { device: 'On-device AI', cloud: 'Cloud AI', local: 'Local' })[item.decision.source];
                  return (
                    <article key={item.id} className={item.role === 'user' ? 'is-user' : 'is-assistant'}>
                      <div className="workspace-mini-meta">
                        <span>{item.role === 'user' ? userName : 'INTOS'}</span>
                        <time dateTime={item.createdAt}>{clock.format(new Date(item.createdAt))}</time>
                      </div>
                      {item.attachments?.length ? <div className="workspace-mini-attachments">
                        {item.attachments.map((attachment) => (
                          <span key={attachment.id}>
                            {attachment.previewUrl && <img src={attachment.previewUrl} alt="" />}
                            <b>{attachment.name}</b>
                          </span>
                        ))}
                      </div> : null}
                      <p>{item.content}</p>
                      {(source || elapsed) && <div className="mini-answer-controls">
                        {source && <small className={sample ? 'workspace-mini-sample' : undefined}>{source}</small>}
                        {elapsed && <small>{elapsed}</small>}
                        {onViewMessage && item.decision && item.decision.panel !== 'none' && <button type="button" onClick={() => onViewMessage(item.id)}>
                          {isIndonesian ? 'Lihat jawaban lengkap' : 'View full reply'}
                        </button>}
                        {onAction && item.decision?.panel === 'experiment' && <button type="button" onClick={() => onAction('decision-experiment:' + item.id)}>
                          {isIndonesian ? 'Buat eksperimen' : 'Create experiment'}
                        </button>}
                      </div>}
                    </article>
                  );
                })}
                {conversation.messages.length === 0 && !thinking && <div className="workspace-mini-empty"><Sparkles size={21} /><span>{isIndonesian ? 'Tanyakan sesuatu tentang halaman ini.' : 'Ask a question about this view.'}</span></div>}
                {thinking && <div className="workspace-mini-thinking" role="status"><img src={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} alt="" /><span>{t(language, 'thinking')}…</span><time aria-hidden="true">{formatElapsedTime(thinkingSeconds * 1000, language)}</time></div>}
              </div>
            </div>
            <form className="workspace-mini-composer" onSubmit={(event) => { event.preventDefault(); submit(); }}>
              <textarea rows={2} value={message} aria-label={isIndonesian ? 'Tulis pesan' : 'Write a message'} placeholder={`${isIndonesian ? 'Tanya tentang' : 'Ask about'} ${currentLabel.toLowerCase()}…`}
                onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  submit();
                }}
              />
              <button type="submit" aria-label={isIndonesian ? 'Kirim pesan' : 'Send message'} disabled={!message.trim() || thinking}><ArrowUp size={17} /></button>
            </form>
          </aside>
        </div>
      </div>
    </section>
  );
}
