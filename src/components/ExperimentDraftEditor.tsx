import { useState, type FormEvent } from 'react';
import { ArrowRight, FlaskConical, LockKeyhole } from 'lucide-react';
import { startABExperiment } from '../quest/abExperiment';
import {
  buildDraftPrompt,
  decisionRule,
  draftLimits,
  draftResponseSchema,
  emptyDraftInput,
  inputError,
  isSampleInput,
  makeManualReview,
  makeSampleReview,
  parseDraftResponse,
  sampleInput,
  saveABDraft,
  type DraftInput,
  type DraftReview,
} from '../quest/draft';
import type { ExperimentPlan, QuestItem, QuestLabState } from '../quest/types';
import './experimentDraft.css';

export type ExperimentEntry = 'blank' | 'sample' | { draftId: string };

interface ExperimentDraftEditorProps {
  quest: QuestItem | undefined;
  drafts: ExperimentPlan[];
  entry?: ExperimentEntry;
  onSaved: () => void;
  onStarted: (state: QuestLabState, experimentId: string) => void;
}

function inputForPlan(plan: ExperimentPlan): DraftInput {
  return { question: plan.abTest?.question ?? plan.hypothesis, notes: plan.abTest?.notes ?? '' };
}

export function ExperimentDraftEditor({ quest, drafts, entry, onSaved, onStarted }: ExperimentDraftEditorProps) {
  const initialDraft = typeof entry === 'object' ? drafts.find((draft) => draft.id === entry.draftId) : undefined;
  const [input, setInput] = useState(() => initialDraft
    ? inputForPlan(initialDraft)
    : entry === 'sample' ? sampleInput : emptyDraftInput);
  const [saved, setSaved] = useState(initialDraft);
  const [review, setReview] = useState<DraftReview | null>(() =>
    initialDraft?.abTest ? makeManualReview(inputForPlan(initialDraft), initialDraft) : null);
  const [reviewOpen, setReviewOpen] = useState(Boolean(initialDraft?.abTest));
  const [allowCloud, setAllowCloud] = useState(false);
  const [busy, setBusy] = useState<'generate' | 'save' | 'start' | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const questId = saved?.questId ?? quest?.id;
  const isSample = isSampleInput(input);
  const canStart = Boolean(saved?.abTest && !dirty);

  const openInput = (next: DraftInput, draft?: ExperimentPlan) => {
    setInput(next);
    setSaved(draft);
    setReview(draft?.abTest ? makeManualReview(next, draft) : null);
    setReviewOpen(Boolean(draft?.abTest));
    setDirty(false);
    setAllowCloud(false);
    setError('');
    setNotice('');
  };

  const editInput = (field: keyof DraftInput, value: string) => {
    const nextInput = { ...input, [field]: value };
    setInput(nextInput);
    setDirty(true);
    setReview((current) => current && {
      ...current,
      sourceQuote: nextInput.notes.includes(current.sourceQuote) ? current.sourceQuote : makeManualReview(nextInput).sourceQuote,
      inferenceSource: null,
    });
    setAllowCloud(false);
    setError('');
    setNotice('');
  };

  const editReview = (field: Exclude<keyof DraftReview, 'inferenceSource'>, value: string) => {
    setReview((current) => current && { ...current, [field]: value });
    setDirty(true);
    setError('');
    setNotice('');
  };

  const generate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const validation = inputError(input);
    setError(validation);
    setNotice('');
    if (validation) return;

    const processing = allowCloud ? 'allow-cloud-fallback' : 'private';
    setAllowCloud(false);
    setBusy('generate');
    try {
      const { experimentRuntime, hasFirebaseConfig, canUseCloudFallback } = await import('../firebase/experimentRuntime');
      if (!hasFirebaseConfig) {
        setError('Firebase is not configured. Set up the Web App or write the draft manually.');
        return;
      }
      if (allowCloud && !canUseCloudFallback) {
        setError('Cloud fallback requires App Check for this domain. You can use on-device processing or write the draft manually.');
        return;
      }
      let result;
      try {
        result = await experimentRuntime.generate(buildDraftPrompt(input), processing, draftResponseSchema);
      } catch {
        setError(allowCloud
          ? 'Could not generate a draft. Check the connection and Firebase App Check, then allow cloud fallback again to retry.'
          : 'On-device drafting is unavailable in this tab. Try Google Chrome with Gemini Nano ready, or write the draft manually.');
        return;
      }
      setReview(parseDraftResponse(result.text, input, result.source));
      setDirty(true);
      setReviewOpen(true);
    } catch {
      setError('The AI draft could not be prepared. Try again or write it manually.');
    } finally {
      setBusy(null);
    }
  };

  const writeManually = (useSample = false) => {
    const validation = inputError(input);
    setError(validation);
    setNotice('');
    if (validation) return;
    setReview(useSample ? makeSampleReview() : review ?? makeManualReview(input, saved));
    if (useSample) setDirty(true);
    setReviewOpen(true);
    setAllowCloud(false);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !review || !questId) return;
    setBusy('save');
    setError('');
    setNotice('');
    try {
      const plan = await saveABDraft(questId, input, review, saved);
      setSaved(plan);
      setDirty(false);
      onSaved();
      setNotice('Draft saved on this device.');
    } catch (failure) {
      setError(failure instanceof Error && failure.constructor === Error
        ? failure.message
        : 'Could not save to this browser. Your edits are still here.');
    } finally {
      setBusy(null);
    }
  };

  const start = async () => {
    if (busy || dirty || !saved?.abTest) return;
    setBusy('start');
    setError('');
    try {
      const next = await startABExperiment(saved);
      onStarted(next, saved.id);
    } catch (failure) {
      setError(failure instanceof Error && failure.constructor === Error
        ? failure.message : 'Could not start the experiment on this device.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="algorithm-plan-card experiment-draft" aria-label="Experiment draft">
      <div className="experiment-draft-heading">
        <div>
          <h3>{reviewOpen ? 'Review experiment draft' : 'Plan an experiment'}</h3>
          {isSample && <p>Fictional sample</p>}
        </div>
        <button type="button" className="experiment-secondary" disabled={busy !== null}
          onClick={() => openInput(sampleInput)}>Try a Sample</button>
      </div>
      {drafts.length > 0 && (
        <details className="experiment-saved" open={!reviewOpen || undefined}>
          <summary>Saved drafts ({drafts.length})</summary>
          <ul>
            {drafts.map((draft) => (
              <li key={draft.id}>
                <button type="button" className="experiment-secondary"
                  disabled={busy !== null || saved?.id === draft.id}
                  onClick={() => openInput(inputForPlan(draft), draft)}>
                  <span>{draft.abTest?.question ?? draft.hypothesis}</span><ArrowRight size={14} />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {reviewOpen && review ? (
        <form className="experiment-form" onSubmit={(event) => void save(event)}>
          <p className="experiment-question">{input.question}</p>
          <p className="experiment-origin">
            {review.inferenceSource === 'on_device' && 'On-device'}
            {review.inferenceSource === 'in_cloud' && 'Cloud'}
            {!review.inferenceSource && (isSample ? 'Sample draft' : 'Manual draft')}
            {saved && ' · Draft'}
          </p>
          <fieldset className="experiment-fields" disabled={busy !== null}>
            <label>Hypothesis
              <textarea rows={2} required maxLength={draftLimits.hypothesis} value={review.hypothesis}
                onChange={(event) => editReview('hypothesis', event.target.value)} />
            </label>
            <label>Evidence quote
              <textarea rows={2} required maxLength={draftLimits.quote} value={review.sourceQuote}
                onChange={(event) => editReview('sourceQuote', event.target.value)} />
              <small>Use the exact words from the customer notes.</small>
            </label>
            <div className="experiment-field-row">
              <label>Variant A · Control
                <textarea rows={2} required maxLength={draftLimits.variant} value={review.variantA}
                  onChange={(event) => editReview('variantA', event.target.value)} />
              </label>
              <label>Variant B · Proposed change
                <textarea rows={2} required maxLength={draftLimits.variant} value={review.variantB}
                  onChange={(event) => editReview('variantB', event.target.value)} />
              </label>
            </div>
            <label>Primary rate
              <input required maxLength={draftLimits.metric} value={review.metric}
                onChange={(event) => editReview('metric', event.target.value)} />
            </label>
            <div className="experiment-field-row">
              <label>Target lift (percentage points)
                <input type="number" min="0" max="100" step="any" required value={review.targetDeltaPp}
                  onChange={(event) => editReview('targetDeltaPp', event.target.value)} />
              </label>
              <label>Minimum observations per variant
                <input type="number" min="1" step="1" required value={review.minimumPerVariant}
                  onChange={(event) => editReview('minimumPerVariant', event.target.value)} />
              </label>
            </div>
          </fieldset>
          {Number(review.targetDeltaPp) > 0 && Number(review.minimumPerVariant) > 0 && (
            <div className="experiment-rule"><strong>Decision rule</strong>
              <p>{decisionRule(Number(review.targetDeltaPp), Number(review.minimumPerVariant))}</p>
            </div>
          )}
          <div className="experiment-form-actions">
            {saved?.abTest && <button className={canStart ? 'algorithm-primary-action' : 'experiment-secondary'}
              type="button" disabled={busy !== null || !canStart}
              onClick={() => void start()}>{busy === 'start' ? 'Starting…' : 'Start experiment'}</button>}
            <button className={canStart ? 'experiment-secondary' : 'algorithm-primary-action'}
              type="submit" disabled={busy !== null || !questId}>
              {busy === 'save' ? 'Saving…' : 'Save draft'}
            </button>
            <button className="experiment-secondary" type="button" disabled={busy !== null}
              onClick={() => { setReviewOpen(false); setError(''); setNotice(''); }}>Edit inputs</button>
            {saved && <button className="experiment-secondary" type="button" disabled={busy !== null}
              onClick={() => openInput(emptyDraftInput)}>New draft</button>}
          </div>
          {saved?.abTest && <p className="experiment-question">{dirty
            ? 'Save your changes to start with the updated draft.'
            : 'Starting locks the rule for this experiment.'}</p>}
        </form>
      ) : (
        <form className="experiment-form" onSubmit={(event) => void generate(event)}>
          <fieldset className="experiment-fields" disabled={busy !== null}>
            <label>What are you deciding?
              <input required maxLength={draftLimits.question} value={input.question}
                onChange={(event) => editInput('question', event.target.value)} />
            </label>
            <label>Customer notes
              <textarea rows={4} required maxLength={draftLimits.notes} value={input.notes}
                onChange={(event) => editInput('notes', event.target.value)} />
            </label>
            <div className="experiment-processing">
              <p><LockKeyhole size={15} /> {allowCloud ? 'Cloud fallback allowed for this request' : 'Keep on this device'}</p>
              <label>
                <input type="checkbox" checked={allowCloud} onChange={(event) => setAllowCloud(event.target.checked)} />
                <span><strong>Allow cloud fallback</strong>
                  <small>If on-device processing is unavailable, send this question and notes to Gemini in the cloud.</small>
                </span>
              </label>
            </div>
          </fieldset>
          <div className="experiment-form-actions">
            <button type="submit" className="algorithm-primary-action" disabled={busy !== null}>
              <FlaskConical size={16} /> {busy === 'generate' ? 'Generating draft…' : 'Generate AI draft'}
            </button>
            {isSample && <button type="button" className="experiment-secondary" disabled={busy !== null}
              onClick={() => writeManually(true)}>Use sample draft</button>}
            <button type="button" className="experiment-secondary" disabled={busy !== null}
              onClick={() => writeManually()}>Write manually</button>
            {saved && <button type="button" className="experiment-secondary" disabled={busy !== null}
              onClick={() => openInput(emptyDraftInput)}>New draft</button>}
          </div>
        </form>
      )}
      {!questId && <p className="experiment-notice">Choose a Quest on the Multi-Quest Board to save a draft.</p>}
      {error && <p className="experiment-error" role="alert">{error}</p>}
      {notice && <p className="experiment-notice" role="status">{notice}</p>}
    </section>
  );
}
