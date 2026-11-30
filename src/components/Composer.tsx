import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  Image,
  Link,
  MapPin,
  Maximize2,
  MemoryStick,
  Mic,
  Settings2,
  Plus,
  Square,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { GROUP_BY_MODE, TOOL_GROUPS } from '../data/toolCatalog';
import { groupLabel, t, toolLabel } from '../i18n';
import { appleSpring, popSpring } from '../motion';
import type { AppLanguage, AttachmentItem, IntelligenceMode, ToolId } from '../types';
import { prepareReference } from '../decision/referenceImage';
import type { ResponseDepth } from '../decision/chatRuntime';
import { dictationCopy, useLocalDictation } from '../hooks/useLocalDictation';
import { MapContextChip } from './MapContextChip';
import type { MapChatPin } from '../decision/mapChatContext';
import '../toolDock.css';
import './contextDock.css';
import './composerClean.css';

interface ComposerProps {
  language: AppLanguage;
  mode: IntelligenceMode;
  activeTool: ToolId;
  projectName?: string;
  attachments: AttachmentItem[];
  chatPin?: MapChatPin;
  onRemoveChatPin?: () => void;
  thinking: boolean;
  disabled?: boolean;
  dismissSignal: string;
  responseDepth?: ResponseDepth;
  onResponseDepthChange?: (depth: ResponseDepth) => void;
  onToolChange: (toolId: ToolId) => void;
  onAttachmentsChange: (attachments: AttachmentItem[]) => void;
  onSend: (message: string) => void;
  onStop: () => void;
  onOpenFullView: (toolId: ToolId) => void;
  onRequestScrollToBottom: () => void;
}

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function positionAbove(button: HTMLButtonElement | null, width: number, gap = 12) {
  if (!button) return { left: 16, bottom: 100 };
  const rect = button.getBoundingClientRect();
  const safeWidth = Math.min(width, window.innerWidth - 24);
  const left = Math.max(12, Math.min(rect.left, window.innerWidth - safeWidth - 12));
  const bottom = Math.max(84, window.innerHeight - rect.top + gap);
  return { left, bottom };
}

function appendWords(draft: string, words: string): string {
  if (!words) return draft;
  return draft && !/\s$/.test(draft) ? draft + ' ' + words : draft + words;
}

function imagePreview(file: File): Promise<string | undefined> {
  if (['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return prepareReference(file).then(reference => reference.url, () => undefined);
  }
  if (!file.type.startsWith('image/') || file.size > 1_500_000) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

export function Composer({
  language,
  mode,
  activeTool,
  projectName,
  attachments,
  chatPin,
  onRemoveChatPin,
  thinking,
  disabled,
  dismissSignal,
  responseDepth = 'auto',
  onResponseDepthChange,
  onToolChange,
  onAttachmentsChange,
  onSend,
  onStop,
  onOpenFullView,
  onRequestScrollToBottom,
}: ComposerProps) {
  const [value, setValue] = useState('');
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [depthOpen, setDepthOpen] = useState(false);
  const [linkInputOpen, setLinkInputOpen] = useState(false);
  const [linkValue, setLinkValue] = useState('');
  const [locationInputOpen, setLocationInputOpen] = useState(false);
  const [locationQuery, setLocationQuery] = useState('Bogor');
  const [locationRadius, setLocationRadius] = useState(10);
  const [attachPosition, setAttachPosition] = useState({ left: 16, bottom: 100 });
  const [pickerPosition, setPickerPosition] = useState({ left: 16, bottom: 100 });

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const plusButtonRef = useRef<HTMLButtonElement>(null);
  const opportunityButtonRef = useRef<HTMLButtonElement>(null);
  const opportunityMenuId = useId();
  const depthButtonRef = useRef<HTMLButtonElement>(null);
  const depthId = useId();
  const dictationId = useId();
  const attachPopoverRef = useRef<HTMLDivElement>(null);
  const pickerPopoverRef = useRef<HTMLElement>(null);

  const opportunity = GROUP_BY_MODE.opportunity;
  const OpportunityIcon = opportunity.icon;
  const menuLabel = groupLabel('opportunity', language);
  const isIndonesian = language === 'id';
  const depthLabel = isIndonesian ? 'Kedalaman jawaban' : 'Response depth';
  const depthOptions = [
    { id: 'auto', title: isIndonesian ? 'Otomatis' : 'Auto', detail: isIndonesian ? 'Sesuaikan dengan pertanyaan' : 'Adapt to the question' },
    { id: 'brief', title: isIndonesian ? 'Ringkas' : 'Brief', detail: isIndonesian ? 'Fokus pada inti jawaban' : 'Focus on the key point' },
    { id: 'deep', title: isIndonesian ? 'Mendalam' : 'In depth', detail: isIndonesian ? 'Uraikan alasan dan langkah' : 'Explain the reasons and steps' },
  ] as const;
  const selectedDepthLabel = depthOptions.find(option => option.id === responseDepth)?.title ?? depthOptions[0].title;
  const appendTranscript = useCallback((text: string) => {
    setValue(current => appendWords(current, text));
  }, []);
  const dictation = useLocalDictation(language, dismissSignal, !!(thinking || disabled), appendTranscript);
  const dismissDictation = dictation.dismiss;
  const speech = dictationCopy[language];
  const visibleValue = appendWords(value, dictation.interim);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = '0px';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 152)}px`;
  }, [visibleValue]);

  useEffect(() => {
    setAttachMenuOpen(false);
    setPickerOpen(false);
    setDepthOpen(false);
    setLinkInputOpen(false);
    setLocationInputOpen(false);
  }, [dismissSignal, mode, activeTool]);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      const target = event.target as Node;
      const insideComposer = composerRef.current?.contains(target);
      const insideAttach = attachPopoverRef.current?.contains(target);
      const insidePicker = pickerPopoverRef.current?.contains(target);
      if (!insideComposer && !insideAttach) {
        setAttachMenuOpen(false);
        setLinkInputOpen(false);
        setLocationInputOpen(false);
      }
      if (!insideComposer && !insidePicker) setPickerOpen(false);
      if (!insideComposer) setDepthOpen(false);
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (pickerPopoverRef.current?.contains(document.activeElement)) opportunityButtonRef.current?.focus();
        if (document.getElementById(depthId)?.contains(document.activeElement)) {
          depthButtonRef.current?.focus();
        }
        setAttachMenuOpen(false);
        setPickerOpen(false);
        setDepthOpen(false);
        setLinkInputOpen(false);
        setLocationInputOpen(false);
        dismissDictation();
      }
    };

    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [depthId, dismissDictation]);

  useEffect(() => {
    if (!attachMenuOpen && !pickerOpen) return;

    const update = () => {
      if (attachMenuOpen) setAttachPosition(positionAbove(plusButtonRef.current, 330));
      if (pickerOpen) setPickerPosition(positionAbove(opportunityButtonRef.current, 410, 8));
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [attachMenuOpen, pickerOpen]);

  const submit = () => {
    const trimmed = visibleValue.trim();
    if ((!trimmed && attachments.length === 0) || thinking || disabled) return;
    const fallback = language === 'id'
      ? `Saya menambahkan ${attachments.length} item konteks.`
      : `I added ${attachments.length} context item${attachments.length === 1 ? '' : 's'}.`;
    dismissDictation();
    onSend(trimmed || fallback);
    setValue('');
    setDepthOpen(false);
    setAttachMenuOpen(false);
    setPickerOpen(false);
    onRequestScrollToBottom();
  };

  const handleFiles = async (files: File[], type: 'file' | 'image') => {
    if (!files.length) return;
    const next = await Promise.all(files.map(async (file) => ({
      id: uid(type),
      name: file.name,
      type,
      size: file.size,
      previewUrl: type === 'image' ? await imagePreview(file) : undefined,
    } as AttachmentItem)));
    onAttachmentsChange([...attachments, ...next]);
    setAttachMenuOpen(false);
  };

  const saveLink = () => {
    const link = linkValue.trim();
    if (!link) return;
    onAttachmentsChange([...attachments, { id: uid('link'), name: link, type: 'link' }]);
    setLinkValue('');
    setLinkInputOpen(false);
    setAttachMenuOpen(false);
  };

  const addMemory = () => {
    onAttachmentsChange([
      ...attachments,
      {
        id: uid('memory'),
        name: isIndonesian ? `Memori ${projectName || groupLabel(mode, language)}` : `${projectName || groupLabel(mode, language)} memory`,
        type: 'memory',
      },
    ]);
    setAttachMenuOpen(false);
  };

  const addLocation = () => {
    const query = locationQuery.trim() || (language === 'id' ? 'Lokasi dipilih' : 'Selected location');
    onAttachmentsChange([...attachments, {
      id: uid('location'),
      name: `${query} · ${locationRadius} km`,
      type: 'location',
      locationQuery: query,
      radiusKm: locationRadius,
    }]);
    setLocationInputOpen(false);
    setAttachMenuOpen(false);
  };

  const placeholder = useMemo(() => {
    if (projectName) return `${language === 'id' ? 'Tanya tentang' : 'Ask about'} ${projectName}…`;
    if (activeTool === 'ask-anything') return language === 'id' ? 'Tanya apa saja…' : 'Ask anything…';
    return `${language === 'id' ? 'Tanya' : 'Ask'} ${toolLabel(activeTool, language).toLowerCase()}…`;
  }, [activeTool, language, projectName]);

  const attachmentPopover = attachMenuOpen ? createPortal(
    <AnimatePresence>
      <motion.div
        ref={attachPopoverRef}
        className="attachment-menu-portal"
        style={attachPosition}
        initial={{ opacity: 0, scale: .985 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: .99 }}
        transition={popSpring}
      >
        <div className="attachment-menu-title"><strong>{t(language, 'addContext')}</strong><span>{t(language, 'addContextLead')}</span></div>
        <button onClick={() => fileInputRef.current?.click()}><span className="attachment-menu-icon"><FileText size={17} /></span><span><strong>{t(language, 'uploadFile')}</strong><small>{isIndonesian ? 'PDF, dokumen, atau lembar kerja' : 'PDF, document, or spreadsheet'}</small></span></button>
        <button onClick={() => imageInputRef.current?.click()}><span className="attachment-menu-icon"><Image size={17} /></span><span><strong>{t(language, 'addImage')}</strong><small>{isIndonesian ? 'Tangkapan layar atau referensi visual' : 'Screenshot or visual reference'}</small></span></button>
        <button onClick={() => setLinkInputOpen((current) => !current)}><span className="attachment-menu-icon"><Link size={17} /></span><span><strong>{t(language, 'addLink')}</strong><small>{isIndonesian ? 'Situs web atau sumber eksternal' : 'Website or external source'}</small></span></button>
        <AnimatePresence>
          {linkInputOpen && (
            <motion.div className="attachment-link-input" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={appleSpring}>
              <input value={linkValue} onChange={(event) => setLinkValue(event.target.value)} placeholder="https://…" autoFocus onKeyDown={(event) => { if (event.key === 'Enter') saveLink(); }} />
              <button type="button" onClick={saveLink} disabled={!linkValue.trim()} aria-label={t(language, 'addLink')}><ArrowUp size={14} /></button>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="attachment-menu-separator" />
        <button onClick={addMemory}><span className="attachment-menu-icon"><MemoryStick size={17} /></span><span><strong>{t(language, 'useMemory')}</strong><small>{language === 'id' ? 'Konteks basis atau proyek yang disetujui' : 'Approved base or project context'}</small></span></button>
        <button onClick={() => { setLocationInputOpen((current) => !current); setLinkInputOpen(false); }}><span className="attachment-menu-icon"><MapPin size={17} /></span><span><strong>{t(language, 'addLocation')}</strong><small>{language === 'id' ? 'Pilih area dan radius target' : 'Choose target area and radius'}</small></span></button>
        <AnimatePresence initial={false}>
          {locationInputOpen && (
            <motion.div className="attachment-location-editor" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: .16, ease: 'easeOut' }}>
              <label><span>{isIndonesian ? 'Wilayah' : 'Area'}</span><input value={locationQuery} onChange={(event) => setLocationQuery(event.target.value)} placeholder="Bogor" autoFocus /></label>
              <div className="attachment-radius-options">{[1, 5, 10, 25, 50].map((radius) => <button type="button" key={radius} className={locationRadius === radius ? 'is-active' : ''} onClick={() => setLocationRadius(radius)}>{radius} km</button>)}</div>
              <button type="button" className="attachment-location-confirm" onClick={addLocation}>{language === 'id' ? 'Tambahkan lokasi' : 'Add location'} <ArrowUp size={14} /></button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>,
    document.body,
  ) : null;

  const openOpportunityTool = (toolId: ToolId) => {
    onToolChange(toolId);
    setPickerOpen(false);
    opportunityButtonRef.current?.focus({ preventScroll: true });
  };

  const pickerPopover = createPortal(
    <AnimatePresence>
      {pickerOpen && (
        <motion.section
          ref={pickerPopoverRef}
          id={opportunityMenuId}
          className="context-picker-portal opportunity-picker"
          style={{ ...pickerPosition, maxHeight: `min(490px, calc(100dvh - ${pickerPosition.bottom + 12}px))` }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: .12 }}
          aria-label={menuLabel}
          role="region"
        >
          <header>
            <strong>{menuLabel}</strong>
            <button type="button" onClick={() => {
              setPickerOpen(false);
              opportunityButtonRef.current?.focus();
            }} aria-label={t(language, 'close')}><X size={16} /></button>
          </header>
          <div className="opportunity-picker-grid">
            {opportunity.tools.map(({ id, icon: Icon }) => <button type="button" key={id}
              aria-current={id === activeTool ? 'page' : undefined} onClick={() => openOpportunityTool(id)}>
              <Icon size={16} aria-hidden="true" /><span>{toolLabel(id, language)}</span>
            </button>)}
          </div>
          <div className="opportunity-picker-sections">
            {TOOL_GROUPS.filter(group => group.id !== 'general' && group.id !== 'opportunity').map(({ id, defaultTool, icon: Icon }) => <button type="button" key={id}
              aria-current={mode === id ? 'page' : undefined} onClick={() => openOpportunityTool(defaultTool)}>
              <Icon size={16} aria-hidden="true" /><span>{groupLabel(id, language)}</span><ChevronRight size={14} aria-hidden="true" />
            </button>)}
          </div>
        </motion.section>
      )}
    </AnimatePresence>,
    document.body,
  );

  return (
    <div className="composer-dock composer-v4 composer-clean" ref={composerRef}>
      <div className={`composer-shell ${thinking ? 'is-thinking' : ''}`}>
        <AnimatePresence initial={false}>
          {(attachments.length > 0 || chatPin) && (
            <motion.div className="attachment-strip" initial={{ opacity: 0, scale: .995 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .995 }} transition={{ duration: .12, ease: 'easeOut' }}>
              {chatPin && <MapContextChip pin={chatPin} language={language} onRemove={onRemoveChatPin} />}
              {attachments.map((attachment) => (
                <span className={`attachment-chip ${attachment.previewUrl ? 'has-preview' : ''}`} key={attachment.id}>
                  {attachment.previewUrl ? <img src={attachment.previewUrl} alt="" /> : attachment.type === 'file' && <FileText size={13} />}
                  {attachment.type === 'image' && !attachment.previewUrl && <Image size={13} />}
                  {attachment.type === 'link' && <Link size={13} />}
                  {attachment.type === 'memory' && <MemoryStick size={13} />}
                  {attachment.type === 'location' && <MapPin size={13} />}
                  <span>{attachment.name}</span>
                  <button type="button" aria-label={(isIndonesian ? 'Lepas lampiran ' : 'Remove attachment ') + attachment.name} onClick={() => onAttachmentsChange(attachments.filter((item) => item.id !== attachment.id))}><X size={12} /></button>
                </span>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <textarea
          ref={textareaRef}
          value={visibleValue}
          rows={1}
          onChange={(event) => {
            if (dictation.status !== 'idle') dismissDictation();
            setValue(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={isIndonesian ? 'Pesan' : 'Message'}
        />

        <div className="composer-controls-v4">
          <div className="composer-left-controls">
            <motion.button
              ref={plusButtonRef}
              className={attachMenuOpen ? 'round-control is-active' : 'round-control'}
              onClick={() => {
                setAttachMenuOpen((current) => !current);
                setPickerOpen(false);
                setDepthOpen(false);
              }}
              aria-label={isIndonesian ? 'Tambah konteks' : 'Add context'}
              aria-expanded={attachMenuOpen}
              whileTap={{ scale: 0.86 }}
            >
              <Plus size={19} />
            </motion.button>
            <input ref={fileInputRef} className="visually-hidden" type="file" tabIndex={-1} aria-hidden="true" multiple onChange={(event) => { void handleFiles(Array.from(event.target.files ?? []), 'file'); event.target.value = ''; }} />
            <input ref={imageInputRef} className="visually-hidden" type="file" tabIndex={-1} aria-hidden="true" accept="image/*" multiple onChange={(event) => { void handleFiles(Array.from(event.target.files ?? []), 'image'); event.target.value = ''; }} />

            <button
              ref={opportunityButtonRef}
              type="button"
              className={`base-launcher opportunity-launcher${pickerOpen ? ' is-active' : ''}`}
              onKeyDown={event => {
                if (event.key === 'Tab' && !event.shiftKey && pickerOpen) {
                  const first = pickerPopoverRef.current?.querySelector<HTMLButtonElement>('.opportunity-picker-grid button');
                  if (first) { event.preventDefault(); first.focus(); }
                }
              }}
              onClick={() => {
                textareaRef.current?.blur();
                setPickerOpen(current => !current);
                setAttachMenuOpen(false);
                setDepthOpen(false);
              }}
              aria-label={menuLabel}
              aria-controls={pickerOpen ? opportunityMenuId : undefined}
              aria-expanded={pickerOpen}
            >
              <span className="base-launcher-icon" style={{ '--context-accent': opportunity.accent } as React.CSSProperties}><OpportunityIcon size={16} aria-hidden="true" /></span>
              <span className="launcher-copy"><strong>{menuLabel}</strong></span>
              <ChevronDown size={13} aria-hidden="true" />
            </button>

          </div>

          <div className="composer-right-controls">
            {onResponseDepthChange && <div className="composer-control-anchor">
              <button
                ref={depthButtonRef}
                type="button"
                className="round-control composer-depth-control"
                data-composer-tooltip={depthOpen ? undefined : depthLabel + ' · ' + selectedDepthLabel}
                aria-label={depthLabel + ' · ' + selectedDepthLabel}
                aria-controls={depthOpen ? depthId : undefined}
                aria-expanded={depthOpen}
                onClick={() => {
                  setDepthOpen(current => !current);
                  setAttachMenuOpen(false);
                  setPickerOpen(false);
                  if (!dictation.active) dismissDictation();
                }}
              ><Settings2 size={18} aria-hidden="true" /></button>
              {depthOpen && <div className="composer-depth-menu" id={depthId} role="group" aria-label={depthLabel}>
                {depthOptions.map(option => <button type="button" key={option.id} aria-pressed={responseDepth === option.id}
                  onClick={() => {
                    onResponseDepthChange(option.id);
                    setDepthOpen(false);
                    depthButtonRef.current?.focus();
                  }}>
                  <span><strong>{option.title}</strong><small>{option.detail}</small></span>
                  {responseDepth === option.id && <Check size={15} aria-hidden="true" />}
                </button>)}
              </div>}
            </div>}

            {activeTool !== 'ask-anything' && (<motion.button
              className="round-control full-view-control"
              onClick={() => onOpenFullView(activeTool)}
              aria-label={(isIndonesian ? 'Buka layar penuh · ' : 'Open full view · ') + toolLabel(activeTool, language)}
              data-composer-tooltip={isIndonesian ? 'Buka layar penuh' : 'Open full view'}
              whileTap={{ scale: 0.86 }}
            >
              <Maximize2 size={17} aria-hidden="true" />
            </motion.button>)}

            {dictation.supported && <div className="composer-control-anchor">
              <button
                type="button"
                className={'round-control composer-mic-control' + (dictation.active ? ' is-listening' : '')}
                aria-label={dictation.active ? speech.stop : speech.action}
                aria-pressed={dictation.active}
                aria-describedby={dictation.status === 'idle' ? undefined : dictationId}
                data-composer-tooltip={dictation.status === 'idle' ? speech.action : undefined}
                disabled={thinking || disabled || ['checking', 'installing', 'stopping'].includes(dictation.status)}
                onClick={() => {
                  setDepthOpen(false);
                  setAttachMenuOpen(false);
                  setPickerOpen(false);
                  void dictation.toggle();
                }}
              ><Mic size={19} aria-hidden="true" /></button>
              {dictation.status !== 'idle' && <div className="composer-dictation-status">
                <div className="composer-dictation-line">
                  <span role="status" id={dictationId}>{speech[dictation.status]}</span>
                  {!dictation.active && <button type="button" className="composer-dictation-close" onClick={dismissDictation}
                    aria-label={isIndonesian ? 'Tutup status dikte' : 'Dismiss dictation status'}><X size={15} /></button>}
                </div>
                {dictation.status === 'downloadable' && <button type="button" className="composer-language-pack" onClick={() => void dictation.install()}>{speech.install}</button>}
              </div>}
            </div>}

            <motion.button
              className={`send-button-v4 ${thinking ? 'is-stop' : ''}`}
              onClick={thinking ? onStop : submit}
              disabled={!thinking && ((!visibleValue.trim() && attachments.length === 0) || disabled)}
              aria-label={thinking ? (isIndonesian ? 'Hentikan jawaban' : 'Stop response') : (isIndonesian ? 'Kirim pesan' : 'Send message')}
              whileTap={{ scale: 0.84 }}
            >
              {thinking ? <Square size={14} fill="currentColor" /> : <ArrowUp size={18} />}
            </motion.button>
          </div>
        </div>
      </div>
      <p className="composer-keyboard-tip" aria-hidden="true">
        {isIndonesian ? 'Enter untuk kirim · Shift+Enter untuk baris baru' : 'Enter to send · Shift+Enter for a new line'}
      </p>
      {attachmentPopover}
      {pickerPopover}
    </div>
  );
}
