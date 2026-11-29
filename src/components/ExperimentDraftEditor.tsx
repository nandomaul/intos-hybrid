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
  isFictionalInput,
  hasPricingExample,
  makeManualReview,
  makeSampleReview,
  parseDraftResponse,
  pricingSampleInput,
  saveABDraft,
  type DraftInput,
  type DraftReview,
} from '../quest/draft';
import type { ChatExperimentEntry } from '../decision/experimentSeed';
import type { AppLanguage } from '../types';
import { isDemoSession } from '../decision/workspaceStorage';
import type { ExperimentPlan, QuestItem, QuestLabState } from '../quest/types';
import './experimentDraft.css';

export type ExperimentEntry = 'blank' | 'sample' | { draftId: string } | ChatExperimentEntry;

interface ExperimentDraftEditorProps {
  quest: QuestItem | undefined;
  drafts: ExperimentPlan[];
  entry?: ExperimentEntry;
  initialInput?: DraftInput;
  workspaceId?: string;
  language?: AppLanguage;
  onSaved: () => void;
  onStarted: (state: QuestLabState, experimentId: string) => void;
}

const englishDraftErrors: Record<string, string> = {
  'Isi pertanyaan keputusan dan catatan sumber.': 'Enter the decision question and source notes.',
  'Batasi pertanyaan hingga 300 karakter dan catatan hingga 4.000 karakter.': 'Keep the question within 300 characters and the notes within 4,000.',
  'Lengkapi hipotesis, dua varian, dan metrik utama.': 'Complete the hypothesis, both variants, and the primary metric.',
  'Jelaskan perbedaan kondisi A dan B.': 'Describe what changes between A and B.',
  'Kutip persis dari catatan sumber.': 'Use an exact quote from the source notes.',
  'Isi target di atas 0 hingga 100 poin persentase dan minimum observasi berupa bilangan bulat positif.': 'Enter a target greater than 0 and at most 100 percentage points, and a positive whole number of observations.',
  'Pilih Quest di papan sebelum menyimpan draft.': 'Choose a Quest from the board before saving a draft.',
  'Draft berubah di tab lain. Buka lagi draft dan coba kembali.': 'The draft changed in another tab. Reopen it to try again.',
  'Draft ini sudah tidak tersedia. Buka kembali draft tersimpan.': 'This draft is no longer available. Reopen a saved draft.',
  'Draft berubah di tab lain. Buka kembali dan periksa aturan terbaru.': 'The draft changed in another tab. Reopen it to review the latest rule.',
  'Simpan draft A/B yang valid sebelum memulai.': 'Save a valid A/B draft before starting.',
};

function inputForPlan(plan: ExperimentPlan): DraftInput {
  return { question: plan.abTest?.question ?? plan.hypothesis, notes: plan.abTest?.notes ?? '', fictional: plan.abTest?.fictional };
}

export function ExperimentDraftEditor({ quest, drafts, entry, initialInput, workspaceId, language = 'en', onSaved, onStarted }: ExperimentDraftEditorProps) {
  const copy = (english: string, indonesian: string) => language === 'id' ? indonesian : english;
  const errorInLanguage = (message: string, fallback = '') => language === 'id' ? message : englishDraftErrors[message] ?? fallback;
  const showFailure = (failure: unknown, fallback: string) => setError(failure instanceof Error && failure.constructor === Error
    ? errorInLanguage(failure.message, fallback) : fallback);
  const chatInput = typeof entry === 'object' && 'fromChat' in entry ? entry.input : undefined;
  const initialDraft = typeof entry === 'object' && 'draftId' in entry ? drafts.find((draft) => draft.id === entry.draftId) : undefined;
  const [fromChat, setFromChat] = useState(Boolean(chatInput));
  const [input, setInput] = useState(() => initialDraft
    ? inputForPlan(initialDraft)
    : chatInput ?? initialInput ?? (entry === 'sample' ? pricingSampleInput(language) : emptyDraftInput));
  const [saved, setSaved] = useState(initialDraft);
  const [review, setReview] = useState<DraftReview | null>(() =>
    initialDraft?.abTest ? makeManualReview(inputForPlan(initialDraft), initialDraft) : null);
  const [reviewOpen, setReviewOpen] = useState(Boolean(initialDraft?.abTest));
  const [allowCloud, setAllowCloud] = useState(false);
  const [busy, setBusy] = useState<'generate' | 'save' | 'start' | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const questId = saved?.questId ?? workspaceId ?? (fromChat ? 'decision-chat' : quest?.id);
  const isSample = isFictionalInput(input);
  const canStart = Boolean(saved?.abTest && !dirty);

  const openInput = (next: DraftInput, draft?: ExperimentPlan) => {
    setInput(next);
    setFromChat(false);
    setSaved(draft);
    setReview(draft?.abTest ? makeManualReview(next, draft) : null);
    setReviewOpen(Boolean(draft?.abTest));
    setDirty(false);
    setAllowCloud(false);
    setError('');
    setNotice('');
  };

  const editInput = (field: 'question' | 'notes', value: string) => {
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
    if (busy || isDemoSession) return;
    const validation = inputError(input);
    setError(validation && errorInLanguage(validation, copy('Check the question and notes.', 'Periksa pertanyaan dan catatan.')));
    setNotice('');
    if (validation) return;

    const processing = allowCloud ? 'allow-cloud-fallback' : 'private';
    setAllowCloud(false);
    setBusy('generate');
    try {
      const { experimentRuntime, hasFirebaseConfig, canUseCloudFallback } = await import('../firebase/experimentRuntime');
      if (!hasFirebaseConfig) {
        setError(copy('Firebase is unavailable. Use a manual draft or the included example.', 'Firebase belum terhubung. Kamu bisa lanjut dengan draf manual atau contoh.'));
        return;
      }
      if (allowCloud && !canUseCloudFallback) {
        setError(copy('Cloud access requires App Check on this domain. Write a manual draft or process it on your device.', 'Akses cloud memerlukan App Check untuk domain ini. Pilih proses di perangkat atau tulis draf manual.'));
        return;
      }
      let result;
      try {
        result = await experimentRuntime.generate(buildDraftPrompt(input, language), processing, draftResponseSchema);
      } catch {
        setError(allowCloud
          ? copy('The draft could not be generated. Check the connection and App Check before allowing cloud access again.', 'Draf belum terbentuk. Cek koneksi dan App Check, lalu izinkan cloud lagi jika ingin mencoba.')
          : copy('On-device AI is unavailable in this tab. Open Chrome with its local model ready, or write a manual draft.', 'AI perangkat belum siap pada tab ini. Buka di Chrome dengan model lokal siap, atau tulis draf manual.'));
        return;
      }
      setReview(parseDraftResponse(result.text, input, result.source));
      setDirty(true);
      setReviewOpen(true);
    } catch {
      setError(copy('AI did not return a valid draft. Try again or write it manually.', 'AI belum menghasilkan draf yang valid. Coba lagi atau tulis manual.'));
    } finally {
      setBusy(null);
    }
  };

  const writeManually = (useSample = false) => {
    const validation = inputError(input);
    setError(validation && errorInLanguage(validation, copy('Check the question and notes.', 'Periksa pertanyaan dan catatan.')));
    setNotice('');
    if (validation) return;
    setReview(useSample ? makeSampleReview(input, language) : review ?? makeManualReview(input, saved));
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
      setNotice(copy('Draft saved on this device.', 'Draf tersimpan di perangkat ini.'));
    } catch (failure) {
      showFailure(failure, copy('Could not save the draft. Check browser storage and try again.', 'Draf belum tersimpan. Periksa penyimpanan peramban, lalu coba lagi.'));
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
      showFailure(failure, copy('Could not start the experiment on this device.', 'Eksperimen belum bisa dimulai di perangkat ini.'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="algorithm-plan-card experiment-draft" aria-label={copy('Experiment draft', 'Draf eksperimen')}>
      <div className="experiment-draft-heading">
        <div>
          <h3>{reviewOpen ? copy('Review the experiment draft', 'Tinjau rancangan eksperimen') : copy('Plan an experiment', 'Siapkan eksperimen')}</h3>
          {isSample && <p>{copy('Fictional example', 'Contoh fiktif')}</p>}
          {fromChat && !reviewOpen && <p>{copy('Review the question and notes from chat before drafting the experiment.', 'Tinjau pertanyaan dan catatan dari chat sebelum membuat draf.')}</p>}
        </div>
        <button type="button" className="experiment-secondary" disabled={busy !== null}
          onClick={() => openInput(pricingSampleInput(language))}>{copy('Use pricing example', 'Pakai contoh harga')}</button>
      </div>
      {drafts.length > 0 && (
        <details className="experiment-saved" open={!reviewOpen || undefined}>
          <summary>{copy('Saved drafts', 'Draf tersimpan')} ({drafts.length})</summary>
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
            {review.inferenceSource === 'on_device' && copy('On-device AI', 'AI perangkat')}
            {review.inferenceSource === 'in_cloud' && copy('Cloud AI', 'AI cloud')}
            {!review.inferenceSource && (isSample ? copy('Example draft', 'Draf contoh') : copy('Manual draft', 'Draf manual'))}
            {saved && copy(' · Draft', ' · Draf')}
          </p>
          <fieldset className="experiment-fields" disabled={busy !== null}>
            <label>{copy('Hypothesis', 'Hipotesis')}
              <textarea rows={2} required maxLength={draftLimits.hypothesis} value={review.hypothesis}
                onChange={(event) => editReview('hypothesis', event.target.value)} />
            </label>
            <label>{copy('Quote from notes', 'Kutipan dari catatan')}
              <textarea rows={2} required maxLength={draftLimits.quote} value={review.sourceQuote}
                onChange={(event) => editReview('sourceQuote', event.target.value)} />
              <small>{copy('Copy the exact words from the source notes.', 'Salin kata-kata yang persis sama dari catatan sumber.')}</small>
            </label>
            <div className="experiment-field-row">
              <label>{copy('Variant A · Control', 'Varian A · Kondisi awal')}
                <textarea rows={2} required maxLength={draftLimits.variant} value={review.variantA}
                  onChange={(event) => editReview('variantA', event.target.value)} />
              </label>
              <label>{copy('Variant B · Change under test', 'Varian B · Perubahan yang diuji')}
                <textarea rows={2} required maxLength={draftLimits.variant} value={review.variantB}
                  onChange={(event) => editReview('variantB', event.target.value)} />
              </label>
            </div>
            <label>{copy('Primary metric (percentage)', 'Metrik utama (persentase)')}
              <input required maxLength={draftLimits.metric} value={review.metric}
                onChange={(event) => editReview('metric', event.target.value)} />
            </label>
            <div className="experiment-field-row">
              <label>{copy('Target difference (percentage points)', 'Target selisih (poin persentase)')}
                <input type="number" min="0" max="100" step="any" required value={review.targetDeltaPp}
                  onChange={(event) => editReview('targetDeltaPp', event.target.value)} />
              </label>
              <label>{copy('Minimum observations per variant', 'Minimum observasi tiap varian')}
                <input type="number" min="1" step="1" required value={review.minimumPerVariant}
                  onChange={(event) => editReview('minimumPerVariant', event.target.value)} />
              </label>
            </div>
          </fieldset>
          {Number(review.targetDeltaPp) > 0 && Number(review.minimumPerVariant) > 0 && (
            <div className="experiment-rule"><strong>{copy('Decision rule', 'Aturan keputusan')}</strong>
              <p>{decisionRule(Number(review.targetDeltaPp), Number(review.minimumPerVariant), language)}</p>
            </div>
          )}
          <div className="experiment-form-actions">
            {saved?.abTest && <button className={canStart ? 'algorithm-primary-action' : 'experiment-secondary'}
              type="button" disabled={busy !== null || !canStart}
              onClick={() => void start()}>{busy === 'start' ? copy('Starting…', 'Memulai…') : copy('Start experiment', 'Mulai eksperimen')}</button>}
            <button className={canStart ? 'experiment-secondary' : 'algorithm-primary-action'}
              type="submit" disabled={busy !== null || !questId}>
              {busy === 'save' ? copy('Saving…', 'Menyimpan…') : copy('Save draft', 'Simpan draf')}
            </button>
            <button className="experiment-secondary" type="button" disabled={busy !== null}
              onClick={() => { setReviewOpen(false); setError(''); setNotice(''); }}>{copy('Edit inputs', 'Ubah masukan')}</button>
            {saved && <button className="experiment-secondary" type="button" disabled={busy !== null}
              onClick={() => openInput(emptyDraftInput)}>{copy('New draft', 'Draf baru')}</button>}
          </div>
          {saved?.abTest && <p className="experiment-question">{dirty
            ? copy('Save your changes so the experiment uses the latest rule.', 'Simpan perubahan agar eksperimen memakai aturan terbaru.')
            : copy('The rule is locked when the experiment starts.', 'Aturan terkunci saat eksperimen dimulai.')}</p>}
        </form>
      ) : (
        <form className="experiment-form" onSubmit={(event) => void generate(event)}>
          <fieldset className="experiment-fields" disabled={busy !== null}>
            <label>{copy('What decision do you want to make?', 'Keputusan apa yang ingin kamu ambil?')}
              <input required maxLength={draftLimits.question} value={input.question}
                onChange={(event) => editInput('question', event.target.value)} />
            </label>
            <label>{copy('Notes to use', 'Catatan yang akan dipakai')}
              <textarea rows={4} required maxLength={draftLimits.notes} value={input.notes}
                onChange={(event) => editInput('notes', event.target.value)} />
            </label>
            {!isDemoSession && <div className="experiment-processing">
              <p><LockKeyhole size={15} /> {allowCloud ? copy('Cloud allowed for this request', 'Cloud diizinkan untuk permintaan ini') : copy('Process on this device', 'Proses di perangkat')}</p>
              <label>
                <input type="checkbox" checked={allowCloud} onChange={(event) => setAllowCloud(event.target.checked)} />
                <span><strong>{copy('Allow cloud fallback once', 'Izinkan cadangan cloud sekali')}</strong>
                  <small>{copy('If on-device AI is unavailable, send the question and notes above to Gemini in the cloud.', 'Jika AI perangkat tidak tersedia, kirim pertanyaan dan catatan di atas ke Gemini di cloud.')}</small>
                </span>
              </label>
            </div>}
          </fieldset>
          <div className="experiment-form-actions">
            {!isDemoSession && <button type="submit" className="algorithm-primary-action" disabled={busy !== null}>
              <FlaskConical size={16} /> {busy === 'generate' ? copy('Generating draft…', 'Menyusun draf…') : copy('Generate draft with AI', 'Buat draf dengan AI')}
            </button>}
            {hasPricingExample(input) && <button type="button" className={isDemoSession ? 'algorithm-primary-action' : 'experiment-secondary'} disabled={busy !== null}
              onClick={() => writeManually(true)}>{copy('Use example draft', 'Pakai draf contoh')}</button>}
            <button type="button" className="experiment-secondary" disabled={busy !== null}
              onClick={() => writeManually()}>{copy('Write manually', 'Tulis manual')}</button>
            {saved && <button type="button" className="experiment-secondary" disabled={busy !== null}
              onClick={() => openInput(emptyDraftInput)}>{copy('New draft', 'Draf baru')}</button>}
          </div>
        </form>
      )}
      {!questId && <p className="experiment-notice">{copy('Choose a Quest from the board to save a draft.', 'Pilih Quest di papan untuk menyimpan draf.')}</p>}
      {error && <p className="experiment-error" role="alert">{error}</p>}
      {notice && <p className="experiment-notice" role="status">{notice}</p>}
    </section>
  );
}
