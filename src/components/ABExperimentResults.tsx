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
import { decisionRule, isSampleInput } from '../quest/draft';
import type { ABDecisionAction, ABExperiment, ABExperimentResult, QuestLabState } from '../quest/types';
import './abExperiment.css';

type Counts = Pick<ABExperimentResult, 'variantA' | 'variantB'>;
type Fields = {
  variantA: { visits: string; inquiries: string };
  variantB: { visits: string; inquiries: string };
};

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const signedFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });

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

function savedRule(experiment: ABExperiment) {
  return decisionRule(experiment.abTest.targetDeltaPp, experiment.minimumExposures);
}

export function ABResultEvidence({ experiment, result, describeVariants = false }: {
  experiment: ABExperiment;
  result: Counts & Pick<ABExperimentResult, 'source'>;
  describeVariants?: boolean;
}) {
  const { rateA, rateB, deltaPp, verdict } = evaluateABResults(result, experiment.abTest.targetDeltaPp, experiment.minimumExposures);
  return (
    <div className="ab-result-evidence">
      <div className="ab-result-status">
        <strong>{verdict}</strong>
        {result.source === 'fictional' && <span>Fictional results</span>}
      </div>
      <dl className="ab-result-metrics">
        <div><dt>Variant A</dt><dd>{rateA === null ? '—' : numberFormat.format(rateA) + '%'}</dd>
          <dd>{numberFormat.format(result.variantA.inquiries)} / {numberFormat.format(result.variantA.visits)}</dd>
          {describeVariants && <dd className="ab-variant-description">{experiment.abTest.variantA}</dd>}</div>
        <div><dt>Variant B</dt><dd>{rateB === null ? '—' : numberFormat.format(rateB) + '%'}</dd>
          <dd>{numberFormat.format(result.variantB.inquiries)} / {numberFormat.format(result.variantB.visits)}</dd>
          {describeVariants && <dd className="ab-variant-description">{experiment.abTest.variantB}</dd>}</div>
        <div><dt>Difference B − A</dt><dd>{deltaPp === null ? '—' : signedFormat.format(deltaPp) + ' pp'}</dd></div>
      </dl>
    </div>
  );
}

export function ABExperimentResults({ experiment, onBack, onChange, onDecision }: {
  experiment: ABExperiment;
  onBack: () => void;
  onChange: (state: QuestLabState) => void;
  onDecision: (state: QuestLabState) => void;
}) {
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
  const invalid = counts ? resultsError(counts) : '';
  const input = counts && !invalid ? { ...counts, source } : null;
  const saved = result && input && sameABResults(input, result);
  const concluded = experiment.decisions.find((entry) => entry.result.id === result?.id);
  const useSample = isSampleInput(experiment.abTest);
  const inquiryLabel = useSample ? 'Qualified inquiries' : 'Qualified actions';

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
      setNotice('Results saved.');
      onChange(next);
    } catch (failure) {
      setError(failure instanceof Error && failure.constructor === Error
        ? failure.message : 'Could not save the results to this browser.');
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
      setError(failure instanceof Error && failure.constructor === Error
        ? failure.message : 'Could not save the decision to this browser.');
    } finally {
      setBusy(false);
    }
  };

  const showCounts = completed ? result : input;

  return (
    <section className="algorithm-plan-card experiment-draft ab-experiment" aria-label="A/B experiment">
      <div className="experiment-draft-heading">
        <div><h3>Results &amp; Decision</h3><p>{experiment.abTest.question}</p></div>
        <button type="button" className="experiment-secondary" disabled={busy} onClick={onBack}>Back to drafts</button>
      </div>
      <div className="experiment-rule"><strong>Locked rule · {experiment.abTest.metric}</strong><p>{savedRule(experiment)}</p></div>
      {!completed && (
        <form className="experiment-form" onSubmit={(event) => void saveResults(event)}>
          <div className="experiment-field-row ab-variants">
            {(['variantA', 'variantB'] as const).map((variant) => {
              const name = variant === 'variantA' ? 'Variant A' : 'Variant B';
              return <fieldset className="experiment-fields ab-variant" key={variant} disabled={busy || stale}>
                <legend>{name}</legend>
                <p>{experiment.abTest[variant]}</p>
                <label>Visits<input aria-label={name + ' visits'} type="number" min="0" step="1" required
                  value={fields[variant].visits} onChange={(event) => editField(variant, 'visits', event.target.value)} /></label>
                <label>{inquiryLabel}<input aria-label={name + ' ' + inquiryLabel.toLowerCase()} type="number" min="0" step="1" required
                  value={fields[variant].inquiries} onChange={(event) => editField(variant, 'inquiries', event.target.value)} /></label>
              </fieldset>;
            })}
          </div>
          {invalid && <p className="experiment-error" role="alert">{invalid}</p>}
          {stale && <p className="experiment-error" role="alert">Results changed in another tab. Reopen this experiment for the latest totals.</p>}
          <div className="experiment-form-actions">
            <button type="submit" className="algorithm-primary-action" disabled={busy || stale || !input || Boolean(saved)}>Save results</button>
            {useSample && <button type="button" className="experiment-secondary" disabled={busy || stale}
              onClick={() => {
                const clearing = source === 'fictional';
                setFields(fromCounts(clearing ? undefined : fictionalResults));
                setSource(clearing ? 'manual' : 'fictional');
                setError('');
                setNotice('');
              }}>{source === 'fictional' ? 'Enter observed results' : 'Use fictional results'}</button>}
          </div>
        </form>
      )}
      {showCounts && <ABResultEvidence experiment={experiment} result={showCounts} describeVariants={completed} />}
      {completed && concluded && (
        <div className="experiment-rule"><strong>{abDecisionLabels[concluded.action]}</strong><p>{concluded.reason}</p></div>
      )}
      {!completed && saved && !stale && (concluded ? (
        <p className="experiment-notice">{abDecisionLabels[concluded.action]} recorded. Update the totals when you have more observations.</p>
      ) : (
        <form className="experiment-form" onSubmit={(event) => void saveDecision(event)}>
          <fieldset className="experiment-fields" disabled={busy}>
            <label>Your decision
              <select required value={decision} onChange={(event) => { setDecision(event.target.value as ABDecisionAction | ''); setError(''); }}>
                <option value="">Choose an action</option>
                {Object.entries(abDecisionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <label>Reason<textarea required rows={3} maxLength={2000} value={reason}
              onChange={(event) => { setReason(event.target.value); setError(''); }} /></label>
          </fieldset>
          <div className="experiment-form-actions">
            <button type="submit" className="algorithm-primary-action" disabled={busy || !decision || !reason.trim()}>Record decision</button>
          </div>
        </form>
      ))}
      {error && <p className="experiment-error" role="alert">{error}</p>}
      {notice && <p className="experiment-notice" role="status">{notice}</p>}
    </section>
  );
}
