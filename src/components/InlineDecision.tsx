import { useId, useState } from 'react';
import { ArrowUpRight, Check, ChevronRight, Clock3, Cloud, Copy, GitFork } from 'lucide-react';
import { formatElapsedTime } from '../chatTiming';
import type { AppLanguage, ChatMessage } from '../types';
import { ActionCanvas, type useDecisionTasks } from '../decision/ActionCanvas';
import { MessageTrendChart } from '../decision/MessageTrendChart';
import { isDemoSession } from '../decision/workspaceStorage';
import './inlineDecision.css';

type CopyFeedback = 'copied' | 'error' | undefined;

interface ResponseMetaProps {
  message: ChatMessage;
  user?: ChatMessage;
  language: AppLanguage;
  thinking: boolean;
  cloudTarget: string;
  onAction: (id: string) => void;
  onCopy: () => void;
  copyFeedback?: CopyFeedback;
}

interface Props extends ResponseMetaProps {
  tasks: ReturnType<typeof useDecisionTasks>;
  planOpen?: boolean;
}

const sourceLabels = {
  device: { id: 'AI di perangkat', en: 'On-device AI' },
  cloud: { id: 'AI daring', en: 'Cloud AI' },
  local: { id: 'Lokal', en: 'Local' },
};

export function ResponseMetadata({ message, user, language, thinking, cloudTarget, onAction, onCopy, copyFeedback }: ResponseMetaProps) {
  const disclosureId = useId();
  const [openPanel, setOpenPanel] = useState<'details' | 'cloud'>();
  const reply = message.decision;
  const elapsed = formatElapsedTime(message.durationMs, language);
  const inIndonesian = language === 'id';
  const hasCloud = !isDemoSession && Boolean(user && reply?.source === 'local' && reply.notice);
  const copyText = inIndonesian ? 'Salin jawaban' : 'Copy response';
  const copyState = copyFeedback === 'copied'
    ? inIndonesian ? 'Jawaban disalin' : 'Response copied'
    : inIndonesian ? 'Jawaban gagal disalin' : 'Could not copy response';
  const handleDisclosure = (panel: 'details' | 'cloud') => {
    setOpenPanel(current => current === panel ? undefined : panel);
  };

  return <div className="md-metadata">
    <div className="md-meta-row">
      <button className="md-copy" type="button" aria-label={copyText} title={copyFeedback ? copyState : copyText} onClick={onCopy}>
        {copyFeedback === 'copied' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      </button>
      {copyFeedback && <span className="md-sr-only" role="status">{copyState}</span>}
      {reply && <span className="md-source"><span className={`md-dot md-${reply.source}`} aria-hidden="true" />{message.sample ? (inIndonesian ? 'Balasan contoh' : 'Sample reply') : sourceLabels[reply.source][language]}</span>}
      {reply?.notice && <button className="md-disclosure" type="button" aria-expanded={openPanel === 'details'} aria-controls={openPanel === 'details' ? disclosureId : undefined} onClick={() => handleDisclosure('details')}>
        <ChevronRight size={13} aria-hidden="true" />{inIndonesian ? 'Detail' : 'Details'}
      </button>}
      {hasCloud && <button className="md-cloud-toggle" type="button" aria-expanded={openPanel === 'cloud'} aria-controls={openPanel === 'cloud' ? disclosureId : undefined} disabled={thinking} onClick={() => handleDisclosure('cloud')}>
        <Cloud size={14} aria-hidden="true" />{inIndonesian ? 'Coba AI daring' : 'Try with cloud'}
      </button>}
      {elapsed && <span className="md-elapsed" title={inIndonesian ? 'Lama respons' : 'Response time'}>
        <Clock3 size={13} aria-hidden="true" />{elapsed}
      </span>}
    </div>
    {openPanel === 'details' && reply?.notice && <p id={disclosureId} className="md-detail-panel">{reply.notice}</p>}
    {openPanel === 'cloud' && hasCloud && <div id={disclosureId} className="md-cloud-consent">
      <p>{inIndonesian
        ? `Izinkan ${cloudTarget} memproses teks pesan ini di server. Riwayat, tugas, dan lampiran tetap di perangkat.`
        : `Allow ${cloudTarget} to process this message’s text in the cloud. History, tasks, and attachments stay on this device.`}
      </p>
      <button type="button" className="md-allow" disabled={thinking} onClick={() => {
        setOpenPanel(undefined);
        onAction('decision-cloud:' + message.id);
      }}>{inIndonesian ? 'Izinkan untuk pesan ini' : 'Allow for this message'}</button>
      <button type="button" onClick={() => setOpenPanel(undefined)}>{inIndonesian ? 'Batal' : 'Cancel'}</button>
    </div>}
  </div>;
}

export function InlineDecision({ tasks, planOpen, ...response }: Props) {
  const { message, user, language, thinking, onAction } = response;
  const reply = message.decision;
  if (!reply) return <ResponseMetadata {...response} />;
  const image = user?.attachments?.find(item => item.id === message.referenceAttachmentId && item.type === 'image' && item.previewUrl);
  const localImage = image?.previewUrl ? { url: image.previewUrl, name: image.name } : undefined;
  const suggestions = [...new Set((reply.suggestions ?? []).filter((value): value is string =>
    typeof value === 'string' && /\p{L}/u.test(value)).map(value => value.trim()))];
  const canOpenMap = user && ['opportunities', 'experiment'].includes(reply.panel) && !!reply.options?.length;
  return <div className="message-decision-panel">
    <ResponseMetadata {...response} />
    {user && <MessageTrendChart text={user.content} language={language} />}
    {canOpenMap && <div className="md-workspace">
      <button type="button" onClick={() => onAction('decision-map:' + message.id)}>
        <GitFork size={15} aria-hidden="true" />{planOpen
          ? (language === 'id' ? 'Lihat rencana di atas' : 'View the plan above')
          : (language === 'id' ? 'Bandingkan pilihan dan lihat rencana' : 'Compare options and see the plan')}
      </button>
    </div>}
    <ActionCanvas kind={planOpen && reply.panel === 'opportunities' ? 'none' : reply.panel} reply={reply} taskState={tasks} imageRef={localImage} language={language}
      onExperiment={() => onAction('decision-experiment:' + message.id)}
      onDiscuss={value => onAction('prompt:' + value)} />
    {!!suggestions.length && <div className="md-suggestions">
      {suggestions.map(value => <button type="button" key={value} disabled={thinking} onClick={() => onAction('prompt:' + value)}>
        <span>{value}</span><ArrowUpRight size={14} aria-hidden="true" />
      </button>)}
    </div>}
  </div>;
}
