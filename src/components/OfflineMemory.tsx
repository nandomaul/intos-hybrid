import { Database, Download, HardDrive, WifiOff, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDecisionTasks } from '../decision/taskStore';
import { useOfflineReadiness } from '../decision/offlineReadiness';
import { isDemoSession } from '../decision/workspaceStorage';
import { loadQuestState } from '../quest/service';
import type { AppLanguage, IntelligenceState } from '../types';
import './offlineMemory.css';

const labels = {
  en: {
    offline: 'Offline', close: 'Close', settings: 'Memory settings', storage: 'On this device',
    saved: 'Chats, tasks, calendar entries and saved experiments are stored in this browser.',
    temporary: 'Chats, tasks, profile changes and experiments last until you refresh or close this tab.',
    temporaryTitle: 'Temporary Labs session',
    ready: 'INTOS is ready to reopen offline in this browser.',
    activeOnly: 'Keep this tab open to continue working offline.',
    persistent: 'This browser has granted persistent storage.',
    standard: 'This browser uses standard local storage.',
    keep: 'Keep data on this device',
    failed: 'Persistent storage is unavailable. You can still download a copy.',
    export: 'Download local copy',
    exportHelp: 'Exports chats, tasks and experiments as a JSON file. Attachments stay out of the export.',
    exportFailed: 'The local copy could not be downloaded.',
  },
  id: {
    offline: 'Offline', close: 'Tutup', settings: 'Pengaturan memori', storage: 'Di perangkat ini',
    saved: 'Chat, tugas, agenda, dan eksperimen yang disimpan tersedia di browser ini.',
    temporary: 'Chat, tugas, perubahan profil, dan eksperimen ada sampai tab ini dimuat ulang atau ditutup.',
    temporaryTitle: 'Sesi Labs sementara',
    ready: 'INTOS siap dibuka kembali saat offline di browser ini.',
    activeOnly: 'Biarkan tab ini terbuka agar bisa lanjut bekerja saat offline.',
    persistent: 'Browser memberi izin penyimpanan permanen.',
    standard: 'Browser memakai penyimpanan lokal biasa.',
    keep: 'Simpan untuk offline',
    failed: 'Penyimpanan permanen tidak tersedia. Kamu masih bisa mengunduh salinan.',
    export: 'Unduh salinan lokal',
    exportHelp: 'Unduh chat, tugas, dan eksperimen sebagai file JSON. Lampiran tidak ikut terunduh.',
    exportFailed: 'Salinan lokal gagal diunduh.',
  },
};

function useLocalPersistence() {
  const [storage, setStorage] = useState<'standard' | 'persistent' | 'failed'>('standard');
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (isDemoSession) return;
    let active = true;
    void navigator.storage?.persisted?.().then(persisted => {
      if (active && persisted) setStorage('persistent');
    }).catch(() => { /* Storage APIs can be blocked by browser settings. */ });
    return () => { active = false; };
  }, []);

  async function persist() {
    if (isDemoSession) return;
    setWorking(true);
    try {
      const persistent = await navigator.storage?.persist?.();
      setStorage(persistent ? 'persistent' : 'failed');
    } catch {
      setStorage('failed');
    } finally {
      setWorking(false);
    }
  }

  return { storage, working, persist };
}

function OfflinePopoverActions({ language, onOpenMemory }: { language: AppLanguage; onOpenMemory: () => void }) {
  const copy = labels[language];
  const { storage, working, persist } = useLocalPersistence();
  return <>
    {storage !== 'standard' && <p role="status">{copy[storage]}</p>}
    <div className="offline-settings-actions">
      {!isDemoSession && storage !== 'persistent' && <button type="button" className="offline-action" onClick={persist} disabled={working}>
        <HardDrive size={15} aria-hidden="true" />{copy.keep}
      </button>}
      <button type="button" className="offline-action" onClick={onOpenMemory}>
        <Database size={15} aria-hidden="true" />{copy.settings}
      </button>
    </div>
  </>;
}

export function OfflineIndicator({ language, onOpenMemory }: { language: AppLanguage; onOpenMemory: () => void }) {
  const copy = labels[language];
  const [offline, setOffline] = useState(() => !navigator.onLine);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const popupId = useId();
  const ready = useOfflineReadiness();

  useEffect(() => {
    const update = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine) setAnchor(null);
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    if (!anchor) return;
    popup.current?.focus();
    const dismiss = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!popup.current?.contains(event.target) && !button.current?.contains(event.target)) setAnchor(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setAnchor(null);
      button.current?.focus();
    };
    const resize = () => setAnchor(null);
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', resize);
    };
  }, [anchor]);

  if (!offline) return null;

  // The sheet sits next to the rail and below a toolbar without clipping at the viewport edge.
  const side = anchor && anchor.left < 90 && anchor.top > 90 && window.innerWidth > 400;
  return <>
    <button type="button" className="offline-indicator" ref={button} aria-label={copy.offline}
      title={copy.offline} aria-expanded={!!anchor} aria-controls={anchor ? popupId : undefined}
      onClick={event => setAnchor(anchor ? null : event.currentTarget.getBoundingClientRect())}>
      <WifiOff size={19} aria-hidden="true" />
    </button>
    {anchor && createPortal(
      <div className="offline-popover" id={popupId} role="dialog" aria-labelledby={`${popupId}-title`} ref={popup} tabIndex={-1}
        style={{
          top: Math.max(12, Math.min(side ? anchor.top - 16 : anchor.bottom + 8, window.innerHeight - 276)),
          left: Math.max(12, Math.min(side ? anchor.right + 10 : anchor.right - 304, window.innerWidth - 316)),
        }}>
        <div className="offline-popover-heading">
          <span><WifiOff size={17} aria-hidden="true" /><strong id={`${popupId}-title`}>{copy.offline}</strong></span>
          <button type="button" className="offline-dismiss" aria-label={copy.close} onClick={() => {
            setAnchor(null);
            button.current?.focus();
          }}><X size={16} aria-hidden="true" /></button>
        </div>
        <p>{isDemoSession ? copy.temporary : copy.saved}</p>
        {!isDemoSession && <p className="offline-status">{ready ? copy.ready : copy.activeOnly}</p>}
        <OfflinePopoverActions language={language} onOpenMemory={() => { setAnchor(null); onOpenMemory(); }} />
      </div>, document.body,
    )}
  </>;
}

export function OfflineMemorySettings({ state }: { state: IntelligenceState }) {
  const copy = labels[state.preferences.language];
  const { tasks } = useDecisionTasks();
  const ready = useOfflineReadiness();
  const { storage, working, persist } = useLocalPersistence();
  const [downloadFailed, setDownloadFailed] = useState(false);

  if (isDemoSession) return <div className="offline-settings">
    <div className="offline-settings-heading"><Database size={17} aria-hidden="true" /><strong>{copy.temporaryTitle}</strong></div>
    <p>{copy.temporary}</p>
  </div>;

  function downloadCopy() {
    setDownloadFailed(false);
    try {
      const { abExperiments, drafts, experiments, results, decisions, memory } = loadQuestState();
      const copy = {
        version: 1,
        exportedAt: new Date().toISOString(),
        conversations: state.conversations.map(({ id, title, mode, activeTool, projectId, pinned, archived, updatedAt, messages }) => ({
          id, title, mode, activeTool, projectId, pinned, archived, updatedAt,
          messages: messages.map(({ id, role, content, createdAt, durationMs, decision, replyTo }) =>
            ({ id, role, content, createdAt, durationMs, decision, replyTo })),
        })),
        projects: state.projects,
        tasks,
        experiments: { abExperiments, drafts, experiments, results, decisions, memory },
      };
      const url = URL.createObjectURL(new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `INTOS-${copy.exportedAt.slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      setDownloadFailed(true);
    }
  }

  return <div className="offline-settings">
    <div className="offline-settings-heading"><HardDrive size={17} aria-hidden="true" /><strong>{copy.storage}</strong></div>
    <p>{ready ? copy.ready : copy.activeOnly}</p>
    <p role="status">{copy[storage]}</p>
    <div className="offline-settings-actions">
      {storage !== 'persistent' && <button type="button" className="offline-action" onClick={persist} disabled={working}>
        <HardDrive size={15} aria-hidden="true" />{copy.keep}
      </button>}
      <button type="button" className="offline-action" onClick={downloadCopy}>
        <Download size={15} aria-hidden="true" />{copy.export}
      </button>
    </div>
    <p>{copy.exportHelp}</p>
    {downloadFailed && <p role="alert">{copy.exportFailed}</p>}
  </div>;
}
