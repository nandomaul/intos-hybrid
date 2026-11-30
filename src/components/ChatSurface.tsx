import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Clock3,
  FileText,
  Image,
  Link,
  MapPin,
  MemoryStick,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatElapsedTime } from '../chatTiming';
import { t } from '../i18n';
import { appleSpring } from '../motion';
import type { AppLanguage, Conversation, ToolId } from '../types';
import { InlineDecision } from './InlineDecision';
import { dateKey, useDecisionTasks } from '../decision/taskStore';
import { JUDGE_SAMPLE_IDS, judgeSampleDescription } from '../decision/judgeSamples';
import { isDemoSession } from '../decision/workspaceStorage';
import './chatSurface.css';

const retiredMessageActions = new Set(['continue-analysis', 'save-memory', 'save-project', 'open-workspace']);

function formatAttachmentSize(size?: number) {
  if (!size) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

interface ChatSurfaceProps {
  conversation: Conversation;
  language: AppLanguage;
  userName: string;
  thinking: boolean;
  testingMode: boolean;
  thinkingLabel: string;
  thinkingSeconds: number;
  activeTool: ToolId;
  scrollToBottomSignal: number;
  focusMessageId?: string;
  onAction: (actionId: string) => void;
  judgeChats: Conversation[];
  onOpenConversation: (conversationId: string) => void;
  bogorSampleId?: string;
  canvas?: ReactNode;
  canvasScrollSignal: number;
  visiblePlanId?: string;
}

export function ChatSurface({
  conversation,
  language,
  userName,
  thinking,
  testingMode,
  thinkingLabel,
  thinkingSeconds,
  activeTool,
  scrollToBottomSignal,
  focusMessageId,
  onAction,
  judgeChats,
  onOpenConversation,
  bogorSampleId,
  canvas,
  canvasScrollSignal,
  visiblePlanId,
}: ChatSurfaceProps) {
  const tasks = useDecisionTasks();
  const cloudTarget = useMemo(() => {
    const endpoint = import.meta.env.VITE_AI_API_URL?.trim();
    if (testingMode || !endpoint) return 'Firebase';
    try { return new URL(endpoint, document.baseURI).host || endpoint; }
    catch { return language === 'id' ? 'endpoint khusus' : 'the custom endpoint'; }
  }, [testingMode,language]);
  const [copyFeedback, setCopyFeedback] = useState<{ id: string; copied: boolean } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const starterPrompts = language === 'id'
    ? ['Cari peluang bisnis di sekitar Bogor', 'Tinjau progres proyek aktif', 'Analisis ide produk baru']
    : ['Find a business opportunity around Bogor', 'Review the current project progress', 'Analyze a new product idea'];

  const anchorRef = useRef<HTMLElement | null>(null);
  const lastMessage = conversation.messages.at(-1);
  const latestUser = useMemo(() => conversation.messages.slice().reverse().find(message => message.role === 'user'), [conversation.messages]);
  const lastUserId = latestUser?.id ?? lastMessage?.id;
  const previous = useRef<{ id: string; user?: string; signal: number; focus?: string } | null>(null);
  const itemToFocus = useRef<HTMLElement | null>(null);
  const lastCanvasScroll = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const prior = previous.current;
    previous.current = { id: conversation.id, user: lastUserId, signal: scrollToBottomSignal, focus: focusMessageId };
    const firstView = prior?.id !== conversation.id;
    const newCanvas = lastCanvasScroll.current !== canvasScrollSignal;
    lastCanvasScroll.current = canvasScrollSignal;
    if (activeTool !== 'ask-anything' && (firstView || newCanvas) && !focusMessageId) {
      element.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (focusMessageId && (firstView || prior?.focus !== focusMessageId) && itemToFocus.current) {
      const target = itemToFocus.current;
      const bounds = target.getBoundingClientRect();
      const viewport = element.getBoundingClientRect();
      const clearance = Number.parseFloat(window.getComputedStyle(element).scrollPaddingTop) || 20;
      const offset = Math.max(clearance, (viewport.height - bounds.height) / 2);
      element.scrollTo({ top: Math.max(0, element.scrollTop + bounds.top - viewport.top - offset), behavior: 'instant' });
      target.focus({ preventScroll: true });
      return;
    }
    if (!firstView && prior.user === lastUserId && prior.signal === scrollToBottomSignal) return;
    if (firstView && !isDemoSession) {
      try {
        const saved = sessionStorage.getItem('intos-hybrid:chat-scroll:'+conversation.id);
        if (saved !== null && Number.isFinite(Number(saved))) {
          element.scrollTo({top:Number(saved),behavior:'instant'});
          return;
        }
      } catch { /* Scrolling works without browser storage. */ }
    }
    const target = anchorRef.current;
    if (target) {
      const clearance = Number.parseFloat(window.getComputedStyle(element).scrollPaddingTop) || 20;
      const top = Math.max(0, element.scrollTop + target.getBoundingClientRect().top - element.getBoundingClientRect().top - clearance);
      element.scrollTo({top,behavior:'instant'});
    } else if (firstView) {
      element.scrollTo({top:0,behavior:'instant'});
    }
  }, [conversation.id, lastUserId, activeTool, canvasScrollSignal, scrollToBottomSignal, focusMessageId]);

  useEffect(() => {
    if (!copyFeedback) return;
    const timer = window.setTimeout(() => setCopyFeedback(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copyFeedback]);

  const copyResponse = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopyFeedback({ id, copied: true });
    } catch {
      setCopyFeedback({ id, copied: false });
    }
  };

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return t(language, 'goodMorning');
    if (hour < 18) return t(language, 'goodAfternoon');
    return t(language, 'goodEvening');
  }, [language]);

  const userById = useMemo(() => new Map(conversation.messages.filter(m => m.role === 'user').map(m => [m.id,m])), [conversation.messages]);
  const empty = conversation.messages.length === 0;
  const showExperimentActions = conversation.mode === 'general' && activeTool === 'ask-anything';
  const inIndonesian = language === 'id';
  const today = dateKey(new Date());
  const dueToday = showExperimentActions && empty ? tasks.tasks.filter(task => task.date === today && !task.done).length : 0;
  const todayLabel = inIndonesian ? `${dueToday} tugas belum selesai` : `${dueToday} ${dueToday === 1 ? 'task' : 'tasks'} due`;

  return (
    <div className={`chat-viewport${empty ? '' : ' has-messages'}`} role="region" aria-label={language === 'id' ? 'Percakapan' : 'Conversation'}>
      <div
        className="chat-scroll"
        ref={scrollRef}
        onScroll={(event) => {
          if (isDemoSession) return;
          try {
            sessionStorage.setItem('intos-hybrid:chat-scroll:' + conversation.id, String(event.currentTarget.scrollTop));
          } catch { /* Scroll position is optional. */ }
        }}
      >
        <div key={conversation.id} className={`chat-inner${canvas ? ' has-canvas' : ''}`}>
          {canvas}
          {empty && !canvas && (
            <section className="empty-chat-state experiment-home">
              <div className="greeting-media" onContextMenu={(event) => event.preventDefault()}>
                <span className="greeting-media-fallback"><Sparkles size={20} /></span>
                <video autoPlay muted loop playsInline preload="metadata" poster={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} aria-hidden="true" onCanPlay={(event) => { const fallback = event.currentTarget.previousElementSibling as HTMLElement | null; if (fallback) fallback.style.opacity = '0'; }}>
                  <source src={`${import.meta.env.BASE_URL}assets/brand/hero-loop.mp4`} type="video/mp4" />
                </video>
              </div>
              <motion.h2 initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={appleSpring}>
                {`${greeting}, ${userName}.`}
              </motion.h2>
              {dueToday > 0 && <button type="button" className="chat-today" onClick={() => onAction('open-tasks')}>
                <span>{t(language, 'today')}</span><span aria-hidden="true">·</span><span>{todayLabel}</span><ArrowRight size={14} aria-hidden="true" />
              </button>}
              <div className="chat-home-start">
                {judgeChats.length > 0 ? (
                  <section className="judge-examples" aria-labelledby="judge-examples-title">
                    <h3 id="judge-examples-title">{inIndonesian ? 'Pilih contoh untuk dicoba' : 'Choose an example to try'}</h3>
                    <div className="starter-prompts">{judgeChats.slice(0, 3).map(chat => (
                      <button className="judge-example" type="button" key={chat.id} onClick={() => onOpenConversation(chat.id)}>
                        <span className="judge-example-number" aria-hidden="true">{JUDGE_SAMPLE_IDS.findIndex(id => id === chat.id) + 1}</span>
                        <span className="judge-example-copy"><strong>{chat.title}</strong><small>{judgeSampleDescription(chat.id, language)}</small></span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    ))}</div>
                  </section>
                ) : (
                  <>
                    <p className="empty-lead">{t(language, 'emptyLead')}</p>
                    {showExperimentActions && <div className="starter-prompts">{starterPrompts.map((prompt, index) => <button type="button" key={prompt} onClick={() => {
                      if (index === 0 && bogorSampleId) onOpenConversation(bogorSampleId);
                      else onAction(`prompt:${prompt}`);
                    }}>
                      <span>{prompt}</span><ArrowRight size={16} aria-hidden="true" />
                    </button>)}</div>}
                  </>
                )}
                {showExperimentActions && !judgeChats.length && (
                  <div className="experiment-home-actions">
                    <button type="button" className="experiment-home-action is-primary" onClick={() => onAction('plan-experiment')}>
                      {inIndonesian ? 'Rancang eksperimen' : 'Plan an experiment'}
                    </button>
                    <button type="button" className="experiment-home-action" onClick={() => onAction('try-experiment-sample')}>
                      {inIndonesian ? 'Coba contoh' : 'Try a sample'}
                    </button>
                    {!isDemoSession && <button type="button" className="experiment-home-action" onClick={() => onAction('open-judge-demo')}>
                      {inIndonesian ? 'Demo untuk juri' : 'Judge demo'}
                    </button>}
                  </div>
                )}
              </div>
            </section>
          )}

          {!empty && (
            <div className="message-list">
              <AnimatePresence initial={false}>
                {conversation.messages.map((message) => {
                  const actions = message.actions?.filter(action => !retiredMessageActions.has(action.id));
                  const messageFeedback = copyFeedback?.id === message.id ? copyFeedback : null;
                  const focusable = message.id === focusMessageId;
                  const lastUser = message.id === lastUserId;
                  return <motion.article
                    className={`message-row ${message.role}`}
                    key={message.id}
                    data-message-id={message.id}
                    tabIndex={focusable ? -1 : undefined}
                    ref={focusable || lastUser ? element => {
                      if (focusable) itemToFocus.current = element;
                      if (lastUser) anchorRef.current = element;
                    } : undefined}
                    initial={{ opacity: 0, scale: 0.995 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={appleSpring}
                  >
                    <div className="message-content-wrap">
                      {message.attachments?.length ? (
                        <div className="message-attachment-grid">
                          {message.attachments.map((attachment) => (
                            <article className={`message-attachment-card type-${attachment.type}`} key={attachment.id}>
                              {attachment.previewUrl ? <img src={attachment.previewUrl} alt={attachment.name} /> : <span className="message-attachment-icon">
                                {attachment.type === 'image' && <Image size={17} />}
                                {attachment.type === 'file' && <FileText size={17} />}
                                {attachment.type === 'link' && <Link size={17} />}
                                {attachment.type === 'memory' && <MemoryStick size={17} />}
                                {attachment.type === 'location' && <MapPin size={17} />}
                              </span>}
                              <div><strong>{attachment.name}</strong><small>{attachment.type === 'location'
                                ? inIndonesian ? `Radius ${attachment.radiusKm ?? 10} km` : `${attachment.radiusKm ?? 10} km radius`
                                : formatAttachmentSize(attachment.size)}</small></div>
                            </article>
                          ))}
                        </div>
                      ) : null}
                      <div className="message-bubble"><p>{message.content}</p></div>
                      {message.role === 'assistant' && <InlineDecision
                        message={message} tasks={tasks} cloudTarget={cloudTarget} planOpen={visiblePlanId === message.id}
                        user={message.replyTo ? userById.get(message.replyTo) : undefined} language={language} thinking={thinking}
                        onAction={onAction} onCopy={() => void copyResponse(message.id, message.content)}
                        copyFeedback={messageFeedback ? (messageFeedback.copied ? 'copied' : 'error') : undefined}
                      />}
                      {Boolean(actions?.length) && (
                        <div className="message-actions">
                          {actions?.map((action) => <motion.button
                            key={action.id}
                            className={action.kind === 'primary' ? 'message-action-primary' : 'message-action-secondary'}
                            onClick={() => onAction(action.id)}
                            whileTap={{ scale: 0.97 }}
                          >
                            {action.label}<ArrowRight size={13} />
                          </motion.button>)}
                        </div>
                      )}
                    </div>
                  </motion.article>;
                })}
              </AnimatePresence>
            </div>
          )}


          <AnimatePresence>
            {thinking && (
              <motion.div className="thinking-row" initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.99 }} transition={appleSpring}>
                <div className="thinking-orb thinking-brand-orb" onContextMenu={(event) => event.preventDefault()}>
                  <span className="thinking-brand-fallback"><Sparkles size={15} /></span>
                  <video autoPlay muted loop playsInline preload="metadata" poster={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} aria-hidden="true" onCanPlay={(event) => { const fallback = event.currentTarget.previousElementSibling as HTMLElement | null; if (fallback) fallback.style.opacity = '0'; }}>
                    <source src={`${import.meta.env.BASE_URL}assets/brand/hero-loop.mp4`} type="video/mp4" />
                  </video>
                </div><div><strong role="status">{thinkingLabel}</strong><span><Clock3 size={13} aria-hidden="true" /> {formatElapsedTime(thinkingSeconds * 1000, language)}</span></div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
