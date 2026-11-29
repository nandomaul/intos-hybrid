import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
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
  Trash2,
} from 'lucide-react';
import { TOOL_GROUPS } from '../data/toolCatalog';
import { groupLabel, t } from '../i18n';
import type { AppLanguage, Conversation, IntelligenceMode, Project } from '../types';

type PanelType = 'library' | 'search' | 'pinned' | null;

type FloatingMenu = {
  kind: 'conversation' | 'project';
  instanceKey: string;
  targetId: string;
  top: number;
  left: number;
};

interface LibraryPanelProps {
  panel: PanelType;
  language: AppLanguage;
  projects: Project[];
  conversations: Conversation[];
  activeConversationId: string;
  onClose: () => void;
  onNewChat: (projectId?: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onTogglePinned: (conversationId: string) => void;
  onArchiveConversation: (conversationId: string) => void;
  onRequestRenameConversation: (conversationId: string) => void;
  onRequestRenameProject: (projectId: string) => void;
  onRequestDeleteConversation: (conversationId: string) => void;
  onRequestClearHistory: () => void;
}

const MODE_ORDER: IntelligenceMode[] = ['general', 'opportunity', 'development', 'workspace', 'system'];

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(1, Math.floor(diff / 60_000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function menuPosition(button: HTMLButtonElement, width: number, height: number) {
  const rect = button.getBoundingClientRect();
  const safeLeft = Math.max(10, Math.min(rect.right - width, window.innerWidth - width - 10));
  const fitsBelow = rect.bottom + 8 + height <= window.innerHeight - 10;
  const top = fitsBelow ? rect.bottom + 8 : Math.max(10, rect.top - height - 8);
  return { top, left: safeLeft };
}

export function LibraryPanel({
  panel,
  language,
  projects,
  conversations,
  activeConversationId,
  onClose,
  onNewChat,
  onSelectConversation,
  onTogglePinned,
  onArchiveConversation,
  onRequestRenameConversation,
  onRequestRenameProject,
  onRequestDeleteConversation,
  onRequestClearHistory,
}: LibraryPanelProps) {
  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId);
  const [query, setQuery] = useState('');
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [expandedHistoryMode, setExpandedHistoryMode] = useState<IntelligenceMode | null>(null);
  const [floatingMenu, setFloatingMenu] = useState<FloatingMenu | null>(null);
  const floatingMenuRef = useRef<HTMLDivElement>(null);

  const visibleConversations = useMemo(
    () => conversations.filter((conversation) => !conversation.archived),
    [conversations],
  );

  const pinned = useMemo(
    () => visibleConversations
      .filter((conversation) => conversation.pinned)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [visibleConversations],
  );

  const recent = useMemo(
    () => [...visibleConversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [visibleConversations],
  );

  const sortedProjects = useMemo(() => {
    const projectSignals = (project: Project) => {
      const projectConversations = project.conversationIds
        .map((id) => visibleConversations.find((item) => item.id === id))
        .filter((conversation): conversation is Conversation => Boolean(conversation));
      return {
        hasPinned: projectConversations.some((conversation) => conversation.pinned),
        latest: Math.max(0, ...projectConversations.map((conversation) => new Date(conversation.updatedAt).getTime())),
      };
    };

    return [...projects].sort((a, b) => {
      const signalA = projectSignals(a);
      const signalB = projectSignals(b);
      if (signalA.hasPinned !== signalB.hasPinned) return signalA.hasPinned ? -1 : 1;
      return signalB.latest - signalA.latest;
    });
  }, [projects, visibleConversations]);

  const searchResults = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return recent;
    return recent.filter((conversation) => {
      const project = projects.find((item) => item.id === conversation.projectId);
      const messageText = conversation.messages.slice(-4).map((message) => message.content).join(' ');
      return `${conversation.title} ${project?.name ?? ''} ${messageText}`.toLowerCase().includes(normalized);
    });
  }, [query, recent, projects]);

  useEffect(() => {
    if (!panel) return;
    setExpandedProjectId(null);
    setExpandedHistoryMode(null);
    setFloatingMenu(null);
  }, [panel]);

  useEffect(() => {
    if (!floatingMenu) return;

    const closeOnOutside = (event: PointerEvent) => {
      if (!floatingMenuRef.current?.contains(event.target as Node)) setFloatingMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFloatingMenu(null);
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

  const toggleProject = (projectId: string) => {
    setExpandedProjectId((current) => current === projectId ? null : projectId);
  };

  const toggleHistoryMode = (mode: IntelligenceMode) => {
    setExpandedHistoryMode((current) => current === mode ? null : mode);
  };

  const closeMenu = () => setFloatingMenu(null);

  const openConversationMenu = (
    event: React.MouseEvent<HTMLButtonElement>,
    conversationId: string,
    instanceKey: string,
  ) => {
    event.stopPropagation();
    const sameMenu = floatingMenu?.kind === 'conversation' && floatingMenu.instanceKey === instanceKey;
    if (sameMenu) {
      closeMenu();
      return;
    }
    const position = menuPosition(event.currentTarget, 178, 176);
    setFloatingMenu({ kind: 'conversation', targetId: conversationId, instanceKey, ...position });
  };

  const openProjectMenu = (
    event: React.MouseEvent<HTMLButtonElement>,
    projectId: string,
    instanceKey: string,
  ) => {
    event.stopPropagation();
    const sameMenu = floatingMenu?.kind === 'project' && floatingMenu.instanceKey === instanceKey;
    if (sameMenu) {
      closeMenu();
      return;
    }
    const position = menuPosition(event.currentTarget, 188, 104);
    setFloatingMenu({ kind: 'project', targetId: projectId, instanceKey, ...position });
  };

  const renderConversation = (conversation: Conversation, instanceKey: string) => {
    const active = conversation.id === activeConversationId;
    const menuOpen = floatingMenu?.kind === 'conversation' && floatingMenu.instanceKey === instanceKey;

    return (
      <div className={`conversation-item ${active ? 'is-active' : ''}`} key={instanceKey}>
        <button
          className="conversation-row"
          onClick={() => {
            onSelectConversation(conversation.id);
            closeMenu();
          }}
        >
          <span className="conversation-row-title">{conversation.title}</span>
          {conversation.pinned && <Pin className="conversation-pin-indicator" size={13} fill="currentColor" />}
          {(conversation.unreadCount ?? 0) > 0 && (
            <span className="conversation-unread">{conversation.unreadCount}</span>
          )}
          <span className="conversation-row-meta">{relativeTime(conversation.updatedAt)}</span>
        </button>

        <button
          className={`conversation-more ${menuOpen ? 'is-open' : ''}`}
          aria-label={`More options for ${conversation.title}`}
          onClick={(event) => openConversationMenu(event, conversation.id, instanceKey)}
        >
          <MoreHorizontal size={15} />
        </button>
      </div>
    );
  };

  const renderHistoryGroups = (items: Conversation[], prefix: string) => (
    <div className="history-base-list">
      {MODE_ORDER.map((mode) => {
        const group = TOOL_GROUPS.find((item) => item.id === mode)!;
        const GroupIcon = group.icon;
        const modeItems = items.filter((conversation) => conversation.mode === mode);
        if (!modeItems.length) return null;

        const expanded = Boolean(query.trim()) || expandedHistoryMode === mode;
        const unread = modeItems.reduce((sum, conversation) => sum + (conversation.unreadCount ?? 0), 0);

        return (
          <section className="history-base-group" key={`${prefix}-${mode}`}>
            <button className="history-base-head" onClick={() => toggleHistoryMode(mode)}>
              <span className="history-base-icon" style={{ '--history-accent': group.accent } as CSSProperties}>
                <GroupIcon size={15} />
              </span>
              <span className="history-base-copy">
                <strong>{groupLabel(mode, language)}</strong>
                <small>{modeItems.length} {language === 'id' ? 'chat lokal' : 'local chats'}</small>
              </span>
              {unread > 0 && <span className="history-base-unread">{unread}</span>}
              {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            </button>

            {expanded && (
              <div className="history-base-conversations">
                {modeItems.map((conversation) => renderConversation(conversation, `${prefix}-${mode}-${conversation.id}`))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );

  const menuPortal = createPortal(
      floatingMenu ? (
        <div
          ref={floatingMenuRef}
          key={`${floatingMenu.kind}-${floatingMenu.instanceKey}`}
          className={`library-floating-menu ${floatingMenu.kind === 'project' ? 'is-project-menu' : ''}`}
          style={{ top: floatingMenu.top, left: floatingMenu.left }}
        >
          {floatingMenu.kind === 'conversation' ? (
            <>
              <button onClick={() => { onRequestRenameConversation(floatingMenu.targetId); closeMenu(); }}>
                <PencilLine size={14} /> {t(language, 'rename')}
              </button>
              <button onClick={() => { onTogglePinned(floatingMenu.targetId); closeMenu(); }}>
                <Pin size={14} /> {conversations.find((item) => item.id === floatingMenu.targetId)?.pinned ? t(language, 'unpin') : t(language, 'pin')}
              </button>
              <button onClick={() => { onArchiveConversation(floatingMenu.targetId); closeMenu(); }}>
                <Archive size={14} /> {t(language, 'archive')}
              </button>
              <button className="is-danger" onClick={() => { onRequestDeleteConversation(floatingMenu.targetId); closeMenu(); }}>
                <Trash2 size={14} /> {t(language, 'delete')}
              </button>
            </>
          ) : (
            <>
              <button onClick={() => { onRequestRenameProject(floatingMenu.targetId); closeMenu(); }}>
                <PencilLine size={14} /> {t(language, 'rename')}
              </button>
              <button onClick={() => { onNewChat(floatingMenu.targetId); closeMenu(); }}>
                <Plus size={14} /> {t(language, 'newSubchat')}
              </button>
            </>
          )}
        </div>
      ) : null,
    document.body,
  );

  return (
    <aside
      className={`library-panel ${panel ? 'is-open' : ''}`}
      aria-hidden={!panel}
    >
      <header className="panel-header">
        <div>
          <span className="eyebrow">Intelligence OS</span>
          <h2>{panel === 'search' ? t(language, 'search') : panel === 'pinned' ? t(language, 'pinned') : t(language, 'workspace')}</h2>
        </div>
        <button className="icon-button" onClick={onClose} aria-label="Close panel"><PanelLeftClose size={18} /></button>
      </header>

      <button className="new-chat-button" onClick={() => onNewChat()}>
        <Plus size={17} />
        {t(language, 'newChat')}
      </button>

      {(panel === 'search' || panel === 'library') && (
        <label className="panel-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t(language, 'searchConversations')}
            autoFocus={panel === 'search'}
          />
          {query && <button aria-label="Clear search" onClick={() => setQuery('')}>×</button>}
        </label>
      )}

      <div className="panel-scroll" onScroll={closeMenu}>
        {panel === 'library' && !query && (
          <>
            <section className="panel-section project-section">
              <div className="section-label-row">
                <span>{t(language, 'projects')}</span>
                <button aria-label="Create a project chat" onClick={() => onNewChat()}><Plus size={14} /></button>
              </div>

              <div className="project-list">
                {sortedProjects.map((project) => {
                  const expanded = expandedProjectId === project.id;
                  const instanceKey = `project-${project.id}`;
                  const projectMenuOpen = floatingMenu?.kind === 'project' && floatingMenu.instanceKey === instanceKey;
                  const projectConversations = project.conversationIds
                    .map((id) => visibleConversations.find((conversation) => conversation.id === id))
                    .filter((conversation): conversation is Conversation => Boolean(conversation))
                    .sort((a, b) => a.pinned !== b.pinned ? (a.pinned ? -1 : 1) : b.updatedAt.localeCompare(a.updatedAt));
                  const projectUnread = projectConversations.reduce((sum, conversation) => sum + (conversation.unreadCount ?? 0), 0);

                  return (
                    <div className={`project-group ${expanded ? 'is-expanded' : ''}`} key={project.id}>
                      <div className="project-row-wrap">
                        <button className="project-row" onClick={() => toggleProject(project.id)}>
                          <span className="project-icon" style={{ '--project-accent': project.accent } as CSSProperties}><Folder size={15} /></span>
                          <span className="project-name">{project.name}</span>
                          {projectUnread > 0 ? <span className="project-unread">{projectUnread}</span> : <span className="project-count">{projectConversations.length}</span>}
                          {expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>
                        <button
                          className={`project-more ${projectMenuOpen ? 'is-open' : ''}`}
                          onClick={(event) => openProjectMenu(event, project.id, instanceKey)}
                          aria-label={`More options for ${project.name}`}
                        >
                          <MoreHorizontal size={15} />
                        </button>
                      </div>

                      {expanded && (
                        <div className="project-conversations">
                          {projectConversations.map((conversation) => renderConversation(conversation, `project-chat-${project.id}-${conversation.id}`))}
                          <button className="subchat-button" onClick={() => onNewChat(project.id)}><Plus size={13} /> {t(language, 'newSubchat')}</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="panel-section pinned-section">
              <div className="section-label-row"><span>{t(language, 'pinned')}</span></div>
              <div className="conversation-list">
                {pinned.length
                  ? pinned.map((conversation) => renderConversation(conversation, `pinned-${conversation.id}`))
                  : <p className="empty-panel-copy">{t(language, 'noPinned')}</p>}
              </div>
            </section>

            <section className="panel-section recent-section">
              <div className="section-label-row">
                <span>{t(language, 'recent')}</span>
                <button className="clear-history-button" onClick={onRequestClearHistory}>{t(language, 'clearHistory')}</button>
              </div>
              {renderHistoryGroups(recent.slice(0, 18), 'recent')}
            </section>
          </>
        )}

        {(panel === 'search' || query) && (
          <section className="panel-section panel-section-results">
            <div className="section-label-row">
              <span>{query ? `${searchResults.length} results` : t(language, 'allConversations')}</span>
              <button className="clear-history-button" onClick={onRequestClearHistory}>{t(language, 'clearHistory')}</button>
            </div>
            {searchResults.length
              ? renderHistoryGroups(searchResults, query ? 'search-result' : 'search-all')
              : <p className="empty-panel-copy">{t(language, 'noMatch')}</p>}
          </section>
        )}

        {panel === 'pinned' && (
          <section className="panel-section panel-section-results">
            <div className="section-label-row"><span>{pinned.length} {t(language, 'pinned').toLowerCase()}</span></div>
            {pinned.length
              ? renderHistoryGroups(pinned, 'pinned-panel')
              : <p className="empty-panel-copy">{t(language, 'noPinned')}</p>}
          </section>
        )}
      </div>

      {menuPortal}
    </aside>
  );
}
