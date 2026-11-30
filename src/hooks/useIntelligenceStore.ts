import { isReplyLanguage } from '../decision/replyLanguage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_TOOL_BY_MODE, TOOL_BY_ID } from '../data/toolCatalog';
import { initialState } from '../data/seed';
import { importStudioThreads } from '../decision/importThreads';
import { judgeSampleConversations, translateJudgeSamples } from '../decision/judgeSamples';
import { demoLanguage, isDemoSession, workspaceStorage } from '../decision/workspaceStorage';
import type {
  BaseMemory,
  ChatMessage,
  Conversation,
  IntelligenceMode,
  IntelligenceState,
  Project,
  ToolId,
  UserPreferences,
} from '../types';

const STORAGE_KEY = 'intos-hybrid:chat-first-v6';
const MODES: IntelligenceMode[] = ['general', 'opportunity', 'development', 'workspace', 'system'];

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function baseTitle(mode: IntelligenceMode): string {
  return {
    general: 'General System Brand',
    opportunity: 'Opportunity System Brand',
    development: 'Development System Brand',
    workspace: 'Workspace System Brand',
    system: 'System Brand',
  }[mode];
}

function createBlankConversation(
  mode: IntelligenceMode = 'general',
  title = baseTitle(mode),
  activeTool: ToolId = DEFAULT_TOOL_BY_MODE[mode],
  projectId?: string,
): Conversation {
  return {
    id: uid('chat'),
    title,
    projectId,
    pinned: false,
    archived: false,
    unreadCount: 0,
    mode,
    activeTool,
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

function normalizeConversation(conversation: Conversation): Conversation {
  const mode = conversation.mode ?? 'general';
  return {
    ...conversation,
    mode,
    activeTool: conversation.activeTool ?? DEFAULT_TOOL_BY_MODE[mode],
    archived: conversation.archived ?? false,
    unreadCount: conversation.unreadCount ?? 0,
    messages: conversation.messages ?? [],
  };
}

function memoryFromMode(mode: IntelligenceMode, conversations: Conversation[], existing?: BaseMemory): BaseMemory {
  const modeConversations = conversations
    .filter((conversation) => conversation.mode === mode && !conversation.archived)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const messages = modeConversations.flatMap((conversation) => conversation.messages);
  const latest = messages.at(-1);
  const latestUser = [...messages].reverse().find((message) => message.role === 'user');
  return {
    mode,
    title: existing?.title || baseTitle(mode),
    summary: latest?.content.slice(0, 220) || existing?.summary || 'No context saved yet.',
    lastUserMessage: latestUser?.content.slice(0, 220) || existing?.lastUserMessage || '',
    messageCount: messages.length,
    updatedAt: modeConversations[0]?.updatedAt || existing?.updatedAt || new Date().toISOString(),
  };
}


function migrateDemoContent(parsed: IntelligenceState): IntelligenceState {
  if ((parsed.schemaVersion ?? 0) >= 9) return parsed;

  const projectNames: Record<string, string> = {
    'project-opportunity-os': 'Algorithm Trend Radar',
    'project-khabila': 'Local Market Radar',
    'project-property': 'Workflow Automation Lab',
  };
  const conversationTitles: Record<string, string> = {
    'chat-home': 'General System Brand',
    'chat-os-redesign': 'Agent motion and state review',
    'chat-os-api': 'Secure API boundary',
    'chat-khabila-main': 'TikTok format signal scan',
    'chat-khabila-outreach': 'Experiment budget and outreach',
    'chat-property': 'Lead handoff workflow map',
    'chat-youtube': 'YouTube search-format experiment',
  };

  return {
    ...parsed,
    schemaVersion: 9,
    projects: (parsed.projects ?? []).map((project) => ({
      ...project,
      name: projectNames[project.id] ?? project.name,
      description: projectNames[project.id]
        ? 'Local demo project for INTOS product testing.'
        : project.description,
    })),
    conversations: (parsed.conversations ?? []).map((conversation) => ({
      ...conversation,
      title: conversationTitles[conversation.id] ?? conversation.title,
    })),
  };
}

// Retire the old welcome notes by ID without removing user-written history.
const retiredWelcomeMessages = new Set(['m-op-base-1', 'm-dev-base-1', 'm-work-base-1', 'm-system-base-1']);

function normalizePreferences(preferences: UserPreferences | undefined): UserPreferences {
  const avatar = preferences?.avatarDataUrl;
  return {
    name: typeof preferences?.name === 'string' ? preferences.name.slice(0, 80) : initialState.preferences.name,
    plan: preferences?.plan ?? initialState.preferences.plan,
    memoryEnabled: preferences?.memoryEnabled ?? true,
    compactMode: preferences?.compactMode ?? false,
    language: preferences?.language === 'id' ? 'id' : 'en',
    replyLanguage: isReplyLanguage(preferences?.replyLanguage) ? preferences.replyLanguage : undefined,
    testingMode: preferences?.testingMode ?? true,
    responseDepth: preferences?.responseDepth === 'brief' || preferences?.responseDepth === 'deep'
      ? preferences.responseDepth : 'auto',
    fullName: typeof preferences?.fullName === 'string' ? preferences.fullName.slice(0, 80) : undefined,
    username: typeof preferences?.username === 'string' ? preferences.username.slice(0, 40) : undefined,
    personalContext: typeof preferences?.personalContext === 'string' ? preferences.personalContext.slice(0, 1200) : undefined,
    avatarDataUrl: typeof avatar === 'string' && avatar.length <= 200_000
      && /^data:image\/(?:jpeg|png|webp);base64,[a-z\d+/]+={0,2}$/i.test(avatar) ? avatar : undefined,
    appearanceTheme: 'light',
  };
}

function newWorkspaceState(): IntelligenceState {
  if (!isDemoSession) return initialState;
  const language = demoLanguage ?? 'en';
  const now = new Date().toISOString();
  return {
    ...initialState,
    preferences: { ...initialState.preferences, language, plan: 'Labs', name: language === 'id' ? 'Tamu' : 'Guest' },
    projects: [],
    conversations: [
      ...MODES.map(mode => ({
        ...createBlankConversation(mode),
        id: initialState.activeConversationByMode[mode],
      })),
    ],
    baseMemories: Object.fromEntries(MODES.map(mode => [mode, {
      mode, title: baseTitle(mode), summary: language === 'id' ? 'Belum ada konteks.' : 'No context saved yet.',
      lastUserMessage: '', messageCount: 0, updatedAt: now,
    }])) as Record<IntelligenceMode, BaseMemory>,
  };
}

function normalizeState(parsed: IntelligenceState): IntelligenceState {
  const preferences = normalizePreferences(parsed.preferences);
  const conversations = (parsed.conversations ?? []).map(normalizeConversation).map(conversation => ({
    ...conversation,
    messages: conversation.messages.filter(message => !retiredWelcomeMessages.has(message.id)),
  }));
  if (parsed.judgeSamplesVersion !== 2) {
    for (const example of judgeSampleConversations(preferences.language)) {
      if (!conversations.some(conversation => conversation.id === example.id)) conversations.push(example);
    }
  }
  const projects = parsed.projects ?? [];

  for (const mode of MODES) {
    const hasModeConversation = conversations.some((conversation) => conversation.mode === mode && !conversation.archived);
    if (!hasModeConversation) conversations.push(createBlankConversation(mode));
  }

  const activeConversationByMode = MODES.reduce((accumulator, mode) => {
    const requestedId = parsed.activeConversationByMode?.[mode];
    const requested = conversations.find(
      (conversation) => conversation.id === requestedId && conversation.mode === mode && !conversation.archived,
    );
    const fallback = conversations.find((conversation) => conversation.mode === mode && !conversation.archived);
    accumulator[mode] = (requested ?? fallback)?.id ?? conversations[0].id;
    return accumulator;
  }, {} as Record<IntelligenceMode, string>);

  const requestedActive = conversations.find(
    (conversation) => conversation.id === parsed.activeConversationId && !conversation.archived,
  );
  const activeMode = requestedActive?.mode ?? parsed.activeMode ?? 'general';
  const activeConversation = requestedActive
    ?? conversations.find((conversation) => conversation.id === activeConversationByMode[activeMode])
    ?? conversations[0];

  const baseMemories = MODES.reduce((accumulator, mode) => {
    accumulator[mode] = memoryFromMode(mode, conversations, parsed.baseMemories?.[mode]);
    return accumulator;
  }, {} as Record<IntelligenceMode, BaseMemory>);

  return {
    schemaVersion: 9,
    ...parsed,
    judgeSamplesVersion: 2,
    projects,
    conversations,
    activeConversationId: activeConversation.id,
    activeConversationByMode,
    baseMemories,
    activeMode: activeConversation.mode,
    activeTool: activeConversation.activeTool,
    canvasExpanded: parsed.canvasExpanded ?? true,
    preferences,
  };
}

function loadState(): IntelligenceState {
  const fresh = newWorkspaceState();
  let state = fresh;
  try {
    const saved = workspaceStorage().getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as IntelligenceState;
      if (parsed.conversations?.length && parsed.projects) state = migrateDemoContent(parsed);
    }
    return normalizeState(isDemoSession ? state : importStudioThreads(state, STORAGE_KEY));
  } catch { return normalizeState(fresh); }
}

export function useIntelligenceStore() {
  const [state, setState] = useState<IntelligenceState>(loadState);

  useEffect(() => {
    try {
      workspaceStorage().setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn('INTOS local memory is full; the current session will keep running without persisting the newest large attachment.', error);
    }
  }, [state]);

  const activeConversation = useMemo(
    () =>
      state.conversations.find((conversation) => conversation.id === state.activeConversationId)
      ?? state.conversations.find((conversation) => !conversation.archived)
      ?? state.conversations[0],
    [state.activeConversationId, state.conversations],
  );

  const activeProject = useMemo(
    () => state.projects.find((project) => project.id === activeConversation?.projectId),
    [activeConversation?.projectId, state.projects],
  );

  const navigateTo = useCallback((mode: IntelligenceMode, toolId: ToolId = DEFAULT_TOOL_BY_MODE[mode], conversationId?: string) => {
    const requestedTool = TOOL_BY_ID[toolId]?.mode === mode ? toolId : DEFAULT_TOOL_BY_MODE[mode];
    setState((current) => {
      const requested = conversationId
        ? current.conversations.find((conversation) => conversation.id === conversationId && conversation.mode === mode && !conversation.archived)
        : undefined;
      const remembered = current.conversations.find(
        (conversation) => conversation.id === current.activeConversationByMode[mode] && conversation.mode === mode && !conversation.archived,
      );
      const fallback = current.conversations.find((conversation) => conversation.mode === mode && !conversation.archived);
      let target = requested ?? remembered ?? fallback;
      let conversations = current.conversations;

      if (!target) {
        target = createBlankConversation(mode, baseTitle(mode), requestedTool);
        conversations = [target, ...conversations];
      }

      conversations = conversations.map((conversation) =>
        conversation.id === target!.id
          ? { ...conversation, activeTool: requestedTool, unreadCount: 0 }
          : conversation,
      );

      return {
        ...current,
        activeConversationId: target.id,
        activeConversationByMode: { ...current.activeConversationByMode, [mode]: target.id },
        activeMode: mode,
        activeTool: requestedTool,
        canvasExpanded: requestedTool === 'ask-anything' ? current.canvasExpanded : true,
        conversations,
      };
    });
  }, []);

  const selectConversation = useCallback((conversationId: string) => {
    setState((current) => {
      const target = current.conversations.find((conversation) => conversation.id === conversationId);
      if (!target || target.archived) return current;
      return {
        ...current,
        activeConversationId: target.id,
        activeConversationByMode: { ...current.activeConversationByMode, [target.mode]: target.id },
        activeMode: target.mode,
        activeTool: target.activeTool,
        conversations: current.conversations.map((conversation) =>
          conversation.id === target.id ? { ...conversation, unreadCount: 0 } : conversation,
        ),
      };
    });
  }, []);

  const createConversation = useCallback(
    (
      projectId?: string,
      title?: string,
      requestedMode?: IntelligenceMode,
      requestedTool?: ToolId,
    ) => {
      const conversationId = uid('chat');
      setState((current) => {
        const mode = requestedMode ?? current.activeMode;
        const activeTool = requestedTool ?? DEFAULT_TOOL_BY_MODE[mode];
        const conversation: Conversation = {
          id: conversationId,
          title: title?.trim() || (projectId ? 'New sub-chat' : baseTitle(mode)),
          projectId,
          pinned: false,
          archived: false,
          unreadCount: 0,
          mode,
          activeTool,
          updatedAt: new Date().toISOString(),
          messages: [],
        };

        const projects = projectId
          ? current.projects
              .map((project) =>
                project.id === projectId
                  ? { ...project, conversationIds: [conversation.id, ...project.conversationIds] }
                  : project,
              )
              .sort((a, b) => (a.id === projectId ? -1 : b.id === projectId ? 1 : 0))
          : current.projects;

        return {
          ...current,
          conversations: [conversation, ...current.conversations],
          activeConversationId: conversation.id,
          activeConversationByMode: { ...current.activeConversationByMode, [mode]: conversation.id },
          activeMode: mode,
          activeTool,
          projects,
        };
      });
      return conversationId;
    },
    [],
  );

  const addMessage = useCallback((conversationId: string, message: ChatMessage) => {
    setState((current) => {
      const now = new Date().toISOString();
      // A reset, delete or import can remove the originating message while inference is running.
      const target = current.conversations.find(item => item.id === conversationId);
      if (!target || target.archived || (message.replyTo && !target.messages.some(item => item.id === message.replyTo))) return current;
      let targetProjectId: string | undefined;
      let targetMode: IntelligenceMode = current.activeMode;
      let nextMemory: BaseMemory | undefined;

      const updatedConversations = current.conversations.map((conversation) => {
        if (conversation.id !== conversationId) return conversation;
        targetProjectId = conversation.projectId;
        targetMode = conversation.mode;
        const isBackgroundReply = message.role === 'assistant' && current.activeConversationId !== conversationId;
        const messages = [...conversation.messages, message];
        nextMemory = {
          ...current.baseMemories[conversation.mode],
          summary: message.content.slice(0, 220),
          lastUserMessage: message.role === 'user'
            ? message.content.slice(0, 220)
            : current.baseMemories[conversation.mode].lastUserMessage,
          messageCount: current.baseMemories[conversation.mode].messageCount + 1,
          updatedAt: now,
        };
        return {
          ...conversation,
          title:
            conversation.messages.length === 0 && message.role === 'user' && conversation.title === baseTitle(conversation.mode)
              ? message.content.slice(0, 52) || conversation.title
              : conversation.title,
          updatedAt: now,
          unreadCount: isBackgroundReply ? (conversation.unreadCount ?? 0) + 1 : conversation.unreadCount ?? 0,
          messages,
        };
      });

      const conversations = [
        ...updatedConversations.filter((conversation) => conversation.id === conversationId),
        ...updatedConversations.filter((conversation) => conversation.id !== conversationId),
      ];

      let projects = current.projects;
      if (targetProjectId) {
        projects = current.projects
          .map((project) =>
            project.id === targetProjectId
              ? { ...project, conversationIds: [conversationId, ...project.conversationIds.filter((id) => id !== conversationId)] }
              : project,
          )
          .sort((a, b) => (a.id === targetProjectId ? -1 : b.id === targetProjectId ? 1 : 0));
      }

      return {
        ...current,
        conversations,
        projects,
        baseMemories: nextMemory
          ? { ...current.baseMemories, [targetMode]: nextMemory }
          : current.baseMemories,
      };
    });
  }, []);

  const setTool = useCallback((toolId: ToolId) => {
    const tool = TOOL_BY_ID[toolId];
    navigateTo(tool.mode, toolId);
  }, [navigateTo]);


  const setMode = useCallback((mode: IntelligenceMode) => {
    setTool(DEFAULT_TOOL_BY_MODE[mode]);
  }, [setTool]);

  const toggleCanvas = useCallback(() => {
    setState((current) => ({ ...current, canvasExpanded: !current.canvasExpanded }));
  }, []);

  const togglePinned = useCallback((conversationId: string) => {
    setState((current) => ({
      ...current,
      conversations: current.conversations.map((conversation) =>
        conversation.id === conversationId ? { ...conversation, pinned: !conversation.pinned } : conversation,
      ),
    }));
  }, []);

  const renameConversation = useCallback((conversationId: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setState((current) => ({
      ...current,
      conversations: current.conversations.map((conversation) =>
        conversation.id === conversationId ? { ...conversation, title: trimmed, updatedAt: new Date().toISOString() } : conversation,
      ),
    }));
  }, []);

  const renameProject = useCallback((projectId: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === projectId ? { ...project, name: trimmed } : project),
    }));
  }, []);

  const resolveAfterRemoval = (current: IntelligenceState, conversations: Conversation[]) => {
    const nextByMode = { ...current.activeConversationByMode };
    let nextConversations = conversations;
    for (const mode of MODES) {
      const currentId = nextByMode[mode];
      const valid = nextConversations.find((conversation) => conversation.id === currentId && !conversation.archived);
      if (valid) continue;
      const fallback = nextConversations.find((conversation) => conversation.mode === mode && !conversation.archived);
      if (fallback) nextByMode[mode] = fallback.id;
      else {
        const blank = createBlankConversation(mode);
        nextConversations = [blank, ...nextConversations];
        nextByMode[mode] = blank.id;
      }
    }
    const activeId = nextByMode[current.activeMode];
    const active = nextConversations.find((conversation) => conversation.id === activeId) ?? nextConversations[0];
    const baseMemories = MODES.reduce((accumulator, mode) => {
      accumulator[mode] = memoryFromMode(mode, nextConversations, current.baseMemories[mode]);
      return accumulator;
    }, {} as Record<IntelligenceMode, BaseMemory>);
    return { nextConversations, nextByMode, active, baseMemories };
  };

  const archiveConversation = useCallback((conversationId: string) => {
    setState((current) => {
      const conversations = current.conversations.map((conversation) =>
        conversation.id === conversationId ? { ...conversation, archived: true, unreadCount: 0 } : conversation,
      );
      const resolved = resolveAfterRemoval(current, conversations);
      return {
        ...current,
        conversations: resolved.nextConversations,
        activeConversationByMode: resolved.nextByMode,
        activeConversationId: resolved.active.id,
        activeMode: resolved.active.mode,
        activeTool: resolved.active.activeTool,
        baseMemories: resolved.baseMemories,
      };
    });
  }, []);

  const deleteConversation = useCallback((conversationId: string) => {
    setState((current) => {
      const conversations = current.conversations.filter((conversation) => conversation.id !== conversationId);
      const projects = current.projects.map((project) => ({
        ...project,
        conversationIds: project.conversationIds.filter((id) => id !== conversationId),
      }));
      const resolved = resolveAfterRemoval(current, conversations);
      return {
        ...current,
        conversations: resolved.nextConversations,
        projects,
        activeConversationByMode: resolved.nextByMode,
        activeConversationId: resolved.active.id,
        activeMode: resolved.active.mode,
        activeTool: resolved.active.activeTool,
        baseMemories: resolved.baseMemories,
      };
    });
  }, []);

  const clearConversationHistory = useCallback(() => {
    setState((current) => {
      const pinned = current.conversations.filter((conversation) => conversation.pinned && !conversation.archived);
      let conversations: Conversation[] = pinned.map((conversation) => ({ ...conversation, unreadCount: 0 }));
      const activeConversationByMode = {} as Record<IntelligenceMode, string>;
      for (const mode of MODES) {
        const kept = conversations.find((conversation) => conversation.mode === mode);
        if (kept) activeConversationByMode[mode] = kept.id;
        else {
          const blank = createBlankConversation(mode);
          conversations.push(blank);
          activeConversationByMode[mode] = blank.id;
        }
      }
      const projects = current.projects.map((project) => ({
        ...project,
        conversationIds: project.conversationIds.filter((id) => conversations.some((conversation) => conversation.id === id)),
      }));
      const activeId = activeConversationByMode[current.activeMode];
      const active = conversations.find((conversation) => conversation.id === activeId) ?? conversations[0];
      const baseMemories = MODES.reduce((accumulator, mode) => {
        accumulator[mode] = memoryFromMode(mode, conversations);
        return accumulator;
      }, {} as Record<IntelligenceMode, BaseMemory>);
      return {
        ...current,
        conversations,
        projects,
        activeConversationByMode,
        activeConversationId: active.id,
        activeMode: active.mode,
        activeTool: active.activeTool,
        baseMemories,
      };
    });
  }, []);

  const createProjectFromActive = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((current) => {
      const active = current.conversations.find((conversation) => conversation.id === current.activeConversationId);
      if (!active) return current;
      if (active.projectId) {
        return {
          ...current,
          projects: current.projects.map((project) => project.id === active.projectId ? { ...project, name: trimmed } : project),
        };
      }
      const projectId = uid('project');
      const project: Project = {
        id: projectId,
        name: trimmed,
        description: 'Created from an intelligence conversation.',
        accent: '#36a86b',
        conversationIds: [active.id],
        memory: {
          goal: 'Define the project objective.',
          currentFocus: active.title,
          lastDecision: 'This conversation was saved as a project.',
          nextAction: 'Continue the discussion and confirm the next valuable action.',
        },
      };
      return {
        ...current,
        projects: [project, ...current.projects],
        conversations: current.conversations.map((conversation) => conversation.id === active.id ? { ...conversation, projectId } : conversation),
      };
    });
  }, []);

  const updatePreferences = useCallback((updates: Partial<UserPreferences>) => {
    setState((current) => {
      const preferences = { ...current.preferences, ...updates };
      if (!updates.language || updates.language === current.preferences.language) {
        return { ...current, preferences };
      }
      return normalizeState({ ...current, preferences, conversations: translateJudgeSamples(current.conversations, updates.language) });
    });
  }, []);

  const resetPrototype = useCallback(() => {
    workspaceStorage().removeItem(STORAGE_KEY);
    setState(normalizeState(newWorkspaceState()));
  }, []);

  return {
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
  };
}
