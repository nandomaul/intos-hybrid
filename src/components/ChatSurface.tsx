import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowRight,
  BrainCircuit,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  FileText,
  Image,
  Link,
  MapPin,
  MemoryStick,
  MoreHorizontal,
  PencilLine,
  Pin,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { dailyUpdates } from '../data/seed';
import { t } from '../i18n';
import { appleSpring, popSpring } from '../motion';
import type { AppLanguage, BaseMemory, Conversation, Project, ToolId } from '../types';
import { AdaptiveCanvas } from './AdaptiveCanvas';

function formatAttachmentSize(size?: number) {
  if (!size) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

interface ChatSurfaceProps {
  conversation: Conversation;
  project?: Project;
  baseMemory: BaseMemory;
  language: AppLanguage;
  userName: string;
  thinking: boolean;
  testingMode: boolean;
  thinkingLabel: string;
  thinkingSeconds: number;
  canvasExpanded: boolean;
  activeTool: ToolId;
  scrollToBottomSignal: number;
  onToggleCanvas: () => void;
  onOpenFullView: (toolId: ToolId) => void;
  onAction: (actionId: string) => void;
  onSaveAsProject: () => void;
  onTogglePinned: () => void;
  onArchive: () => void;
  onRequestRename: () => void;
  onRequestDelete: () => void;
}

export function ChatSurface({
  conversation,
  project,
  baseMemory,
  language,
  userName,
  thinking,
  testingMode,
  thinkingLabel,
  thinkingSeconds,
  canvasExpanded,
  activeTool,
  scrollToBottomSignal,
  onToggleCanvas,
  onOpenFullView,
  onAction,
  onSaveAsProject,
  onTogglePinned,
  onArchive,
  onRequestRename,
  onRequestDelete,
}: ChatSurfaceProps) {
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [conversationMenuOpen, setConversationMenuOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const starterPrompts = language === 'id'
    ? ['Cari peluang bisnis di sekitar Bogor', 'Tinjau progres proyek aktif', 'Analisis ide produk baru']
    : ['Find a business opportunity around Bogor', 'Review the current project progress', 'Analyze a new product idea'];

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    const element = scrollRef.current;
    if (!element) return;
    window.requestAnimationFrame(() => element.scrollTo({ top: element.scrollHeight, behavior }));
  };

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const storageKey = `intos-hybrid:chat-scroll:${conversation.id}`;
    const saved = window.sessionStorage.getItem(storageKey);
    const savedPosition = saved === null ? null : Number(saved);
    window.requestAnimationFrame(() => {
      element.scrollTo({
        top: Number.isFinite(savedPosition) && savedPosition !== null ? savedPosition : conversation.messages.length > 0 ? element.scrollHeight : 0,
        behavior: 'auto',
      });
    });
    return () => window.sessionStorage.setItem(storageKey, String(element.scrollTop));
  }, [conversation.id, conversation.messages.length]);

  useEffect(() => {
    if (scrollToBottomSignal > 0) scrollToBottom('smooth');
  }, [scrollToBottomSignal]);

  useEffect(() => {
    const closeMenu = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setConversationMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeMenu);
    return () => document.removeEventListener('pointerdown', closeMenu);
  }, []);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return t(language, 'goodMorning');
    if (hour < 18) return t(language, 'goodAfternoon');
    return t(language, 'goodEvening');
  }, [language]);

  const empty = conversation.messages.length === 0;
  const runAction = (actionId: string) => {
    onAction(actionId);
    scrollToBottom('smooth');
  };
  const experimentShortcuts = conversation.mode === 'general' && activeTool === 'ask-anything' ? (
    <div className="experiment-shortcuts">
      <button type="button" onClick={() => onAction('plan-experiment')}>
        {language === 'id' ? 'Rancang eksperimen' : 'Plan an experiment'}<ArrowRight size={14} />
      </button>
      <button type="button" onClick={() => onAction('try-experiment-sample')}>
        {language === 'id' ? 'Coba contoh' : 'Try a Sample'}<ArrowRight size={14} />
      </button>
    </div>
  ) : null;

  return (
    <div
      className="chat-scroll"
      ref={scrollRef}
      onScroll={(event) => window.sessionStorage.setItem(`intos-hybrid:chat-scroll:${conversation.id}`, String(event.currentTarget.scrollTop))}
    >
      <motion.div
        key={conversation.id}
        className={`chat-inner ${conversation.mode !== 'general' ? 'has-canvas' : ''}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.1, ease: 'easeOut' }}
      >
        <header className="conversation-toolbar">
          <div className="conversation-title-group">
            <span className="conversation-context">{project?.name ?? baseMemory.title}</span>
            <h1>{conversation.title}</h1>
            <span className="base-memory-indicator"><BrainCircuit size={12} /> {baseMemory.messageCount} {t(language, 'messages')}</span>{testingMode && <span className="offline-test-badge">{language === 'id' ? 'Tes offline' : 'Offline test'}</span>}
          </div>
          <div className="conversation-toolbar-actions">
            <motion.button className={`toolbar-button ${conversation.pinned ? 'is-active' : ''}`} onClick={onTogglePinned} whileTap={{ scale: 0.95 }}>
              <Pin size={15} fill={conversation.pinned ? 'currentColor' : 'none'} />
              <span>{conversation.pinned ? t(language, 'pinnedState') : t(language, 'pin')}</span>
            </motion.button>
            <motion.button className="toolbar-button" onClick={onSaveAsProject} whileTap={{ scale: 0.95 }}>
              <Sparkles size={15} /> <span>{project ? t(language, 'projectMemoryAction') : t(language, 'saveProject')}</span>
            </motion.button>
            <div className="conversation-more-wrap" ref={menuRef}>
              <motion.button
                className={`icon-button ${conversationMenuOpen ? 'is-active' : ''}`}
                aria-label="More conversation actions"
                onClick={() => setConversationMenuOpen((current) => !current)}
                whileTap={{ scale: 0.84 }}
              >
                <MoreHorizontal size={18} />
              </motion.button>
              <AnimatePresence>
                {conversationMenuOpen && (
                  <motion.div className="conversation-toolbar-menu" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.985 }} transition={popSpring}>
                    <button onClick={() => { onRequestRename(); setConversationMenuOpen(false); }}><PencilLine size={15} /> {t(language, 'renameConversation')}</button>
                    <button onClick={() => { onTogglePinned(); setConversationMenuOpen(false); }}><Pin size={15} /> {conversation.pinned ? t(language, 'unpin') : t(language, 'pin')}</button>
                    <button onClick={() => { onArchive(); setConversationMenuOpen(false); }}><Archive size={15} /> {t(language, 'archiveConversation')}</button>
                    <button className="is-danger" onClick={() => { onRequestDelete(); setConversationMenuOpen(false); }}><Trash2 size={15} /> {t(language, 'deleteConversation')}</button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {!empty && experimentShortcuts}
        {empty && (
          <section className="empty-chat-state">
            <div className="greeting-media" onContextMenu={(event) => event.preventDefault()}>
              <span className="greeting-media-fallback"><Sparkles size={20} /></span>
              <video autoPlay muted loop playsInline preload="metadata" poster={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} aria-hidden="true" onCanPlay={(event) => { const fallback = event.currentTarget.previousElementSibling as HTMLElement | null; if (fallback) fallback.style.opacity = '0'; }}>
                <source src={`${import.meta.env.BASE_URL}assets/brand/hero-loop.webm`} type="video/webm" />
                <source src={`${import.meta.env.BASE_URL}assets/brand/hero-loop.mp4`} type="video/mp4" />
              </video>
            </div>
            <motion.h2 initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={appleSpring}>{greeting}, {userName}.</motion.h2>
            <div className="daily-highlight-wrap">
              <motion.button className="daily-highlight" onClick={() => setUpdatesOpen((current) => !current)} whileTap={{ scale: 0.985 }}>
                <span>{t(language, 'today')}</span><strong>{dailyUpdates.length} {t(language, 'updatesAttention')}</strong><ChevronRight size={15} />
              </motion.button>
              <AnimatePresence>
                {updatesOpen && (
                  <motion.div className="updates-popover" initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.99 }} transition={popSpring}>
                    <div className="updates-popover-header"><div><span className="eyebrow">{t(language, 'today')}</span><strong>{t(language, 'intelligenceUpdates')}</strong></div><button className="icon-button" onClick={() => setUpdatesOpen(false)} aria-label="Close updates">×</button></div>
                    {dailyUpdates.map((update) => <button key={update.id} className="update-row" onClick={() => runAction(update.id)}><span className={`update-dot ${update.type}`} /><span><strong>{update.title}</strong><small>{update.detail}</small></span><ArrowRight size={14} /></button>)}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <p className="empty-lead">{t(language, 'emptyLead')}</p>
            <div className="starter-prompts">{starterPrompts.map((prompt, index) => <motion.button key={prompt} onClick={() => runAction(`prompt:${prompt}`)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...appleSpring, delay: index * 0.045 }} whileTap={{ scale: 0.98 }}><span>{prompt}</span><ArrowRight size={15} /></motion.button>)}</div>
            {experimentShortcuts}
          </section>
        )}

        {!empty && (
          <div className="message-list">
            <AnimatePresence initial={false}>
              {conversation.messages.map((message) => (
                <motion.article className={`message-row ${message.role}`} key={message.id} initial={{ opacity: 0, scale: 0.995 }} animate={{ opacity: 1, scale: 1 }} transition={appleSpring}>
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
                            <div><strong>{attachment.name}</strong><small>{attachment.type === 'location' ? `${attachment.radiusKm ?? 10} km radius` : formatAttachmentSize(attachment.size) || attachment.type}</small></div>
                          </article>
                        ))}
                      </div>
                    ) : null}
                    <div className="message-bubble"><p>{message.content}</p></div>
                    {message.actions?.length ? <div className="message-actions">{message.actions.map((action) => <motion.button key={action.id} className={action.kind === 'primary' ? 'message-action-primary' : 'message-action-secondary'} onClick={() => runAction(action.id)} whileTap={{ scale: 0.97 }}>{action.label}<ArrowRight size={13} /></motion.button>)}</div> : null}
                    {message.role === 'assistant' && <div className="message-utility-actions"><button aria-label="Copy response" onClick={() => navigator.clipboard?.writeText(message.content)}><Copy size={14} /></button><button aria-label="Mark useful"><Check size={14} /></button><button aria-label="Regenerate response"><RotateCcw size={14} /></button></div>}
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        )}

        <AdaptiveCanvas activeTool={activeTool} expanded={canvasExpanded} project={project} language={language} onToggle={() => { onToggleCanvas(); scrollToBottom('smooth'); }} onOpenFullView={onOpenFullView} />

        <AnimatePresence>
          {thinking && (
            <motion.div className="thinking-row" aria-live="polite" initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.99 }} transition={appleSpring}>
              <div className="thinking-orb thinking-brand-orb" onContextMenu={(event) => event.preventDefault()}>
                <span className="thinking-brand-fallback"><Sparkles size={15} /></span>
                <video autoPlay muted loop playsInline preload="metadata" poster={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} aria-hidden="true" onCanPlay={(event) => { const fallback = event.currentTarget.previousElementSibling as HTMLElement | null; if (fallback) fallback.style.opacity = '0'; }}>
                  <source src={`${import.meta.env.BASE_URL}assets/brand/hero-loop.webm`} type="video/webm" />
                  <source src={`${import.meta.env.BASE_URL}assets/brand/hero-loop.mp4`} type="video/mp4" />
                </video>
              </div><div><strong>{thinkingLabel}</strong><span><Clock3 size={13} /> {thinkingSeconds} sec</span></div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
