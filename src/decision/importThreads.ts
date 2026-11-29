import type { ChatMessage, Conversation, IntelligenceState } from '../types';
import type { DecisionReply } from './chatRuntime';
import { loadThreads, type Thread } from './conversation';
import { isDemoSession } from './workspaceStorage';

const importedPrefix = 'chat-studio-v1-';
const sourcePrefix = 'intos:decision-chat:v1:';
const migrationKey = 'intos-hybrid:studio-history-imported-v1';
type MigratedState = IntelligenceState & { studioHistoryImported?: true };

function isoDate(value: unknown): string | undefined {
  if (typeof value !== 'number' || !Number.isFinite(new Date(value).getTime())) return undefined;
  return new Date(value).toISOString();
}

function readDecision(reply: DecisionReply | undefined, text: string): DecisionReply | undefined {
  if (!reply || !['device', 'cloud', 'local'].includes(reply.source)) return undefined;
  const options = Array.isArray(reply.options) ? reply.options.filter(option =>
    option && [option.title, option.detail, option.action].every(value => typeof value === 'string'),
  ).map(({ title, detail, action }) => ({ title, detail, action })) : undefined;
  return {
    text, source: reply.source,
    panel: ['none', 'experiment', 'calendar', 'tasks', 'opportunities'].includes(reply.panel) ? reply.panel : 'none',
    suggestions: Array.isArray(reply.suggestions) ? reply.suggestions.filter(value => typeof value === 'string') : [],
    options,
    evidence: typeof reply.evidence === 'string' ? reply.evidence : undefined,
    notice: typeof reply.notice === 'string' ? reply.notice : undefined,
    layout: ['compact','split','stack'].includes(reply.layout ?? '') ? reply.layout : undefined,
    focus: ['center','top','bottom'].includes(reply.focus ?? '') ? reply.focus : undefined,
    tone: ['sage','sand','slate'].includes(reply.tone ?? '') ? reply.tone : undefined,
  };
}

function convertThread(thread: Thread): Conversation | undefined {
  const updatedAt = isoDate(thread.updated);
  if (!thread.id || !updatedAt || !thread.messages.length) return undefined;
  const seen = new Map<string, ChatMessage>();
  for (const turn of thread.messages) {
    if (!turn.id || seen.has(turn.id) || !turn.text.trim()) continue;
    const message: ChatMessage = { id: turn.id, role: turn.role, content: turn.text, createdAt: isoDate(turn.time) ?? updatedAt };
    if (turn.role === 'assistant') {
      message.decision = readDecision(turn.reply, turn.text);
      const user = turn.about ? seen.get(turn.about) : undefined;
      if (user?.role === 'user') {
        message.replyTo = user.id;
        message.referenceAttachmentId = user.attachments?.[0]?.id;
      }
    } else if (typeof turn.imageRef?.name === 'string' && typeof turn.imageRef?.url === 'string' && turn.imageRef.url.startsWith('data:image/jpeg;base64,')) {
      message.attachments = [{ id: 'studio-image-' + turn.id, name: turn.imageRef.name, type: 'image' }];
    }
    seen.set(turn.id, message);
  }
  const messages = [...seen.values()];
  if (!messages.length) return undefined;
  const firstUser = messages.find(message => message.role === 'user');
  return {
    id: importedPrefix + thread.id, title: (firstUser?.content ?? messages[0].content).trim().slice(0, 90),
    mode: 'general', activeTool: 'ask-anything', pinned: false, archived: false, unreadCount: 0, updatedAt, messages,
  };
}

// Keep image bytes in their original Studio record. JSON serialization of the main
// store skips the lazy, non-enumerable preview, even when React saves the whole state.
function attachOriginalPreviews(state: IntelligenceState, storage: Storage) {
  for (const chat of state.conversations) {
    if (!chat.id.startsWith(importedPrefix)) continue;
    for (const message of chat.messages) {
      const attachment = message.attachments?.find(a => a.type === 'image' && a.id === 'studio-image-' + message.id);
      if (!attachment || Object.hasOwn(attachment, 'previewUrl')) continue;
      Object.defineProperty(attachment, 'previewUrl', {
        configurable: true,
        get() {
          let preview: string | undefined;
          try {
            const raw = storage.getItem(sourcePrefix + chat.id.slice(importedPrefix.length));
            const source: Thread | null = raw ? JSON.parse(raw) : null;
            const image = source?.messages?.find(turn => turn.id === message.id && turn.role === 'user')?.imageRef?.url;
            if (typeof image === 'string' && image.startsWith('data:image/jpeg;base64,')) preview = image;
          } catch { /* The attachment's name is still available. */ }
          Object.defineProperty(attachment, 'previewUrl', { value: preview, configurable: true });
          return preview;
        },
      });
    }
  }
}

export function importStudioThreads(state: MigratedState, stateKey: string): IntelligenceState {
  if (isDemoSession) return state;
  try {
    const storage = window.localStorage;
    if (!state.studioHistoryImported && !storage.getItem(migrationKey)) {
      const threads = loadThreads();
      const existing = new Set(state.conversations.map(chat => chat.id));
      const imported = threads.filter(t => !existing.has(importedPrefix + t.id)).map(convertThread)
        .filter((chat): chat is Conversation => chat !== undefined);
      if (imported.length) {
        state = { ...state, conversations: [...state.conversations, ...imported], studioHistoryImported: true };
        // Commit records and the import flag together; a reset must not resurrect deleted old chats.
        try {
          storage.setItem(stateKey, JSON.stringify(state));
          storage.setItem(migrationKey, '1');
        } catch { /* The normal store save may still persist the import flag later. */ }
      }
    }
    attachOriginalPreviews(state, storage);
  } catch { /* If storage is full, leave the source intact and allow the usual store save to retry. */ }
  return state;
}
