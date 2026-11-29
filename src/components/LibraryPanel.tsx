import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  ChevronDown,
  ChevronRight,
  Folder,
  MoreHorizontal,
  PanelLeftClose,
  PencilLine,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { t } from '../i18n';
import { JUDGE_SAMPLE_IDS } from '../decision/judgeSamples';
import type { AppLanguage, Conversation, Project } from '../types';
import './chatHistory.css';

type PanelType = 'library' | 'search' | 'pinned' | null;

type FloatingMenu = {
  kind: 'conversation' | 'project';
  instanceKey: string;
  targetId: string;
  top: number;
  left: number;
  focusFirst: boolean;
};

interface LibraryPanelProps {
  panel: PanelType;
  language: AppLanguage;
  projects: Project[];
  conversations: Conversation[];
  judgeChats: Conversation[];
  activeConversationId: string;
  onClose: () => void;
  onNewChat: (projectId?: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onTogglePinned: (conversationId: string) => void;
  onArchiveConversation: (conversationId: string) => void;
  onRequestRenameConversation: (conversationId: string) => void;
  onRequestRenameProject: (projectId: string) => void;
  onRequestDeleteConversation: (conversationId: string) => void;
  onSaveAsProject?: (conversationId: string) => void;
}

const demoProjectIds = new Set(['project-algorithm-radar', 'project-local-market', 'project-workflow-lab']);

function menuPosition(button: HTMLButtonElement, width: number, height: number) {
  const rect = button.getBoundingClientRect();
  const left = Math.max(10, Math.min(rect.right - width, window.innerWidth - width - 10));
  const fitsBelow = rect.bottom + 8 + height <= window.innerHeight - 10;
  const top = fitsBelow ? rect.bottom + 8 : Math.max(10, rect.top - height - 8);
  return { top, left };
}

export function LibraryPanel({
  panel,
  language,
  projects,
  conversations,
  judgeChats,
  activeConversationId,
  onClose,
  onNewChat,
  onSelectConversation,
  onTogglePinned,
  onArchiveConversation,
  onRequestRenameConversation,
  onRequestRenameProject,
  onRequestDeleteConversation,
  onSaveAsProject,
}: LibraryPanelProps) {
  const [query, setQuery] = useState('');
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [floatingMenu, setFloatingMenu] = useState<FloatingMenu | null>(null);
  const floatingMenuRef = useRef<HTMLDivElement>(null);
  const floatingTrigger = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const indonesian = language === 'id';
  const historyLabel = indonesian ? 'Riwayat chat' : 'Chat history';
  const closeLabel = indonesian ? 'Tutup panel' : 'Close panel';
  const clearSearchLabel = indonesian ? 'Kosongkan pencarian' : 'Clear search';
  const noHistory = indonesian ? 'Percakapanmu akan muncul di sini.' : 'Your conversations will appear here.';
  const panelLabel = panel === 'pinned' ? t(language, 'pinned') : panel === 'search' ? t(language, 'search') : historyLabel;
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const searching = Boolean(normalizedQuery);

  // A real message makes a thread part of history, even if it began in a demo conversation.
  const history = useMemo(() => conversations
    .filter(conversation => !conversation.archived && conversation.messages.some(message => message.role === 'user'))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [conversations]);

  const pinned = useMemo(() => history.filter(conversation => conversation.pinned), [history]);
  const sampleIds = new Set(judgeChats.map(chat => chat.id));
  const unpinnedSamples = judgeChats.filter(chat => !chat.pinned);
  const recent = history.filter(conversation => !conversation.pinned && !sampleIds.has(conversation.id));
  const userProjects = projects.filter(project => !demoProjectIds.has(project.id));

  const results = useMemo(() => {
    const source = panel === 'pinned' ? pinned : history;
    if (!normalizedQuery) return source;
    const projectNames = new Map(projects.map(project => [project.id, project.name]));
    const matches = (text: string) => text.toLocaleLowerCase().includes(normalizedQuery);
    return source.filter(conversation =>
      matches(conversation.title) ||
      (conversation.projectId && matches(projectNames.get(conversation.projectId) ?? '')) ||
      conversation.messages.some(message => matches(message.content)),
    );
  }, [history, normalizedQuery, panel, pinned, projects]);

  useEffect(() => {
    setFloatingMenu(null);
    setExpandedProjectId(null);
    setQuery('');
  }, [panel]);

  useLayoutEffect(() => {
    if (panel === 'search') searchInput.current?.focus({ preventScroll: true });
  }, [panel]);

  useLayoutEffect(() => {
    if (floatingMenu?.focusFirst) {
      floatingMenuRef.current?.querySelector('button')?.focus({ preventScroll: true });
    }
  }, [floatingMenu]);

  useEffect(() => {
    if (!floatingMenu) return;

    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!floatingMenuRef.current?.contains(target) && !floatingTrigger.current?.contains(target)) setFloatingMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setFloatingMenu(null);
      floatingTrigger.current?.focus({ preventScroll: true });
    };
    const closeOnViewportChange = () => setFloatingMenu(null);

    document.addEventListener('pointerdown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', closeOnViewportChange);
    window.addEventListener('scroll', closeOnViewportChange, true);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', closeOnViewportChange);
      window.removeEventListener('scroll', closeOnViewportChange, true);
    };
  }, [floatingMenu]);

  const toggleMenu = (
    event: MouseEvent<HTMLButtonElement>,
    kind: FloatingMenu['kind'],
    targetId: string,
    instanceKey: string,
    height: number,
  ) => {
    if (floatingMenu?.instanceKey === instanceKey) {
      setFloatingMenu(null);
      return;
    }
    floatingTrigger.current = event.currentTarget;
    setFloatingMenu({
      kind, targetId, instanceKey, focusFirst: event.detail === 0,
      ...menuPosition(event.currentTarget, kind === 'project' ? 188 : 178, height),
    });
  };

  const openOptionsLabel = (title: string) => indonesian ? `Opsi untuk ${title}` : `More options for ${title}`;

  const renderConversation = (conversation: Conversation, prefix: string) => {
    const active = conversation.id === activeConversationId;
    const instanceKey = `${prefix}-${conversation.id}`;
    const menuOpen = floatingMenu?.instanceKey === instanceKey;

    return (
      <div className={`conversation-item ${active ? 'is-active' : ''}`} key={instanceKey} role="listitem">
        <button
          className="conversation-row"
          title={conversation.title}
          aria-current={active ? 'true' : undefined}
          onClick={() => {
            setFloatingMenu(null);
            onSelectConversation(conversation.id);
          }}
        >
          {prefix === 'judge' && <span className="history-sample-number" aria-hidden="true">{JUDGE_SAMPLE_IDS.findIndex(id => id === conversation.id) + 1}</span>}
          <span className="conversation-row-title">{conversation.title}</span>
        </button>

        <button
          className={`conversation-more ${menuOpen ? 'is-open' : ''}`}
          aria-label={openOptionsLabel(conversation.title)}
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? 'library-item-actions' : undefined}
          onClick={event => toggleMenu(event, 'conversation', conversation.id, instanceKey, onSaveAsProject && !conversation.projectId ? 206 : 168)}
        >
          <MoreHorizontal size={16} aria-hidden="true" />
        </button>
      </div>
    );
  };

  const conversationList = (items: Conversation[], prefix: string) => (
    <div className="conversation-list history-threads" role="list">
      {items.map(conversation => renderConversation(conversation, prefix))}
    </div>
  );

  const menuConversation = floatingMenu?.kind === 'conversation'
    ? conversations.find(conversation => conversation.id === floatingMenu.targetId)
    : undefined;

  const chooseAction = (action: () => void) => {
    setFloatingMenu(null);
    action();
  };

  const menuPortal = panel && floatingMenu && createPortal(
    <div
      id="library-item-actions"
      key={floatingMenu.instanceKey}
      ref={floatingMenuRef}
      className={`library-floating-menu ${floatingMenu.kind === 'project' ? 'is-project-menu' : ''}`}
      style={{ top: floatingMenu.top, left: floatingMenu.left }}
    >
      {floatingMenu.kind === 'conversation' ? (
        <>
          <button onClick={() => chooseAction(() => onRequestRenameConversation(floatingMenu.targetId))}>
            <PencilLine size={14} /> {t(language, 'rename')}
          </button>
          <button onClick={() => chooseAction(() => onTogglePinned(floatingMenu.targetId))}>
            <Pin size={14} /> {menuConversation?.pinned ? t(language, 'unpin') : t(language, 'pin')}
          </button>
          {onSaveAsProject && menuConversation && !menuConversation.projectId && (
            <button onClick={() => chooseAction(() => onSaveAsProject(menuConversation.id))}>
              <Sparkles size={14} /> {t(language, 'saveProject')}
            </button>
          )}
          <button onClick={() => chooseAction(() => onArchiveConversation(floatingMenu.targetId))}>
            <Archive size={14} /> {t(language, 'archive')}
          </button>
          <button className="is-danger" onClick={() => chooseAction(() => onRequestDeleteConversation(floatingMenu.targetId))}>
            <Trash2 size={14} /> {t(language, 'delete')}
          </button>
        </>
      ) : (
        <>
          <button onClick={() => chooseAction(() => onRequestRenameProject(floatingMenu.targetId))}>
            <PencilLine size={14} /> {t(language, 'rename')}
          </button>
          <button onClick={() => chooseAction(() => onNewChat(floatingMenu.targetId))}>
            <Plus size={14} /> {t(language, 'newSubchat')}
          </button>
        </>
      )}
    </div>,
    document.body,
  );

  return (
    <aside
      id="intos-chat-history"
      className={`library-panel chat-history-panel ${panel ? 'is-open' : ''}`}
      aria-hidden={!panel}
      inert={!panel}
      aria-label={panelLabel}
    >
      <header className="panel-header history-header">
        <h2>{panelLabel}</h2>
        <button className="icon-button history-close" onClick={onClose} aria-label={closeLabel} data-history-tip={closeLabel}>
          <PanelLeftClose size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="panel-search history-search" role="search">
        <Search size={16} aria-hidden="true" />
        <input
          ref={searchInput}
          value={query}
          onChange={event => setQuery(event.target.value)}
          aria-label={t(language, 'searchConversations')}
          placeholder={t(language, 'searchConversations')}
          onKeyDown={event => {
            if (event.key !== 'Escape') return;
            if (query) setQuery('');
            else onClose();
          }}
        />
        {query && <button type="button" aria-label={clearSearchLabel} onClick={() => {
          setQuery('');
          searchInput.current?.focus({ preventScroll: true });
        }}><X size={14} aria-hidden="true" /></button>}
      </div>

      <div className="panel-scroll history-scroll" onScroll={() => setFloatingMenu(null)}>
        {panel === 'library' && !searching && (
          <>
            {unpinnedSamples.length > 0 && (
              <section className="history-section">
                <h3>{indonesian ? 'Contoh untuk juri' : 'Judge examples'}</h3>
                {conversationList(unpinnedSamples, 'judge')}
              </section>
            )}
            {pinned.length > 0 && (
              <section className="history-section">
                <h3>{t(language, 'pinned')}</h3>
                {conversationList(pinned, 'pinned')}
              </section>
            )}

            {userProjects.length > 0 && (
              <section className="history-section">
                <h3>{t(language, 'projects')}</h3>
                <div className="history-project-list">
                  {userProjects.map(project => {
                    const expanded = expandedProjectId === project.id;
                    const instanceKey = `project-${project.id}`;
                    const projectMenuOpen = floatingMenu?.instanceKey === instanceKey;
                    const projectChats = history.filter(conversation => conversation.projectId === project.id);
                    return (
                      <div key={project.id} className="history-project">
                        <div className={`conversation-item ${expanded ? 'history-project-expanded' : ''}`}>
                          <button
                            className="conversation-row"
                            aria-expanded={expanded}
                            onClick={() => setExpandedProjectId(expanded ? null : project.id)}
                          >
                            <Folder size={16} aria-hidden="true" />
                            <span className="conversation-row-title">{project.name}</span>
                            {expanded ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
                          </button>
                          <button
                            className={`conversation-more ${projectMenuOpen ? 'is-open' : ''}`}
                            aria-label={openOptionsLabel(project.name)}
                            aria-expanded={projectMenuOpen}
                            aria-controls={projectMenuOpen ? 'library-item-actions' : undefined}
                            onClick={event => toggleMenu(event, 'project', project.id, instanceKey, 92)}
                          ><MoreHorizontal size={16} aria-hidden="true" /></button>
                        </div>
                        {expanded && (
                          <div className="history-project-contents">
                            {conversationList(projectChats, instanceKey)}
                            <button className="subchat-button" onClick={() => onNewChat(project.id)}>
                              <Plus size={14} aria-hidden="true" /> {t(language, 'newSubchat')}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {(recent.length > 0 || (pinned.length === 0 && !judgeChats.length)) && <section className="history-section">
              <h3>{t(language, 'recent')}</h3>
              {recent.length > 0 ? conversationList(recent, 'recent') : <p className="history-empty">{noHistory}</p>}
            </section>}
          </>
        )}

        {(panel === 'search' || (panel === 'library' && searching)) && (
          <section className="history-section" aria-label={searching ? (indonesian ? 'Hasil pencarian' : 'Search results') : t(language, 'allConversations')}>
            {results.length > 0 ? conversationList(results, 'search') :
              <p className="history-empty">{searching ? t(language, 'noMatch') : noHistory}</p>}
          </section>
        )}

        {panel === 'pinned' && (
          <section className="history-section">
            {results.length > 0 ? conversationList(results, 'pinned-panel') :
              <p className="history-empty">{t(language, searching ? 'noMatch' : 'noPinned')}</p>}
          </section>
        )}
      </div>

      {menuPortal}
    </aside>
  );
}
