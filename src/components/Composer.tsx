import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  Image,
  Link,
  MapPin,
  Maximize2,
  MemoryStick,
  Plus,
  Square,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { TOOL_BY_ID, TOOL_GROUPS } from '../data/toolCatalog';
import { groupLabel, t, toolLabel } from '../i18n';
import { appleSpring, popSpring } from '../motion';
import type { AppLanguage, AttachmentItem, IntelligenceMode, ToolId } from '../types';
import '../toolDock.css';
import './contextDock.css';

type PickerType = 'base' | 'view' | null;

interface ComposerProps {
  language: AppLanguage;
  mode: IntelligenceMode;
  activeTool: ToolId;
  projectName?: string;
  attachments: AttachmentItem[];
  thinking: boolean;
  disabled?: boolean;
  dismissSignal: string;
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

function imagePreview(file: File): Promise<string | undefined> {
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
  thinking,
  disabled,
  dismissSignal,
  onToolChange,
  onAttachmentsChange,
  onSend,
  onStop,
  onOpenFullView,
  onRequestScrollToBottom,
}: ComposerProps) {
  const [value, setValue] = useState('');
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState<PickerType>(null);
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
  const baseButtonRef = useRef<HTMLButtonElement>(null);
  const viewButtonRef = useRef<HTMLButtonElement>(null);
  const attachPopoverRef = useRef<HTMLDivElement>(null);
  const pickerPopoverRef = useRef<HTMLElement>(null);

  const selectedTool = TOOL_BY_ID[activeTool];
  const selectedGroup = TOOL_GROUPS.find((group) => group.id === mode) ?? TOOL_GROUPS[0];
  const SelectedGroupIcon = selectedGroup.icon;
  const SelectedToolIcon = selectedTool.icon;

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = '0px';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 152)}px`;
  }, [value]);

  useEffect(() => {
    setAttachMenuOpen(false);
    setPickerOpen(null);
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
      if (!insideComposer && !insidePicker) setPickerOpen(null);
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAttachMenuOpen(false);
        setPickerOpen(null);
        setLinkInputOpen(false);
        setLocationInputOpen(false);
      }
    };

    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  useEffect(() => {
    if (!attachMenuOpen && !pickerOpen) return;

    const update = () => {
      if (attachMenuOpen) setAttachPosition(positionAbove(plusButtonRef.current, 330));
      if (pickerOpen === 'base') setPickerPosition(positionAbove(baseButtonRef.current, 410));
      if (pickerOpen === 'view') setPickerPosition(positionAbove(viewButtonRef.current, 560));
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
    const trimmed = value.trim();
    if ((!trimmed && attachments.length === 0) || thinking || disabled) return;
    const fallback = language === 'id'
      ? `Saya menambahkan ${attachments.length} item konteks.`
      : `I added ${attachments.length} context item${attachments.length === 1 ? '' : 's'}.`;
    onSend(trimmed || fallback);
    setValue('');
    setAttachMenuOpen(false);
    setPickerOpen(null);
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
        name: projectName ? `${projectName} memory` : `${groupLabel(mode, language)} memory`,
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
        <button onClick={() => fileInputRef.current?.click()}><span className="attachment-menu-icon"><FileText size={17} /></span><span><strong>{t(language, 'uploadFile')}</strong><small>PDF, document, spreadsheet</small></span></button>
        <button onClick={() => imageInputRef.current?.click()}><span className="attachment-menu-icon"><Image size={17} /></span><span><strong>{t(language, 'addImage')}</strong><small>Screenshot or visual reference</small></span></button>
        <button onClick={() => setLinkInputOpen((current) => !current)}><span className="attachment-menu-icon"><Link size={17} /></span><span><strong>{t(language, 'addLink')}</strong><small>Website or external source</small></span></button>
        <AnimatePresence>
          {linkInputOpen && (
            <motion.div className="attachment-link-input" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={appleSpring}>
              <input value={linkValue} onChange={(event) => setLinkValue(event.target.value)} placeholder="https://…" autoFocus onKeyDown={(event) => { if (event.key === 'Enter') saveLink(); }} />
              <button onClick={saveLink} disabled={!linkValue.trim()}><ArrowUp size={14} /></button>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="attachment-menu-separator" />
        <button onClick={addMemory}><span className="attachment-menu-icon"><MemoryStick size={17} /></span><span><strong>{t(language, 'useMemory')}</strong><small>{language === 'id' ? 'Konteks basis atau proyek yang disetujui' : 'Approved base or project context'}</small></span></button>
        <button onClick={() => { setLocationInputOpen((current) => !current); setLinkInputOpen(false); }}><span className="attachment-menu-icon"><MapPin size={17} /></span><span><strong>{t(language, 'addLocation')}</strong><small>{language === 'id' ? 'Pilih area dan radius target' : 'Choose target area and radius'}</small></span></button>
        <AnimatePresence initial={false}>
          {locationInputOpen && (
            <motion.div className="attachment-location-editor" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: .16, ease: 'easeOut' }}>
              <label><span>{language === 'id' ? 'Area' : 'Area'}</span><input value={locationQuery} onChange={(event) => setLocationQuery(event.target.value)} placeholder="Bogor" autoFocus /></label>
              <div className="attachment-radius-options">{[1, 5, 10, 25, 50].map((radius) => <button type="button" key={radius} className={locationRadius === radius ? 'is-active' : ''} onClick={() => setLocationRadius(radius)}>{radius} km</button>)}</div>
              <button type="button" className="attachment-location-confirm" onClick={addLocation}>{language === 'id' ? 'Tambahkan lokasi' : 'Add location'} <ArrowUp size={14} /></button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>,
    document.body,
  ) : null;

  const pickerPopover = createPortal(
    <AnimatePresence>
      {pickerOpen && (
        <motion.section
          ref={pickerPopoverRef}
          className={`context-picker-portal ${pickerOpen === 'base' ? 'is-base-picker' : 'is-view-picker'}`}
          style={pickerPosition}
          initial={{ opacity: 0, scale: .99 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: .995 }}
          transition={popSpring}
        >
          <header>
            <div>
              <span>{pickerOpen === 'base' ? (language === 'id' ? 'Folder basis' : 'Base folder') : groupLabel(mode, language)}</span>
              <strong>{pickerOpen === 'base'
                ? (language === 'id' ? 'Pilih ruang kerja utama.' : 'Choose the main workspace.')
                : (language === 'id' ? 'Pilih sub-file yang mau dibuka.' : 'Choose the sub-file to open.')}
              </strong>
            </div>
            <motion.button onClick={() => setPickerOpen(null)} aria-label="Close" whileTap={{ scale: 0.86 }}><X size={16} /></motion.button>
          </header>

          {pickerOpen === 'base' ? (
            <div className="context-base-grid">
              {TOOL_GROUPS.map((group) => {
                const Icon = group.icon;
                const active = group.id === mode;
                return (
                  <motion.button
                    key={group.id}
                    className={active ? 'is-active' : ''}
                    onClick={() => {
                      onToolChange(group.defaultTool);
                      setPickerOpen(null);
                      onRequestScrollToBottom();
                    }}
                    whileTap={{ scale: 0.97 }}
                  >
                    <span style={{ '--context-accent': group.accent } as React.CSSProperties}><Icon size={17} /></span>
                    <div><strong>{groupLabel(group.id, language)}</strong><small>{group.tools.length} {language === 'id' ? 'sub-file' : 'sub-files'}</small></div>
                    <ChevronRight size={15} />
                  </motion.button>
                );
              })}
            </div>
          ) : (
            <div className="context-tool-grid">
              {selectedGroup.tools.map((tool) => {
                const Icon = tool.icon;
                const selected = tool.id === activeTool;
                return (
                  <motion.button
                    key={tool.id}
                    className={selected ? 'is-selected' : ''}
                    onClick={() => {
                      onToolChange(tool.id);
                      setPickerOpen(null);
                      onRequestScrollToBottom();
                    }}
                    whileTap={{ scale: 0.985 }}
                  >
                    <span><Icon size={16} /></span>
                    <div><strong>{toolLabel(tool.id, language)}</strong><small>{tool.description}</small></div>
                    <ChevronRight size={14} />
                  </motion.button>
                );
              })}
            </div>
          )}
        </motion.section>
      )}
    </AnimatePresence>,
    document.body,
  );

  return (
    <div className="composer-dock composer-v4" ref={composerRef}>
      <motion.div className={`composer-shell ${thinking ? 'is-thinking' : ''}`} transition={appleSpring}>
        <AnimatePresence initial={false}>
          {attachments.length > 0 && (
            <motion.div className="attachment-strip" initial={{ opacity: 0, scale: .995 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .995 }} transition={{ duration: .12, ease: 'easeOut' }}>
              {attachments.map((attachment) => (
                <span className={`attachment-chip ${attachment.previewUrl ? 'has-preview' : ''}`} key={attachment.id}>
                  {attachment.previewUrl ? <img src={attachment.previewUrl} alt="" /> : attachment.type === 'file' && <FileText size={13} />}
                  {attachment.type === 'image' && !attachment.previewUrl && <Image size={13} />}
                  {attachment.type === 'link' && <Link size={13} />}
                  {attachment.type === 'memory' && <MemoryStick size={13} />}
                  {attachment.type === 'location' && <MapPin size={13} />}
                  <span>{attachment.name}</span>
                  <button onClick={() => onAttachmentsChange(attachments.filter((item) => item.id !== attachment.id))}><X size={12} /></button>
                </span>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        <textarea
          ref={textareaRef}
          value={value}
          rows={1}
          onFocus={onRequestScrollToBottom}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
          placeholder={placeholder}
          disabled={disabled}
          aria-label="Message"
        />

        <div className="composer-controls-v4">
          <div className="composer-left-controls">
            <motion.button
              ref={plusButtonRef}
              className={attachMenuOpen ? 'round-control is-active' : 'round-control'}
              onClick={() => {
                setAttachMenuOpen((current) => !current);
                setPickerOpen(null);
              }}
              aria-label="Add context"
              whileTap={{ scale: 0.86 }}
            >
              <Plus size={19} />
            </motion.button>
            <input ref={fileInputRef} className="visually-hidden" type="file" multiple onChange={(event) => { void handleFiles(Array.from(event.target.files ?? []), 'file'); event.target.value = ''; }} />
            <input ref={imageInputRef} className="visually-hidden" type="file" accept="image/*" multiple onChange={(event) => { void handleFiles(Array.from(event.target.files ?? []), 'image'); event.target.value = ''; }} />

            <motion.button
              ref={baseButtonRef}
              className={pickerOpen === 'base' ? 'base-launcher is-active' : 'base-launcher'}
              onClick={() => {
                setPickerOpen((current) => current === 'base' ? null : 'base');
                setAttachMenuOpen(false);
              }}
              whileTap={{ scale: 0.98 }}
              aria-label={language === 'id' ? 'Pilih folder basis' : 'Choose base folder'}
            >
              <span className="base-launcher-icon" style={{ '--context-accent': selectedGroup.accent } as React.CSSProperties}><SelectedGroupIcon size={16} /></span>
              <span className="launcher-copy"><small>{language === 'id' ? 'Folder' : 'Base'}</small><strong>{groupLabel(selectedGroup.id, language)}</strong></span>
              <ChevronDown size={14} />
            </motion.button>

            <motion.button
              ref={viewButtonRef}
              className={pickerOpen === 'view' ? 'view-launcher is-active' : 'view-launcher'}
              onClick={() => {
                setPickerOpen((current) => current === 'view' ? null : 'view');
                setAttachMenuOpen(false);
              }}
              whileTap={{ scale: 0.98 }}
              aria-label={language === 'id' ? 'Pilih sub-file' : 'Choose sub-file'}
            >
              <span className="view-launcher-icon"><SelectedToolIcon size={16} /></span>
              <span className="launcher-copy"><small>{language === 'id' ? 'Sub-file' : 'View'}</small><strong>{toolLabel(selectedTool.id, language)}</strong></span>
              <ChevronDown size={14} />
            </motion.button>

            <motion.button
              className="round-control full-view-control"
              onClick={() => onOpenFullView(activeTool)}
              aria-label={`Open ${selectedTool.label} full view`}
              title={language === 'id' ? 'Buka layar penuh' : 'Open full view'}
              whileTap={{ scale: 0.86 }}
            >
              <Maximize2 size={16} />
            </motion.button>
          </div>

          <motion.button
            className={`send-button-v4 ${thinking ? 'is-stop' : ''}`}
            onClick={thinking ? onStop : submit}
            disabled={!thinking && ((!value.trim() && attachments.length === 0) || disabled)}
            aria-label={thinking ? 'Stop response' : 'Send message'}
            whileTap={{ scale: 0.84 }}
          >
            {thinking ? <Square size={14} fill="currentColor" /> : <ArrowUp size={18} />}
          </motion.button>
        </div>
      </motion.div>
      <p className="composer-disclaimer">{t(language, 'temporaryFiles')}</p>
      {attachmentPopover}
      {pickerPopover}
    </div>
  );
}
