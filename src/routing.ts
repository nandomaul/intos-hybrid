import { DEFAULT_TOOL_BY_MODE, TOOL_BY_ID } from './data/toolCatalog';
import type { Conversation, IntelligenceMode, IntelligenceState, ToolId } from './types';

export type QuestRouteTab = 'board' | 'sources' | 'experiment' | 'memory';

export interface ParsedAppRoute {
  mode: IntelligenceMode;
  toolId: ToolId;
  conversationId?: string;
  fullView: boolean;
  subView: QuestRouteTab | null;
}

const MODES: IntelligenceMode[] = ['general', 'opportunity', 'development', 'workspace', 'system'];
const QUEST_TABS: QuestRouteTab[] = ['board', 'sources', 'experiment', 'memory'];

const TOOL_TO_SEGMENT: Partial<Record<ToolId, string>> = {
  'quest-lab': 'algorithm-quest',
  'ask-anything': 'ask-anything',
};

const SEGMENT_TO_TOOL = Object.fromEntries(
  Object.keys(TOOL_BY_ID).map((toolId) => {
    const typedTool = toolId as ToolId;
    return [TOOL_TO_SEGMENT[typedTool] ?? typedTool, typedTool];
  }),
) as Record<string, ToolId>;

function normalizedBasePath(): string {
  const base = import.meta.env.BASE_URL || '/';
  if (base === '/') return '';
  return `/${base.replace(/^\/+|\/+$/g, '')}`;
}

export const APP_BASE_PATH = normalizedBasePath();

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || 'untitled';
}

function stableCode(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0).toString(36).slice(0, 6).padStart(4, '0');
}

export function conversationSlug(conversation: Conversation): string {
  return `${slugify(conversation.title)}--${stableCode(conversation.id)}`;
}

function resolveConversationBySlug(state: IntelligenceState, slug?: string): Conversation | undefined {
  if (!slug) return undefined;
  const code = slug.includes('--') ? slug.split('--').at(-1) : undefined;
  return state.conversations.find((conversation) => {
    if (conversation.archived) return false;
    if (conversationSlug(conversation) === slug) return true;
    return Boolean(code && stableCode(conversation.id) === code);
  });
}

function baseConversationForMode(state: IntelligenceState, mode: IntelligenceMode): Conversation | undefined {
  const projectless = state.conversations
    .filter((conversation) => conversation.mode === mode && !conversation.archived && !conversation.projectId)
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  // The original Home keeps its route even when older chat history is imported.
  return projectless.find(conversation => conversation.id === 'chat-' + mode + '-home')
    ?? projectless[0]
    ?? state.conversations.find((conversation) => conversation.id === state.activeConversationByMode[mode] && !conversation.archived)
    ?? state.conversations.find((conversation) => conversation.mode === mode && !conversation.archived);
}

export function isBaseConversation(state: IntelligenceState, conversation: Conversation): boolean {
  return baseConversationForMode(state, conversation.mode)?.id === conversation.id;
}

function toolSegment(toolId: ToolId): string {
  return TOOL_TO_SEGMENT[toolId] ?? toolId;
}

function pathWithBase(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${APP_BASE_PATH}${normalized}` || '/';
}

export function buildAppPath(
  state: IntelligenceState,
  conversation: Conversation,
  fullViewTool: ToolId | null,
  subView: QuestRouteTab | null = null,
): string {
  const mode = conversation.mode;

  if (!fullViewTool) {
    if (isBaseConversation(state, conversation)) return pathWithBase(`/${mode}`);
    return pathWithBase(`/${mode}/chat/${conversationSlug(conversation)}`);
  }

  const toolMode = TOOL_BY_ID[fullViewTool].mode;
  const segments = [toolMode, toolSegment(fullViewTool)];
  if (fullViewTool === 'quest-lab') segments.push(subView ?? 'experiment');
  if (mode !== toolMode || !isBaseConversation(state, conversation)) segments.push(conversationSlug(conversation));
  return pathWithBase(`/${segments.join('/')}`);
}

function stripBase(pathname: string): string[] {
  let path = pathname;
  if (APP_BASE_PATH && path.startsWith(APP_BASE_PATH)) path = path.slice(APP_BASE_PATH.length);
  return path.split('/').filter(Boolean).map((segment) => decodeURIComponent(segment));
}

function validMode(value?: string): IntelligenceMode {
  return MODES.includes(value as IntelligenceMode) ? value as IntelligenceMode : 'general';
}

function conversationForMode(state: IntelligenceState, mode: IntelligenceMode, slug?: string): Conversation | undefined {
  const resolved = resolveConversationBySlug(state, slug);
  if (resolved?.mode === mode) return resolved;
  return baseConversationForMode(state, mode);
}

export function parseAppPath(pathname: string, state: IntelligenceState): ParsedAppRoute {
  const segments = stripBase(pathname);
  const mode = validMode(segments[0]);

  if (segments.length <= 1) {
    const conversation = baseConversationForMode(state, mode);
    return {
      mode,
      toolId: conversation?.activeTool ?? DEFAULT_TOOL_BY_MODE[mode],
      conversationId: conversation?.id,
      fullView: false,
      subView: null,
    };
  }

  if (segments[1] === 'chat') {
    const conversation = conversationForMode(state, mode, segments[2]);
    return {
      mode,
      toolId: conversation?.activeTool ?? DEFAULT_TOOL_BY_MODE[mode],
      conversationId: conversation?.id,
      fullView: false,
      subView: null,
    };
  }

  const toolId = SEGMENT_TO_TOOL[segments[1]];
  const validTool = toolId && TOOL_BY_ID[toolId]?.mode === mode ? toolId : DEFAULT_TOOL_BY_MODE[mode];
  let cursor = 2;
  let subView: QuestRouteTab | null = null;

  if (validTool === 'quest-lab' && QUEST_TABS.includes(segments[cursor] as QuestRouteTab)) {
    subView = segments[cursor] as QuestRouteTab;
    cursor += 1;
  }

  const conversation = resolveConversationBySlug(state, segments[cursor]) ?? conversationForMode(state, mode);
  return {
    mode,
    toolId: validTool,
    conversationId: conversation?.id,
    fullView: true,
    subView: validTool === 'quest-lab' ? (subView ?? 'experiment') : null,
  };
}
