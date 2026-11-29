import type { ReferenceImage } from './referenceImage';
import type { DecisionReply } from './chatRuntime';
import { isDemoSession } from './workspaceStorage';

export type Message = {
  id: string;
  time?: number;
  role: 'user' | 'assistant';
  text: string;
  sample?: boolean;
  imageRef?: ReferenceImage;
  reply?: DecisionReply;
  about?: string;
};
export type Thread = { id: string; updated: number; messages: Message[] };
const prefix = 'intos:decision-chat:v1:';
export function loadThreads(): Thread[] {
  if (isDemoSession) return [];
  try {
    return Object.keys(localStorage).filter(k => k.startsWith(prefix)).flatMap(key => {
      try {
        const t = JSON.parse(localStorage.getItem(key) || 'null');
        if (t?.id !== key.slice(prefix.length) || !Array.isArray(t.messages) || !Number.isFinite(t.updated)) return [];
        if (!t.messages.every((m: Message) => m && typeof m.text === 'string' && typeof m.id === 'string' && ['user','assistant'].includes(m.role))) return [];
        return [t as Thread];
      } catch { return []; }
    }).sort((a,b) => b.updated - a.updated);
  } catch { return []; }
}
export function localDay(d: Date) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export function explicitTask(text: string, now = new Date()) {
  const match = text.trim().match(/^(?:(?:tolong\s+)?(?:tambah(?:kan|in)?|buat(?:kan|in)?|catat(?:kan)?|simpan)\s+(?:tugas|to[ -]?do|task)|add\s+(?:a\s+)?(?:task|to[ -]?do))\s*[:–-]?\s+(.+)$/i);
  if (!match || /[?？]$/.test(text)) return null;
  const titleAndDate = match[1].trim();
  const when = titleAndDate.match(/\s+(?:(?:untuk|pada|tanggal|for|on)\s+)?(hari ini|today|besok|tomorrow|lusa|\d{4}-\d{2}-\d{2})[.!]?$/i);
  let date = '';
  if (when) {
    const term = when[1].toLowerCase();
    if (/^\d/.test(term)) {
      const candidate = new Date(term + 'T12:00:00');
      if (!Number.isFinite(candidate.getTime()) || localDay(candidate) !== term) return null;
      date = term;
    } else {
      const d = new Date(now);
      d.setDate(d.getDate() + (term === 'lusa' ? 2 : ['besok','tomorrow'].includes(term) ? 1 : 0));
      date = localDay(d);
    }
  }
  const title = (when ? titleAndDate.slice(0,when.index) : titleAndDate).trim();
  return title ? {title, date} : null;
}
