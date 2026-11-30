import { useEffect, useId, useState, type FormEvent } from 'react';
import { ClipboardCheck, CornerDownRight } from 'lucide-react';
import { workspaceStorage } from '../decision/workspaceStorage';
import { previewDecisions } from '../quest/previewDecisions';
import { loadQuestState, QUEST_STORAGE_KEY } from '../quest/service';
import type { ABDecisionAction, QuestLabState } from '../quest/types';
import type { AppLanguage } from '../types';
import './decisionReview.css';

interface ReviewTarget {
  id: string;
  title: string;
  detail?: string;
  savedAt?: string;
  source?: string;
}

interface Review {
  rating: number;
  note: string;
}

const storagePrefix = 'intos.decision.review.v1.';
const noteLimit = 400;
const outcomes: Record<AppLanguage, Record<ABDecisionAction, string>> = {
  id: { ADOPT_B: 'Pilih varian B', KEEP_A: 'Pertahankan varian A', CONTINUE_TESTING: 'Lanjutkan pengujian' },
  en: { ADOPT_B: 'Adopt variant B', KEEP_A: 'Keep variant A', CONTINUE_TESTING: 'Continue testing' },
};
const blankReview = { rating: 0, note: '' };

function loadReview(id: string): Review {
  try {
    const stored = JSON.parse(workspaceStorage().getItem(storagePrefix + id) ?? 'null');
    if (Number.isInteger(stored?.rating) && stored.rating >= 1 && stored.rating <= 5 && typeof stored.note === 'string') {
      return { rating: stored.rating, note: stored.note.slice(0, noteLimit) };
    }
  } catch { /* An unavailable or malformed saved review can start from a blank form. */ }
  return blankReview;
}

function decisionTargets(state: QuestLabState, language: AppLanguage): ReviewTarget[] {
  const id = language === 'id';
  const experiments = new Map(state.abExperiments.map(experiment => [experiment.id, experiment]));
  const records = state.memory.filter(entry => entry.kind === 'DECISION' && entry.title)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const entries = records.map(entry => {
    const experiment = entry.experimentId ? experiments.get(entry.experimentId) : undefined;
    const decision = experiment?.decisions.find(item => item.id === entry.decisionId);
    const sample = decision ? decision.result.source === 'fictional' || experiment?.abTest.fictional : false;
    return {
      id: entry.id,
      title: experiment && decision ? `${outcomes[language][decision.action]} · ${experiment.abTest.question}` : entry.title,
      detail: entry.detail,
      savedAt: entry.createdAt,
      source: sample ? (id ? 'Eksperimen contoh' : 'Sample experiment') : (id ? 'Keputusan tersimpan' : 'Saved decision'),
    };
  });
  const examples = entries.length ? [] : previewDecisions(language).map(example => ({
    id: example.id, title: example.title, detail: example.detail,
    source: id ? 'Contoh fiktif' : 'Fictional example',
  }));
  return [...entries, ...examples, {
    id: 'opportunity-recommendations',
    title: id ? 'Rekomendasi peluang' : 'Opportunity recommendations',
  }];
}

export function DecisionReview({ language, onImprove }: {
  language: AppLanguage;
  onImprove?: (prompt: string) => void;
}) {
  const id = language === 'id';
  const [quest, setQuest] = useState(loadQuestState);
  const [selected, setSelected] = useState<string>();
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === QUEST_STORAGE_KEY) setQuest(loadQuestState());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  const targets = decisionTargets(quest, language);
  const target = targets.find(entry => entry.id === selected) ?? targets[0];
  const savedDate = target.savedAt ? new Date(target.savedAt) : undefined;

  return <div className="decision-review">
    <header className="decision-review-intro">
      <ClipboardCheck size={21} aria-hidden="true" />
      <div>
        <h3>{id ? 'Tinjau kualitas keputusan' : 'Review decision quality'}</h3>
        <p>{id ? 'Nilai seberapa membantu keputusan ini. Gunakan catatanmu untuk memperbaiki rekomendasi berikutnya.' : 'Rate how useful the decision was. Use your feedback to improve the next recommendation.'}</p>
      </div>
    </header>
    <section className="decision-review-context">
      <label>{id ? 'Pilih keputusan' : 'Choose a decision'}
            <select value={target.id} onChange={event => setSelected(event.target.value)}>
              {targets.map(entry => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
            </select>
      </label>
      {target.detail && <div className="decision-review-record">
        <span>{target.source}{savedDate && !Number.isNaN(savedDate.getTime()) && <> · <time dateTime={target.savedAt}>{savedDate.toLocaleDateString(id ? 'id-ID' : 'en-US', { dateStyle: 'medium' })}</time></>}</span>
        <strong>{id ? 'Alasan keputusan' : 'Decision rationale'}</strong>
        <p>{target.detail}</p>
      </div>}
    </section>
    <ReviewForm key={target.id} target={target} language={language} onImprove={onImprove} />
  </div>;
}

function ReviewForm({ target, language, onImprove }: {
  target: ReviewTarget;
  language: AppLanguage;
  onImprove?: (prompt: string) => void;
}) {
  const id = language === 'id';
  const ratingGroup = useId();
  const [review, setReview] = useState(() => loadReview(target.id));
  const [status, setStatus] = useState<'saved' | 'error' | ''>(review.rating ? 'saved' : '');
  const low = review.rating > 0 && review.rating <= 3;
  const note = review.note.trim();

  function update(next: Partial<Review>) {
    setReview(previous => ({ ...previous, ...next }));
    setStatus('');
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!review.rating) return;
    try {
      workspaceStorage().setItem(storagePrefix + target.id, JSON.stringify({ rating: review.rating, note }));
      setStatus('saved');
    } catch {
      setStatus('error');
    }
  }

  function requestImprovement() {
    if (!onImprove || !note) return;
    const context = target.detail ? `\n${id ? 'Alasan sebelumnya' : 'Previous rationale'}: ${target.detail}` : '';
    onImprove(id
      ? `Tolong perbaiki rekomendasi untuk “${target.title}”. Nilai saya ${review.rating}/5.${context}\nYang perlu diperbaiki: ${note}\nBerikan rekomendasi dan langkah uji baru.`
      : `Improve the recommendation for “${target.title}”. I rated it ${review.rating}/5.${context}\nWhat to improve: ${note}\nGive a revised recommendation and a way to test it.`);
  }

  return <form className="decision-review-form" onSubmit={save}>
    <fieldset>
      <legend>{id ? 'Seberapa membantu keputusan ini?' : 'How useful was this decision?'}</legend>
      <div className="decision-review-rating">
        {[1, 2, 3, 4, 5].map(score => <label key={score}>
          <input type="radio" name={ratingGroup} value={score} checked={review.rating === score}
            aria-label={id ? `${score} dari 5` : `${score} out of 5`} onChange={() => update({ rating: score })} />
          <span aria-hidden="true">{score}</span>
        </label>)}
      </div>
      <div className="decision-review-scale" aria-hidden="true">
        <span>{id ? 'Belum membantu' : 'Not useful yet'}</span><span>{id ? 'Sangat membantu' : 'Very useful'}</span>
      </div>
    </fieldset>
    {review.rating > 0 && <label className="decision-review-note">
      {low ? (id ? 'Apa yang perlu ditingkatkan?' : 'What should be improved?') : (id ? 'Catatan (opsional)' : 'Note (optional)')}
      <textarea value={review.note} rows={3} maxLength={noteLimit}
        placeholder={low ? (id ? 'Contoh: tambahkan bukti permintaan dan perkiraan biaya.' : 'Example: add demand evidence and estimated costs.') : undefined}
        onChange={event => update({ note: event.target.value })} />
    </label>}
    <div className="decision-review-actions">
      <button type="submit" disabled={!review.rating}>{id ? 'Simpan penilaian' : 'Save review'}</button>
      {low && note && onImprove && <button type="button" className="decision-review-revise" onClick={requestImprovement}>
        <CornerDownRight size={15} aria-hidden="true" />{id ? 'Minta revisi di chat' : 'Request a revision in chat'}
      </button>}
    </div>
    {status && <p className="decision-review-status" role={status === 'error' ? 'alert' : 'status'}>
      {status === 'saved' ? (id ? 'Penilaian tersimpan di perangkat ini.' : 'Review saved on this device.')
        : (id ? 'Penilaian gagal disimpan.' : 'The review could not be saved.')}
    </p>}
  </form>;
}
