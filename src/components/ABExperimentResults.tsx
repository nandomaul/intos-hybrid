import { useState, type FormEvent } from 'react';
import {
  abDecisionLabels,
  evaluateABResults,
  fictionalResults,
  recordABDecision,
  resultsError,
  sameABResults,
  saveABResults,
} from '../quest/abExperiment';
import { decisionRule, hasPricingExample } from '../quest/draft';
import type { AppLanguage } from '../types';
import type { ABDecisionAction, ABExperiment, ABExperimentResult, QuestLabState } from '../quest/types';
import './abExperiment.css';

type Counts = Pick<ABExperimentResult, 'variantA' | 'variantB'>;
type Fields = {
  variantA: { visits: string; inquiries: string };
  variantB: { visits: string; inquiries: string };
};

const resultErrors: Record<string, string> = {
  'Masukkan bilangan bulat nol atau lebih.': 'Enter whole numbers of zero or more.',
  'Jumlah tindakan tidak boleh melebihi jumlah observasi.': 'The number of actions cannot exceed observations.',
  'Eksperimen ini telah ditutup.': 'This experiment has closed.',
  'Hasil telah berubah. Buka lagi eksperimen sebelum memperbaruinya.': 'The results changed. Reopen the experiment before updating them.',
  'Pilih keputusan dan isi alasan hingga 2.000 karakter.': 'Choose an action and add a reason of up to 2,000 characters.',
  'Hasil telah berubah. Buka lagi eksperimen dan tinjau sebelum mengambil keputusan.': 'The results changed. Reopen the experiment and review them before deciding.',
  'Keputusan untuk hasil ini sudah tercatat.': 'A decision has already been recorded for these results.',
};

const englishDecisions: Record<ABDecisionAction, string> = {
  ADOPT_B: 'Use B',
  KEEP_A: 'Keep A',
  CONTINUE_TESTING: 'Keep testing',
};

export function abDecisionLabel(action: ABDecisionAction, language: AppLanguage) {
  return (language === 'id' ? abDecisionLabels : englishDecisions)[action];
}

function formatNumbers(locale: string) {
  return {
    regular: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    signed: new Intl.NumberFormat(locale, { maximumFractionDigits: 2, signDisplay: 'exceptZero' }),
  };
}

const formatters = { en: formatNumbers('en-US'), id: formatNumbers('id-ID') };

function fromCounts(counts?: Counts): Fields {
  return {
    variantA: { visits: counts ? String(counts.variantA.visits) : '', inquiries: counts ? String(counts.variantA.inquiries) : '' },
    variantB: { visits: counts ? String(counts.variantB.visits) : '', inquiries: counts ? String(counts.variantB.inquiries) : '' },
  };
}

function readCounts(fields: Fields): Counts | null {
  if ([...Object.values(fields.variantA), ...Object.values(fields.variantB)].some((value) => !value.trim())) return null;
  return {
    variantA: { visits: Number(fields.variantA.visits), inquiries: Number(fields.variantA.inquiries) },
    variantB: { visits: Number(fields.variantB.visits), inquiries: Number(fields.variantB.inquiries) },
  };
}

function TargetChart({ rateA, rateB, lift, language }: { rateA: number; rateB: number; lift: number; language: AppLanguage }) {
  const copy = (en: string, id: string) => language === 'id' ? id : en;
  const { regular: numberFormat } = formatters[language];
  const targetB = rateA + lift;
  const axisMax = Math.max(10, Math.min(100, 10 * Math.ceil(Math.max(rateA, rateB, targetB) / 10)));
  return <figure className="ab-target-chart">
    <figcaption>{targetB <= 100 ? copy('Minimum target for B under the original rule', 'Target minimum B menurut aturan awal') : copy('The target for B exceeds 100% at the current rate for A', 'Target B melebihi 100% pada tingkat A saat ini')}
      {targetB <= 100 && <strong>{numberFormat.format(targetB)}%</strong>}
    </figcaption>
    <div className="ab-plot" aria-hidden="true">
      {([['A', rateA], ['B', rateB]] as const).map(([label, rate]) => <div className="ab-plot-row" key={label}>
        <span>{label}</span><div className="ab-track">
          <i style={{width: (rate / axisMax * 100) + '%'}}/>
          {label === 'B' && targetB <= 100 && <b style={{left: (targetB / axisMax * 100) + '%'}}/>}
        </div>
      </div>)}
      <div className="ab-ticks"><span>0%</span><span>{numberFormat.format(axisMax)}%</span></div>
    </div>
  </figure>;
}

export function ABResultEvidence({ experiment, result, describeVariants = false, language = 'en' }: {
  experiment: ABExperiment;
  result: Counts & Pick<ABExperimentResult, 'source'>;
  describeVariants?: boolean;
  language?: AppLanguage;
}) {
  const copy = (en: string, id: string) => language === 'id' ? id : en;
  const { regular: numberFormat, signed: signedFormat } = formatters[language];
  const { rateA, rateB, deltaPp, verdict } = evaluateABResults(result, experiment.abTest.targetDeltaPp, experiment.minimumExposures);
  return (
    <div className="ab-result-evidence">
      <div className="ab-result-status">
        <strong>{copy(verdict, { 'Threshold met': 'Target tercapai', 'Threshold not met': 'Target belum tercapai', 'Insufficient data': 'Observasi belum cukup' }[verdict])}</strong>
        <span>{result.source === 'fictional' ? copy('Fictional results', 'Hasil fiktif') : copy('Your observations', 'Observasi yang kamu masukkan')}</span>
      </div>
      <dl className="ab-result-metrics">
        <div><dt>{copy('Variant A', 'Varian A')}</dt><dd>{rateA === null ? '—' : numberFormat.format(rateA) + '%'}</dd>
          <dd>{numberFormat.format(result.variantA.inquiries)} / {numberFormat.format(result.variantA.visits)}</dd>
          {describeVariants && <dd className="ab-variant-description">{experiment.abTest.variantA}</dd>}</div>
        <div><dt>{copy('Variant B', 'Varian B')}</dt><dd>{rateB === null ? '—' : numberFormat.format(rateB) + '%'}</dd>
          <dd>{numberFormat.format(result.variantB.inquiries)} / {numberFormat.format(result.variantB.visits)}</dd>
          {describeVariants && <dd className="ab-variant-description">{experiment.abTest.variantB}</dd>}</div>
        <div><dt>{copy('Difference B − A', 'Selisih B − A')}</dt><dd>{deltaPp === null ? '—' : signedFormat.format(deltaPp) + ' pp'}</dd></div>
      </dl>
      {rateA !== null && rateB !== null && <TargetChart rateA={rateA} rateB={rateB} lift={experiment.abTest.targetDeltaPp} language={language} />}
      <p className="ab-result-caption">{copy('The target follows the rule you set. Statistical significance requires a separate analysis.', 'Target mengikuti aturan yang kamu tetapkan. Signifikansi statistik memerlukan analisis tersendiri.')}</p>
    </div>
  );
}

export function ABExperimentResults({ experiment, onBack, onChange, onDecision, language = 'en' }: {
  experiment: ABExperiment;
  onBack: () => void;
  onChange: (state: QuestLabState) => void;
  onDecision: (state: QuestLabState) => void;
  language?: AppLanguage;
}) {
  const copy = (en: string, id: string) => language === 'id' ? id : en;
  const errorInLanguage = (message: string, fallback = '') => language === 'id' ? message : resultErrors[message] ?? fallback;
  const failureCopy = (failure: unknown, fallback: string) => failure instanceof Error && failure.constructor === Error
    ? errorInLanguage(failure.message, fallback) : fallback;
  const [fields, setFields] = useState(() => fromCounts(experiment.result));
  const [source, setSource] = useState(experiment.result?.source ?? 'manual');
  const [baseResultId, setBaseResultId] = useState(experiment.result?.id);
  const [decision, setDecision] = useState<ABDecisionAction | ''>('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const result = experiment.result;
  const completed = experiment.status === 'COMPLETED';
  const stale = result?.id !== baseResultId;
  const counts = readCounts(fields);
  const validation = counts ? resultsError(counts) : '';
  const invalid = validation
    ? errorInLanguage(validation, copy('Check the observation counts.', 'Periksa jumlah observasi.')) : '';
  const input = counts && !validation ? { ...counts, source } : null;
  const saved = result && input && sameABResults(input, result);
  const concluded = experiment.decisions.find((entry) => entry.result.id === result?.id);
  const useSample = hasPricingExample(experiment.abTest);
  const inquiryLabel = useSample ? copy('Qualified inquiries', 'Calon pelanggan berkualitas') : copy('Actions measured', 'Tindakan sesuai metrik');

  const editField = (variant: keyof Fields, field: keyof Fields['variantA'], value: string) => {
    setFields((previous) => ({ ...previous, [variant]: { ...previous[variant], [field]: value } }));
    setError('');
    setNotice('');
  };

  const saveResults = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !input || stale) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const next = await saveABResults(experiment.id, input, baseResultId);
      setBaseResultId(next.abExperiments.find((item) => item.id === experiment.id)?.result?.id);
      setDecision('');
      setReason('');
      setNotice(copy('Results saved.', 'Hasil tersimpan.'));
      onChange(next);
    } catch (failure) {
      setError(failureCopy(failure, copy('Results could not be saved in this browser.', 'Hasil belum tersimpan di peramban ini.')));
    } finally {
      setBusy(false);
    }
  };

  const saveDecision = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || stale || !saved || !result || !decision || !reason.trim()) return;
    setBusy(true);
    setError('');
    try {
      const next = await recordABDecision(experiment.id, result.id, decision, reason);
      onDecision(next);
    } catch (failure) {
      setError(failureCopy(failure, copy('The decision could not be saved in this browser.', 'Keputusan belum tersimpan di peramban ini.')));
    } finally {
      setBusy(false);
    }
  };

  const showCounts = completed ? result : input;

  return (
    <section className="algorithm-plan-card experiment-draft ab-experiment" aria-label={copy('A/B experiment', 'Eksperimen A/B')}>
      <div className="experiment-draft-heading">
        <div><h3>{copy('Results and decision', 'Hasil dan keputusan')}</h3><p>{experiment.abTest.question}</p></div>
        <button type="button" className="experiment-secondary" disabled={busy} onClick={onBack}>{copy('Back to drafts', 'Kembali ke draf')}</button>
      </div>
      <div className="experiment-rule"><strong>{copy('Locked rule', 'Aturan terkunci')} · {experiment.abTest.metric}</strong><p>{decisionRule(experiment.abTest.targetDeltaPp, experiment.minimumExposures, language)}</p></div>
      {!completed && (
        <form className="experiment-form" onSubmit={(event) => void saveResults(event)}>
          <div className="experiment-field-row ab-variants">
            {(['variantA', 'variantB'] as const).map((variant) => {
              const suffix = variant === 'variantA' ? ' A' : ' B';
              const name = copy('Variant', 'Varian') + suffix;
              const observationLabel = useSample ? copy('Visits', 'Kunjungan') : copy('Observations', 'Jumlah observasi');
              return <fieldset className="experiment-fields ab-variant" key={variant} disabled={busy || stale}>
                <legend>{name}</legend>
                <p>{experiment.abTest[variant]}</p>
                <label>{observationLabel}<input aria-label={name + ' · ' + observationLabel} type="number" min="0" step="1" required
                  value={fields[variant].visits} onChange={(event) => editField(variant, 'visits', event.target.value)} /></label>
                <label>{inquiryLabel}<input aria-label={name + ' · ' + inquiryLabel} type="number" min="0" step="1" required
                  value={fields[variant].inquiries} onChange={(event) => editField(variant, 'inquiries', event.target.value)} /></label>
              </fieldset>;
            })}
          </div>
          {invalid && <p className="experiment-error" role="alert">{invalid}</p>}
          {stale && <p className="experiment-error" role="alert">{copy('These results changed in another tab. Reopen the experiment to see the latest counts.', 'Hasil berubah di tab lain. Buka kembali eksperimen untuk melihat jumlah terbaru.')}</p>}
          <div className="experiment-form-actions">
            <button type="submit" className="algorithm-primary-action" disabled={busy || stale || !input || Boolean(saved)}>{copy('Save results', 'Simpan hasil')}</button>
            {useSample && <button type="button" className="experiment-secondary" disabled={busy || stale}
              onClick={() => {
                const clearing = source === 'fictional';
                setFields(fromCounts(clearing ? undefined : fictionalResults));
                setSource(clearing ? 'manual' : 'fictional');
                setError('');
                setNotice('');
              }}>{source === 'fictional' ? copy('Enter your own observations', 'Isi observasi sendiri') : copy('Use sample results', 'Pakai hasil contoh')}</button>}
          </div>
        </form>
      )}
      {showCounts && <ABResultEvidence experiment={experiment} result={showCounts} describeVariants={completed} language={language} />}
      {completed && concluded && (
        <div className="experiment-rule"><strong>{abDecisionLabel(concluded.action, language)}</strong><p>{concluded.reason}</p></div>
      )}
      {!completed && saved && !stale && (concluded ? (
        <p className="experiment-notice">{abDecisionLabel(concluded.action, language)} · {copy('Recorded. Update the counts when you have more observations.', 'Tercatat. Perbarui jumlah setelah mendapat observasi tambahan.')}</p>
      ) : (
        <form className="experiment-form" onSubmit={(event) => void saveDecision(event)}>
          <fieldset className="experiment-fields" disabled={busy}>
            <label>{copy('Choose your decision', 'Pilih keputusanmu')}
              <select required value={decision} onChange={(event) => { setDecision(event.target.value as ABDecisionAction | ''); setError(''); }}>
                <option value="">{copy('Choose an action', 'Pilih tindakan')}</option>
                {(Object.keys(abDecisionLabels) as ABDecisionAction[]).map((key) => <option key={key} value={key}>{abDecisionLabel(key, language)}</option>)}
              </select>
            </label>
            <label>{copy('Reason for decision', 'Alasan keputusan')}<textarea required rows={3} maxLength={2000} value={reason}
              onChange={(event) => { setReason(event.target.value); setError(''); }} /></label>
          </fieldset>
          <div className="experiment-form-actions">
            <button type="submit" className="algorithm-primary-action" disabled={busy || !decision || !reason.trim()}>{copy('Save decision', 'Simpan keputusan')}</button>
          </div>
        </form>
      ))}
      {error && <p className="experiment-error" role="alert">{error}</p>}
      {notice && <p className="experiment-notice" role="status">{notice}</p>}
    </section>
  );
}
