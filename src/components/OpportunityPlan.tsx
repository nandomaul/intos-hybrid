import { useId, useState } from 'react';
import { Check, FlaskConical, Plus, Route, Star } from 'lucide-react';
import type { DecisionTask } from '../decision/taskStore';
import { workspaceStorage } from '../decision/workspaceStorage';
import type { DecisionReply } from '../decision/chatRuntime';
import type { AppLanguage, ChatMessage, Conversation } from '../types';
import './opportunityPlan.css';

export type OpportunityPlanOption = NonNullable<DecisionReply['options']>[number];

export interface OpportunityPlanSource {
  id: string;
  conversationId: string;
  question: string;
  evidence?: string;
  sample?: boolean;
  recommendation?: number;
  summary: string;
  options: OpportunityPlanOption[];
}

export function opportunityPlanSources(conversation?: Conversation): OpportunityPlanSource[] {
  if (!conversation) return [];
  const sources: OpportunityPlanSource[] = [];
  const earlierQuestions = new Map<string, { message: ChatMessage; index: number }>();

  for (const [index, message] of conversation.messages.entries()) {
    if (message.role === 'user') {
      earlierQuestions.set(message.id, { message, index });
      continue;
    }

    const reply = message.decision;
    if (!reply || (reply.panel !== 'opportunities' && reply.panel !== 'experiment') || !message.replyTo) continue;
    const question = earlierQuestions.get(message.replyTo);
    if (!question?.message.content.trim()) continue;

    const options: OpportunityPlanOption[] = [];
    let recommendation: number | undefined;
    for (const [optionIndex, option] of (Array.isArray(reply.options) ? reply.options : []).entries()) {
      if (!option || typeof option.title !== 'string' || !/\p{L}/u.test(option.title) ||
          typeof option.action !== 'string' || !/\p{L}/u.test(option.action) ||
          typeof option.detail !== 'string') continue;
      const action = option.action.trim();
      if (options.some(entry => entry.action === action)) continue;
      if (optionIndex === reply.recommendation) recommendation = options.length;
      const { location, risk, testRule, followup } = option;
      options.push({ title: option.title.trim(), detail: option.detail.trim(), action, location, risk, testRule, followup });
      if (options.length === 4) break;
    }
    if (!options.length) continue;

    const quote = typeof reply.evidence === 'string' ? reply.evidence.trim() : '';
    const evidence = quote && Array.from(earlierQuestions.values()).some(record =>
      record.index <= question.index && record.message.content.includes(quote)) ? quote : undefined;
    sources.push({
      id: message.id,
      sample: !!question.message.sample,
      conversationId: conversation.id,
      question: question.message.content.trim(),
      evidence,
      recommendation,
      summary: reply.text || message.content,
      options,
    });
  }
  return sources.reverse();
}

interface PlanPreference {
  focused: number;
  priority: number | null;
}

const sessionPreferences = new Map<string, PlanPreference>();

function preferenceKey(source: OpportunityPlanSource) {
  return 'intos.decision.plan.v1.' + JSON.stringify([source.conversationId, source.id]);
}

function readPreference(key: string, startingIndex: number): PlanPreference {
  const inMemory = sessionPreferences.get(key);
  if (inMemory) return inMemory;
  try {
    const saved = JSON.parse(workspaceStorage().getItem(key) ?? 'null');
    if (Number.isInteger(saved?.focused) && (saved.priority === null || Number.isInteger(saved.priority))) {
      return { focused: saved.focused, priority: saved.priority };
    }
  } catch { /* A malformed or unavailable record can safely start with the first option. */ }
  return { focused: startingIndex, priority: null };
}

function questionLabel(question: string) {
  return question.match(/[^.!?\n]+\?+/gu)?.at(-1)?.trim() || question;
}

const copy = {
  id: {
    title: 'Pilihan dan rencana aksi', empty: 'Lihat rekomendasi, risiko, dan cara menguji satu peluang.',
    example: 'Lihat contoh peluang Bogor', mindmap: 'Peta pilihan', roadmap: 'Rencana aksi', recommendation: 'Saran awal',
    fit: 'Mengapa layak dicoba', risk: 'Risiko utama', rule: 'Kapan lanjut atau ubah', later: 'Jika uji berhasil',
    missingRule: 'Tentukan batas keberhasilan sebelum mulai. Risiko gagal masih perlu diukur.', map: 'Lihat lokasi',
    select: 'Pertanyaan dari chat', question: 'Pertanyaan', options: 'Pilihan',
    evidence: 'Catatan dari chat', next: 'Langkah berikutnya', task: 'Tambah ke tugas',
    added: 'Ada di daftar tugas', viewTasks: 'Buka daftar tugas',
    taskFailed: 'Tugas belum bisa ditambahkan.', test: 'Buat eksperimen',
    setPriority: 'Jadikan prioritas', priority: 'Prioritas', removePriority: 'Hapus prioritas',
    storageError: 'Pilihan belum tersimpan di browser.',
  },
  en: {
    title: 'Options and action plan', empty: 'See a recommendation, the main risk, and how to test an idea.',
    example: 'View the Bogor example', mindmap: 'Option map', roadmap: 'Action plan', recommendation: 'Suggested starting point',
    fit: 'Why it fits', risk: 'Main risk', rule: 'When to continue or revise', later: 'If the test succeeds',
    missingRule: 'Set a success threshold before starting. Failure risk still needs evidence.', map: 'View location',
    select: 'Question from chat', question: 'Question', options: 'Options',
    evidence: 'Note from chat', next: 'Next action', task: 'Add to tasks',
    added: 'Already in tasks', viewTasks: 'View task list',
    taskFailed: 'Could not add this task.', test: 'Create experiment',
    setPriority: 'Set as priority', priority: 'Priority', removePriority: 'Clear priority',
    storageError: 'The browser could not save your choice.',
  },
};

type PlanActions = {
  tasks: readonly DecisionTask[];
  language: AppLanguage;
  onAddTask: (title: string) => string | null;
  onExperiment: (source: OpportunityPlanSource, option: OpportunityPlanOption) => void;
  onViewTasks?: () => void;
  onViewLocation?: (location: string) => void;
  canViewLocation?: (location: string) => boolean;
};

interface OpportunityPlanProps extends PlanActions {
  sources: readonly OpportunityPlanSource[];
  preferredSourceId?: string;
  onSelectSource: (id: string) => void;
}

export function OpportunityPlan({ sources, preferredSourceId, onSelectSource, ...actions }: OpportunityPlanProps) {
  const labels = copy[actions.language];
  const titleId = useId();
  const source = sources.find(entry => entry.id === preferredSourceId) ?? sources[0];

  return <section className="opportunity-plan" aria-labelledby={titleId}>
    <header className="opportunity-plan__header">
      <h2 id={titleId}><Route size={18} aria-hidden="true" />{labels.title}</h2>
      {source?.sample && <small>{actions.language === 'id' ? 'Contoh fiktif' : 'Fictional example'}</small>}
      {sources.length > 1 && <select aria-label={labels.select} value={source?.id ?? ''}
        onChange={event => onSelectSource(event.target.value)}>
        {sources.map(entry => <option key={entry.id} value={entry.id}>
          {questionLabel(entry.question).slice(0, 100)}
        </option>)}
      </select>}
    </header>
    {source ? <PlanBranches key={preferenceKey(source)} source={source} {...actions} />
      : <div className="opportunity-plan__empty">
        <p>{labels.empty}</p>
      </div>}
  </section>;
}

function PlanBranches({ source, tasks, language, onAddTask, onExperiment, onViewTasks, onViewLocation, canViewLocation }: PlanActions & { source: OpportunityPlanSource }) {
  const labels = copy[language];
  const key = preferenceKey(source);
  const detailId = useId();
  const [preference, setPreference] = useState(() => readPreference(key, source.recommendation ?? 0));
  const [storageError, setStorageError] = useState(false);
  const [taskError, setTaskError] = useState(false);
  const [view, setView] = useState<'mindmap' | 'roadmap'>('mindmap');
  const selectedIndex = source.options[preference.focused] ? preference.focused : 0;
  const selected = source.options[selectedIndex];
  const prioritized = selectedIndex === preference.priority;
  const savedTask = tasks.some(task => task.title.toLocaleLowerCase() === selected.action.toLocaleLowerCase());

  function savePreference(next: PlanPreference) {
    setPreference(next);
    try {
      workspaceStorage().setItem(key, JSON.stringify(next));
      sessionPreferences.delete(key);
      setStorageError(false);
    } catch {
      sessionPreferences.set(key, next);
      setStorageError(true);
    }
  }

  return <>
    <div className="opportunity-plan__summary">
      {source.recommendation !== undefined && source.options[source.recommendation] && <strong>
        {labels.recommendation} · {source.options[source.recommendation].title}
      </strong>}
      <p>{source.summary}</p>
    </div>
    <div className="opportunity-plan__switch">
      <button type="button" aria-pressed={view === 'mindmap'} onClick={() => setView('mindmap')}>{labels.mindmap}</button>
      <button type="button" aria-pressed={view === 'roadmap'} onClick={() => setView('roadmap')}>{labels.roadmap}</button>
    </div>
    <div className={`opportunity-plan__map is-${view}`}>
      {view === 'mindmap' && <div className="opportunity-plan__question">
        <span>{labels.question}</span>
        <h3>{questionLabel(source.question)}</h3>
      </div>}
      <ul className="opportunity-plan__options" aria-label={labels.options}>
        {source.options.map((option, index) => <li key={option.action}>
          <button type="button" aria-pressed={index === selectedIndex} aria-controls={detailId} onClick={() => {
            setTaskError(false);
            savePreference({ ...preference, focused: index });
          }}>
            <span>{option.title}{option.location && <small>{option.location}</small>}</span>
            {preference.priority === index && <Star size={14} fill="currentColor" role="img" aria-label={labels.priority} />}
          </button>
        </li>)}
      </ul>
    </div>
    <section className="opportunity-plan__detail" id={detailId} aria-label={selected.title}>
      <div className="opportunity-plan__option">
        <h3>{selected.title}</h3>
        {selected.location && <p className="opportunity-plan__location">{selected.location}
          {onViewLocation && canViewLocation?.(selected.location) && <button type="button" onClick={() => onViewLocation(selected.location!)}>{labels.map}</button>}
        </p>}
        {selected.detail && <><h4>{labels.fit}</h4><p>{selected.detail}</p></>}
        {selected.risk && <><h4>{labels.risk}</h4><p>{selected.risk}</p></>}
        {source.evidence && <details open>
          <summary>{labels.evidence}</summary>
          <blockquote>{source.evidence}</blockquote>
        </details>}
      </div>
      <ol className="opportunity-plan__roadmap">
        <li><strong>{labels.next}</strong><p>{selected.action}</p></li>
        <li><strong>{labels.rule}</strong><p>{selected.testRule || labels.missingRule}</p></li>
        {view === 'roadmap' && selected.followup && <li><strong>{labels.later}</strong><p>{selected.followup}</p></li>}
      </ol>
      <div className="opportunity-plan__buttons">
        <button type="button" className="opportunity-plan__task" disabled={savedTask && !onViewTasks} onClick={() => {
          if (savedTask) onViewTasks?.();
          else setTaskError(!onAddTask(selected.action));
        }}>
          {savedTask ? <Check size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
          {savedTask ? (onViewTasks ? labels.viewTasks : labels.added) : labels.task}
        </button>
        <button type="button" onClick={() => onExperiment(source, selected)}>
          <FlaskConical size={15} aria-hidden="true" />{labels.test}
        </button>
        <button type="button" title={prioritized ? labels.removePriority : undefined}
          aria-pressed={prioritized} onClick={() => savePreference({ focused: selectedIndex, priority: prioritized ? null : selectedIndex })}>
          <Star size={15} aria-hidden="true" fill={prioritized ? 'currentColor' : 'none'} />{prioritized ? labels.priority : labels.setPriority}
        </button>
      </div>
      {(storageError || taskError) && <p className="opportunity-plan__error" role="status">
        {storageError ? labels.storageError : labels.taskFailed}
      </p>}
    </section>
  </>;
}
