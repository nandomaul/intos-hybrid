import type { ReplyLanguage } from './decision/replyLanguage';
import type { DecisionReply, ResponseDepth } from './decision/chatRuntime';

export type IntelligenceMode =
  | 'general'
  | 'opportunity'
  | 'development'
  | 'workspace'
  | 'system';

export type AppLanguage = 'en' | 'id';
export type AppearanceTheme = 'light' | 'dark' | 'system';

export type ToolId =
  | 'ask-anything'
  | 'new-analysis'
  | 'daily-update'
  | 'search-chat'
  | 'upload-source'
  | 'opportunity-board'
  | 'deep-analysis'
  | 'quest-lab'
  | 'strategy'
  | 'finance'
  | 'marketing'
  | 'calendar'
  | 'memory'
  | 'maps'
  | 'agent-lab'
  | 'training-progress'
  | 'findings'
  | 'evaluation'
  | 'versions'
  | 'promotion-gate'
  | 'projects'
  | 'sub-chats'
  | 'decision-room'
  | 'shared-memory'
  | 'tasks'
  | 'data-sources'
  | 'api-ai'
  | 'integrations'
  | 'usage'
  | 'settings'
  | 'trash';

export type MessageRole = 'user' | 'assistant';

export interface MessageAction {
  id: string;
  label: string;
  kind: 'primary' | 'secondary';
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  decision?: DecisionReply;
  durationMs?: number;
  sample?: boolean;
  replyTo?: string;
  referenceAttachmentId?: string;
  actions?: MessageAction[];
  attachments?: AttachmentItem[];
}

export interface Conversation {
  id: string;
  title: string;
  projectId?: string;
  pinned: boolean;
  archived?: boolean;
  unreadCount?: number;
  mode: IntelligenceMode;
  activeTool: ToolId;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface ProjectMemory {
  goal: string;
  currentFocus: string;
  lastDecision: string;
  nextAction: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  accent: string;
  conversationIds: string[];
  memory: ProjectMemory;
}

export interface BaseMemory {
  mode: IntelligenceMode;
  title: string;
  summary: string;
  lastUserMessage: string;
  messageCount: number;
  updatedAt: string;
}

export interface DailyUpdate {
  id: string;
  title: string;
  detail: string;
  type: 'opportunity' | 'decision' | 'system';
}

export interface AttachmentItem {
  id: string;
  name: string;
  type: 'file' | 'image' | 'link' | 'memory' | 'location';
  size?: number;
  previewUrl?: string;
  locationQuery?: string;
  radiusKm?: number;
}

export interface UserPreferences {
  name: string;
  fullName?: string;
  username?: string;
  avatarDataUrl?: string;
  personalContext?: string;
  appearanceTheme?: AppearanceTheme;
  plan: string;
  memoryEnabled: boolean;
  compactMode: boolean;
  language: AppLanguage;
  replyLanguage?: ReplyLanguage;
  testingMode: boolean;
  responseDepth: ResponseDepth;
}

export interface IntelligenceState {
  judgeSamplesVersion?: number;
  schemaVersion?: number;
  projects: Project[];
  conversations: Conversation[];
  activeConversationId: string;
  activeConversationByMode: Record<IntelligenceMode, string>;
  baseMemories: Record<IntelligenceMode, BaseMemory>;
  activeMode: IntelligenceMode;
  activeTool: ToolId;
  canvasExpanded: boolean;
  preferences: UserPreferences;
}
