import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUp, Check, Copy, Maximize2, MessageSquareMore, Sparkles } from 'lucide-react';
import { getTool, getToolGroup } from '../data/toolCatalog';
import { groupLabel, t, toolLabel } from '../i18n';
import type { AppLanguage, Conversation, Project, ToolId } from '../types';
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
  testingMode: boolean;
  onBack: () => void;
  onToolChange: (toolId: ToolId) => void;
  onSend: (message: string) => void;
  questTab?: AlgorithmTab;
  experimentEntry?: ExperimentEntry;
  onQuestTabChange?: (tab: AlgorithmTab) => void;
}

function timeLabel(value: string, language: AppLanguage) {
  return new Intl.DateTimeFormat(language === 'id' ? 'id-ID' : 'en-US', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

export function FullView({ activeTool, project, conversation, language, userName, thinking, testingMode, onBack, onToolChange, onSend, questTab, experimentEntry, onQuestTabChange }: FullViewProps) {
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const tool = getTool(activeTool);
  const group = getToolGroup(activeTool);
  const experimentOpen = activeTool === 'quest-lab' && questTab === 'experiment';
  const recentMessages = useMemo(() => conversation.messages.slice(-5), [conversation.messages]);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  const submit = () => {
    const trimmed = message.trim();
    if (!trimmed || thinking) return;
    onSend(trimmed);
    setMessage('');
  };

  const copyCurrentLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = window.location.href;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      setCopied(true);
    }
  };

  return (
    <section className="workspace-view-stage">
      <header className="workspace-view-header">
        <button className="workspace-back" onClick={onBack}><ArrowLeft size={17} /><span>{t(language, 'backChat')}</span></button>
        <div className="workspace-view-title workspace-view-title-clean">
          <div>
            <small>{groupLabel(group.id, language)}</small>
            <strong>{toolLabel(tool.id, language)}{project ? ` · ${project.name}` : ''}</strong>
          </div>
        </div>
        <div className="workspace-view-actions">
          <button type="button" className="workspace-copy-link" onClick={() => void copyCurrentLink()}>{copied ? <Check size={14} /> : <Copy size={14} />}<strong>{copied ? (language === 'id' ? 'Tersalin' : 'Copied') : (language === 'id' ? 'Salin link' : 'Copy link')}</strong></button>
          <div className="workspace-view-status"><span /><strong>{testingMode ? (
            <>{experimentOpen && 'Chat · '}{language === 'id' ? 'Tes offline' : 'Offline test'}</>
          ) : t(language, 'chatActive')}</strong></div>
        </div>
      </header>

      <nav className="workspace-file-tabs" aria-label={`${group.label} sub files`}>
        {group.tools.map((item) => {
          const ItemIcon = item.icon;
          return <button key={item.id} className={item.id === activeTool ? 'is-active' : ''} onClick={() => onToolChange(item.id)}><ItemIcon size={15} /><span>{toolLabel(item.id, language)}</span></button>;
        })}
      </nav>

      <div className="workspace-view-layout">
        <main className="workspace-table-stage">
          <div className="workspace-content-heading workspace-content-heading-clean">
            <div><span className="eyebrow">{t(language, 'fullTable')}</span><h1>{toolLabel(tool.id, language)}</h1><p>{tool.description}</p></div>
            <button onClick={onBack}><MessageSquareMore size={15} /> {t(language, 'openChat')}</button>
          </div>

          <div key={activeTool} className="workspace-tool-body">
            <ToolBody toolId={activeTool} project={project} language={language} questTab={questTab} experimentEntry={experimentEntry} onQuestTabChange={onQuestTabChange} onContinue={onBack} />
          </div>
        </main>

        <aside className="workspace-mini-chat">
          <header><div><span>Nando Intelligence</span><strong>{conversation.title}</strong></div><button onClick={onBack} aria-label="Maximize chat"><Maximize2 size={15} /></button></header>
          <div className="workspace-mini-messages">
            {recentMessages.length ? recentMessages.map((item) => (
              <article key={item.id} className={item.role === 'user' ? 'is-user' : 'is-assistant'}>
                <div className="workspace-mini-meta"><span>{item.role === 'user' ? userName : 'NI'}</span><small>{timeLabel(item.createdAt, language)}</small></div>
                {item.attachments?.length ? <div className="workspace-mini-attachments">{item.attachments.map((attachment) => <span key={attachment.id}>{attachment.previewUrl ? <img src={attachment.previewUrl} alt="" /> : null}<b>{attachment.name}</b></span>)}</div> : null}
                <p>{item.content}</p>
              </article>
            )) : <div className="workspace-mini-empty"><Sparkles size={21} /><strong>{language === 'id' ? 'Chat ini tetap terhubung.' : 'This chat stays connected.'}</strong><span>{language === 'id' ? 'Tanyakan apa pun tentang tabel yang terbuka.' : 'Ask anything about the open table.'}</span></div>}
            {thinking && <div className="workspace-mini-thinking"><span className="workspace-thinking-logo"><img src={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} alt="" /></span><span>{t(language, 'thinking')}…</span></div>}
          </div>
          <div className="workspace-mini-composer">
            <textarea rows={2} value={message} placeholder={`${language === 'id' ? 'Tanya tentang' : 'Ask about'} ${toolLabel(tool.id, language).toLowerCase()}…`} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(); } }} />
            <button onClick={submit} disabled={!message.trim() || thinking}><ArrowUp size={16} /></button>
          </div>
        </aside>
      </div>
    </section>
  );
}
