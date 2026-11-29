import { updateQuestState } from './service';
import type {
  ABDecisionAction,
  ABExperiment,
  ABExperimentDecision,
  ABExperimentResult,
  ExperimentPlan,
  VariantResult,
} from './types';

type ABCounts = Pick<ABExperimentResult, 'variantA' | 'variantB'>;
type ResultInput = ABCounts & Pick<ABExperimentResult, 'source'>;

export const abDecisionLabels: Record<ABDecisionAction, string> = {
  ADOPT_B: 'Adopt B',
  KEEP_A: 'Keep A',
  CONTINUE_TESTING: 'Continue testing',
};

export const fictionalResults: ResultInput = {
  variantA: { visits: 200, inquiries: 12 },
  variantB: { visits: 200, inquiries: 18 },
  source: 'fictional',
};

export function resultsError({ variantA, variantB }: ABCounts) {
  for (const variant of [variantA, variantB]) {
    if (!Number.isSafeInteger(variant.visits) || !Number.isSafeInteger(variant.inquiries)
      || variant.visits < 0 || variant.inquiries < 0) return 'Enter whole numbers of zero or more.';
    if (variant.inquiries > variant.visits) return 'Qualified inquiries cannot exceed visits.';
  }
  return '';
}

function rate({ visits, inquiries }: VariantResult) {
  return visits === 0 ? null : 100 * (inquiries / visits);
}

function meetsTarget(numerator: bigint, denominator: bigint, target: number) {
  // Compare the counts' exact ratio to the saved decimal target before rounding for display.
  const [coefficient, exponent = '0'] = String(target).split('e');
  const [whole, fractional = ''] = coefficient.split('.');
  const scaledTarget = BigInt(whole + fractional);
  const power = Number(exponent) - fractional.length;
  if (power >= 0) return numerator >= denominator * scaledTarget * 10n ** BigInt(power);
  return numerator * 10n ** BigInt(-power) >= denominator * scaledTarget;
}

export function evaluateABResults(counts: ABCounts, targetDeltaPp: number, minimumPerVariant: number) {
  const error = resultsError(counts);
  if (error) throw new Error(error);
  const { variantA, variantB } = counts;
  const rateA = rate(variantA);
  const rateB = rate(variantB);
  if (rateA === null || rateB === null) {
    return { rateA, rateB, deltaPp: null, verdict: 'Insufficient data' } as const;
  }
  const visitsA = BigInt(variantA.visits);
  const visitsB = BigInt(variantB.visits);
  const numerator = 100n * (BigInt(variantB.inquiries) * visitsA - BigInt(variantA.inquiries) * visitsB);
  const denominator = visitsA * visitsB;
  const enoughData = variantA.visits >= minimumPerVariant && variantB.visits >= minimumPerVariant;
  const verdict = !enoughData ? 'Insufficient data'
    : meetsTarget(numerator, denominator, targetDeltaPp) ? 'Threshold met' : 'Threshold not met';
  return { rateA, rateB, deltaPp: Number(numerator) / Number(denominator), verdict } as const;
}

export function sameABResults(input: ResultInput, saved: ABExperimentResult) {
  return saved.source === input.source
    && saved.variantA.visits === input.variantA.visits && saved.variantB.visits === input.variantB.visits
    && saved.variantA.inquiries === input.variantA.inquiries && saved.variantB.inquiries === input.variantB.inquiries;
}

export function startABExperiment(draft: Pick<ExperimentPlan, 'id' | 'updatedAt'>) {
  return updateQuestState((current) => {
    const saved = current.drafts.find((plan) => plan.id === draft.id);
    if (!saved) {
      if (current.abExperiments.some((item) => item.id === draft.id)) return current;
      throw new Error('This draft is no longer available. Reopen a saved draft.');
    }
    if (saved.updatedAt !== draft.updatedAt) throw new Error('This draft changed in another tab. Reopen it to check the latest rule.');
    if (saved.status !== 'DRAFT' || !saved.abTest
      || saved.minimumExposures === null || !Number.isSafeInteger(saved.minimumExposures) || saved.minimumExposures < 1
      || !Number.isFinite(saved.abTest.targetDeltaPp) || saved.abTest.targetDeltaPp <= 0 || saved.abTest.targetDeltaPp > 100) {
      throw new Error('Save a valid A/B draft before starting.');
    }
    const now = new Date().toISOString();
    const experiment: ABExperiment = {
      ...saved,
      abTest: saved.abTest,
      minimumExposures: saved.minimumExposures,
      status: 'RUNNING',
      frozenAt: now,
      updatedAt: now,
      decisions: [],
    };
    return {
      ...current,
      drafts: current.drafts.filter((plan) => plan.id !== draft.id),
      abExperiments: [experiment, ...current.abExperiments],
    };
  });
}

export function saveABResults(experimentId: string, input: ResultInput, previousResultId?: string) {
  const error = resultsError(input);
  if (error) throw new Error(error);
  return updateQuestState((current) => {
    const experiment = current.abExperiments.find((item) => item.id === experimentId);
    if (!experiment || experiment.status !== 'RUNNING') throw new Error('This experiment has closed.');
    if (experiment.result && sameABResults(input, experiment.result)) return current;
    if (experiment.result?.id !== previousResultId) throw new Error('The saved results changed. Reopen the experiment before updating them.');
    const now = new Date().toISOString();
    const result: ABExperimentResult = { ...input, id: crypto.randomUUID(), recordedAt: now };
    return {
      ...current,
      abExperiments: current.abExperiments.map((item) =>
        item.id === experimentId ? { ...item, result, updatedAt: now } : item),
    };
  });
}

export function recordABDecision(experimentId: string, resultId: string, action: ABDecisionAction, reason: string) {
  const trimmedReason = reason.trim();
  if (!Object.hasOwn(abDecisionLabels, action) || !trimmedReason || trimmedReason.length > 2000) {
    throw new Error('Choose a decision and enter a reason of up to 2,000 characters.');
  }
  return updateQuestState((current) => {
    const experiment = current.abExperiments.find((item) => item.id === experimentId);
    if (!experiment?.result || experiment.result.id !== resultId) {
      throw new Error('The saved results changed. Reopen the experiment to review them before deciding.');
    }
    const recorded = experiment.decisions.find((item) => item.result.id === resultId);
    if (recorded) {
      if (recorded.action === action && recorded.reason === trimmedReason) return current;
      throw new Error('A decision is already recorded for these results.');
    }
    if (experiment.status !== 'RUNNING') throw new Error('This experiment has closed.');

    const now = new Date().toISOString();
    const decision: ABExperimentDecision = {
      id: crypto.randomUUID(),
      action,
      reason: trimmedReason,
      result: experiment.result,
      recordedAt: now,
    };
    const updated: ABExperiment = {
      ...experiment,
      status: action === 'CONTINUE_TESTING' ? 'RUNNING' : 'COMPLETED',
      updatedAt: now,
      decisions: [decision, ...experiment.decisions],
    };
    return {
      ...current,
      abExperiments: current.abExperiments.map((item) => item.id === experimentId ? updated : item),
      memory: [...current.memory, {
        id: decision.id,
        kind: 'DECISION',
        questId: experiment.questId,
        experimentId,
        decisionId: decision.id,
        title: `${abDecisionLabels[action]} · ${experiment.abTest.question}`,
        detail: decision.reason,
        createdAt: now,
      }],
    };
  });
}
