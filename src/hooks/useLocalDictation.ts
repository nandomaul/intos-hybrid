import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppLanguage } from '../types';

type PackAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable';
type LocalLanguageOptions = { langs: string[]; processLocally: true };
type DictationResult = { isFinal: boolean; 0?: { transcript: string } };
type DictationEvent = { resultIndex: number; results: ArrayLike<DictationResult> };
type DictationSession = {
  lang: string;
  processLocally: boolean;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: DictationEvent) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type DictationAPI = {
  new(): DictationSession;
  prototype: DictationSession;
  available(options: LocalLanguageOptions): Promise<PackAvailability>;
  install?(options: LocalLanguageOptions): Promise<boolean>;
};
type DictationWindow = Window & {
  SpeechRecognition?: DictationAPI;
  webkitSpeechRecognition?: DictationAPI;
};
type Status = 'idle' | 'checking' | 'downloadable' | 'waiting' | 'installing' | 'ready'
  | 'starting' | 'listening' | 'stopping' | 'unavailable' | 'permission' | 'silence' | 'error';

export const dictationCopy = {
  id: {
    action: 'Dikte',
    stop: 'Hentikan dikte',
    install: 'Unduh paket bahasa',
    checking: 'Mengecek dikte lokal…',
    downloadable: 'Siapkan paket Bahasa Indonesia untuk dikte di perangkat.',
    waiting: 'Paket dikte sedang diunduh. Coba lagi setelah selesai.',
    installing: 'Mengunduh paket dikte…',
    ready: 'Paket siap. Tekan mikrofon untuk mulai.',
    starting: 'Menyiapkan mikrofon…',
    listening: 'Mendengarkan di perangkat…',
    stopping: 'Menyelesaikan dikte…',
    unavailable: 'Dikte Bahasa Indonesia di perangkat belum tersedia di browser ini.',
    permission: 'Izinkan mikrofon di browser, lalu coba lagi.',
    silence: 'Belum ada suara yang terdeteksi.',
    error: 'Dikte lokal gagal. Coba lagi.',
  },
  en: {
    action: 'Dictate',
    stop: 'Stop dictation',
    install: 'Download language pack',
    checking: 'Checking on-device dictation…',
    downloadable: 'Set up the English language pack to dictate on this device.',
    waiting: 'The language pack is downloading. Try again when it finishes.',
    installing: 'Downloading the language pack…',
    ready: 'Language pack ready. Press the microphone to start.',
    starting: 'Preparing the microphone…',
    listening: 'Listening on this device…',
    stopping: 'Finishing dictation…',
    unavailable: 'On-device English dictation is unavailable in this browser.',
    permission: 'Allow microphone access in your browser, then try again.',
    silence: 'No speech detected.',
    error: 'On-device dictation failed. Try again.',
  },
};

function speechAPI() {
  if (typeof window === 'undefined' || !window.isSecureContext) return undefined;
  const browser = window as DictationWindow;
  return [browser.SpeechRecognition, browser.webkitSpeechRecognition].find((api) =>
    api && typeof api.available === 'function' && 'processLocally' in api.prototype,
  );
}

export function useLocalDictation(
  language: AppLanguage,
  context: string,
  disabled: boolean,
  onTranscript: (text: string) => void,
) {
  const [status, setStatus] = useState<Status>('idle');
  const [interim, setInterim] = useState('');
  const session = useRef<DictationSession | null>(null);
  const operation = useRef(0);
  const Recognition = speechAPI();
  const languageTag = language === 'id' ? 'id-ID' : 'en-US';
  const active = status === 'starting' || status === 'listening' || status === 'stopping';

  const cancel = useCallback(() => {
    operation.current += 1;
    const current = session.current;
    session.current = null;
    try { current?.abort(); }
    catch { /* The recognizer may have stopped between events. */ }
  }, []);

  useEffect(() => {
    setStatus('idle');
    setInterim('');
    return cancel;
  }, [cancel, context, language, disabled]);

  const toggle = async () => {
    if (!Recognition || disabled || status === 'checking' || status === 'installing' || status === 'stopping') return;
    if (session.current) {
      setStatus('stopping');
      try { session.current.stop(); }
      catch { cancel(); setStatus('error'); }
      return;
    }
    const id = ++operation.current;
    const options = { langs: [languageTag], processLocally: true } as const satisfies LocalLanguageOptions;
    setStatus('checking');
    try {
      const availability = await Recognition.available(options);
      if (id !== operation.current) return;
      if (availability !== 'available') {
        setStatus(availability === 'downloading' ? 'waiting' :
          availability === 'downloadable' && Recognition.install ? 'downloadable' : 'unavailable');
        return;
      }

      const current = new Recognition();
      current.processLocally = true;
      if (!current.processLocally) {
        setStatus('unavailable');
        return;
      }

      current.lang = languageTag;
      current.continuous = true;
      current.interimResults = true;
      const committed = new Set<number>();
      let trailingInterim = '';
      current.onstart = () => {
        if (session.current === current) setStatus(previous => previous === 'stopping' ? previous : 'listening');
      };
      current.onend = () => {
        if (session.current !== current) return;
        session.current = null;
        if (trailingInterim) onTranscript(trailingInterim);
        setInterim('');
        setStatus('idle');
      };
      current.onerror = ({ error }) => {
        if (session.current !== current) return;
        session.current = null;
        if (trailingInterim) onTranscript(trailingInterim);
        setInterim('');
        if (error === 'not-allowed') setStatus('permission');
        else if (error === 'language-not-supported' || error === 'service-not-allowed') setStatus('unavailable');
        else if (error === 'no-speech') setStatus('silence');
        else setStatus('error');
      };
      current.onresult = ({ results, resultIndex }) => {
        if (session.current !== current) return;
        const finalized: string[] = [];
        const preview: string[] = [];
        for (let index = 0; index < results.length; index += 1) {
          const result = results[index];
          const text = result?.[0]?.transcript.trim();
          if (!text) continue;
          if (!result.isFinal) preview.push(text);
          else if (index >= resultIndex && !committed.has(index)) {
            committed.add(index);
            finalized.push(text);
          }
        }
        if (finalized.length) onTranscript(finalized.join(' '));
        trailingInterim = preview.join(' ');
        setInterim(trailingInterim);
      };
      session.current = current;
      setStatus('starting');
      current.start();
    } catch {
      if (id === operation.current) {
        session.current = null;
        setInterim('');
        setStatus('error');
      }
    }
  };

  const install = async () => {
    if (!Recognition?.install || disabled || status !== 'downloadable') return;
    const id = ++operation.current;
    setStatus('installing');
    try {
      const installed = await Recognition.install({ langs: [languageTag], processLocally: true });
      if (id === operation.current) setStatus(installed ? 'ready' : 'error');
    } catch {
      if (id === operation.current) setStatus('error');
    }
  };

  const dismiss = useCallback(() => {
    cancel();
    setInterim('');
    setStatus('idle');
  }, [cancel]);

  return { supported: Boolean(Recognition), status, active, interim, toggle, install, dismiss };
}
