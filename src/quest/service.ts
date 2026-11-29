import { defaultQuestLabState } from './seed';
import { demoLanguage, isDemoSession, workspaceStorage } from '../decision/workspaceStorage';
import type {
  DecisionAction,
  DecisionRecord,
  ExperimentOutcome,
  ExperimentPlan,
  ExperimentResult,
  QuestBoard,
  QuestItem,
  QuestLabState,
  QuestPlatform,
} from './types';

export const QUEST_STORAGE_KEY = 'intos-hybrid:algorithm-quest-v2';
const API_ROOT = (import.meta.env.VITE_QUEST_API_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1';

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function cloneDefaultState(): QuestLabState {
  const state = JSON.parse(JSON.stringify(defaultQuestLabState)) as QuestLabState;
  if (!isDemoSession) return state;
  for (const board of Object.values(state.boards)) {
    board.items = [];
    board.boardStatus = 'EMPTY';
    board.disclosure = demoLanguage === 'id'
      ? 'Belum ada data untuk dianalisis pada sesi Labs ini.' : 'This Labs session has no data to analyze yet.';
  }
  state.selectedQuestId = null;
  state.sources = [];
  return state;
}

function readQuestState(): QuestLabState {
  const defaults = cloneDefaultState();
  const raw = workspaceStorage().getItem(QUEST_STORAGE_KEY);
  if (!raw) return defaults;
  const parsed = JSON.parse(raw) as Partial<QuestLabState>;
  const boards = { ...defaults.boards, ...(parsed.boards ?? {}) };
  const selectedPlatform = parsed.selectedPlatform && boards[parsed.selectedPlatform]
    ? parsed.selectedPlatform
    : defaults.selectedPlatform;
  const selectedBoard = boards[selectedPlatform];
  const selectedQuestId = selectedBoard.items.some((item) => item.id === parsed.selectedQuestId)
    ? parsed.selectedQuestId ?? null
    : selectedBoard.items[0]?.id ?? null;
  return {
    ...defaults,
    ...parsed,
    boards,
    selectedPlatform,
    selectedQuestId,
    drafts: parsed.drafts ?? defaults.drafts,
    experiments: parsed.experiments ?? defaults.experiments,
    abExperiments: parsed.abExperiments ?? defaults.abExperiments,
    results: parsed.results ?? defaults.results,
    decisions: parsed.decisions ?? defaults.decisions,
    memory: parsed.memory ?? defaults.memory,
    sources: parsed.sources ?? defaults.sources,
  };
}

export function loadQuestState(): QuestLabState {
  try {
    return readQuestState();
  } catch {
    return cloneDefaultState();
  }
}

export async function updateQuestState(update: (current: QuestLabState) => QuestLabState): Promise<QuestLabState> {
  const commit = () => {
    const current = readQuestState();
    const next = update(current);
    if (next !== current) workspaceStorage().setItem(QUEST_STORAGE_KEY, JSON.stringify(next));
    return next;
  };
  return !isDemoSession && navigator.locks ? navigator.locks.request(QUEST_STORAGE_KEY, commit) : commit();
}

function confidenceLabel(value: unknown) {
  const normalized = String(value || '').toUpperCase();
  const labels: Record<string, string> = {
    HIGH: 'Tinggi',
    MEDIUM_HIGH: 'Sedang–tinggi',
    MEDIUM: 'Sedang',
    LOW: 'Rendah',
    INSUFFICIENT: 'Data belum cukup',
  };
  return labels[normalized] || 'Data belum cukup';
}

function normalizeApiQuest(raw: any, rank: number, platform: QuestPlatform): QuestItem {
  const quest = raw?.quest ?? raw;
  if (!quest || (!quest.id && !quest.title)) {
    return cloneDefaultState().boards[platform].items[rank - 1];
  }
  const confidenceBand = String(raw?.confidence_band ?? quest.confidence_band ?? 'INSUFFICIENT').toUpperCase() as QuestItem['confidenceBand'];
  return {
    id: String(quest.id ?? `api-${platform}-${rank}`),
    candidateId: quest.candidate_id ? String(quest.candidate_id) : null,
    rank,
    title: String(quest.title || `Quest #${rank}`),
    summary: String(quest.recommended_action || quest.summary || quest.reason || 'Quest dari INTOS Quest API.'),
    platform,
    formatLabel: String(quest.format || quest.format_label || 'Platform-native format'),
    algorithmSignals: Array.isArray(quest.algorithm_signals) ? quest.algorithm_signals : ['Retention', 'Qualified action'],
    actionState: String(quest.state || 'RESEARCH_MORE').toUpperCase() as QuestItem['actionState'],
    confidenceBand,
    confidenceLabel: String(raw?.confidence_label || quest.confidence_label || confidenceLabel(confidenceBand)),
    confidenceReasons: Array.isArray(raw?.confidence_reasons || quest.confidence_reasons) ? (raw?.confidence_reasons || quest.confidence_reasons) : [],
    evidenceScore: typeof quest.score?.total_score === 'number' ? Math.round(quest.score.total_score) : typeof quest.score === 'number' ? Math.round(quest.score) : null,
    evidence: Array.isArray(quest.supporting_evidence) ? quest.supporting_evidence : Array.isArray(quest.evidence) ? quest.evidence : [],
    counterEvidence: Array.isArray(quest.counter_evidence) ? quest.counter_evidence : [],
    assumptions: Array.isArray(quest.assumptions) ? quest.assumptions : [],
    missingData: Array.isArray(quest.missing_data) ? quest.missing_data : [],
    invalidationTriggers: Array.isArray(quest.invalidation_triggers) ? quest.invalidation_triggers : [],
    experiment: null,
    isPrimary: Boolean(raw?.is_primary || quest.is_primary || rank === 1),
  };
}

function normalizeApiBoard(payload: any, platform: QuestPlatform): QuestBoard {
  const rawItems = Array.isArray(payload) ? payload : payload?.items ?? payload?.quests ?? [];
  const fallback = cloneDefaultState().boards[platform];
  const items = Array.from({ length: 5 }, (_, index) => {
    const raw = rawItems[index];
    return raw ? normalizeApiQuest(raw, index + 1, platform) : fallback.items[index];
  });
  const realCount = items.filter((item) => item.id).length;
  return {
    platform,
    generatedAt: payload?.generated_at || new Date().toISOString(),
    methodVersion: payload?.method_version || 'quest-stage5-v1',
    boardStatus: realCount === 5 ? 'READY' : realCount > 0 ? 'PARTIAL' : 'EMPTY',
    disclosure: payload?.disclosure || fallback.disclosure,
    items,
  };
}

async function fetchWithTimeout(url: string, timeout = 1800) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Quest API ${response.status}`);
    return await response.json();
  } finally {
    window.clearTimeout(timer);
  }
}

export async function loadBoardFromApi(platform: QuestPlatform): Promise<QuestBoard | null> {
  if (isDemoSession) return null;
  try {
    const payload = await fetchWithTimeout(`${API_ROOT}/quest-board?platform=${platform}`);
    return normalizeApiBoard(payload, platform);
  } catch {
    return null;
  }
}

export function createExperimentPlan(
  quest: Pick<QuestItem, 'id' | 'experiment'>,
  status: 'DRAFT' | 'RUNNING' = 'RUNNING',
): ExperimentPlan | null {
  if (!quest.id || !quest.experiment) return null;
  const timestamp = new Date().toISOString();
  return {
    id: uid('experiment'),
    questId: quest.id,
    status,
    hypothesis: quest.experiment.hypothesis,
    experimentType: quest.experiment.experimentType,
    format: quest.experiment.format,
    targetAudience: quest.experiment.targetAudience,
    plannedCost: quest.experiment.plannedCost,
    plannedHours: quest.experiment.plannedHours,
    minimumExposures: quest.experiment.minimumExposures,
    materials: quest.experiment.materials,
    behavioralMetrics: quest.experiment.behavioralMetrics,
    vanityMetrics: quest.experiment.vanityMetrics,
    successCriteria: quest.experiment.successCriteria,
    nextStep: quest.experiment.nextStep,
    frozenAt: status === 'RUNNING' ? timestamp : null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export async function saveSelectedQuestDraft(): Promise<ExperimentPlan['id'] | null> {
  let draftId: string | null = null;
  await updateQuestState((current) => {
    const quest = current.boards[current.selectedPlatform].items.find((item) => item.id === current.selectedQuestId);
    if (!quest?.id || !quest.experiment) return current;
    const existing = current.drafts.find((draft) => draft.questId === quest.id && !draft.abTest);
    if (existing) {
      draftId = existing.id;
      return current;
    }
    const draft = createExperimentPlan(quest, 'DRAFT');
    if (!draft) return current;
    draftId = draft.id;
    return { ...current, drafts: [draft, ...current.drafts] };
  });
  return draftId;
}

export function recordExperimentResult(
  plan: ExperimentPlan,
  outcome: ExperimentOutcome,
): ExperimentResult {
  return {
    id: uid('result'),
    experimentId: plan.id,
    outcome,
    exposures: outcome === 'CANCELLED' ? null : plan.minimumExposures,
    qualifiedActions: outcome === 'PASS' ? 4 : outcome === 'FAIL' ? 0 : null,
    actualCost: plan.plannedCost,
    actualHours: plan.plannedHours,
    interpretation:
      outcome === 'PASS'
        ? 'Behavioral evidence memenuhi kriteria awal yang dibekukan.'
        : outcome === 'FAIL'
          ? 'Eksperimen terukur tidak memenuhi behavioral target.'
          : outcome === 'INCONCLUSIVE'
            ? 'Denominator atau behavioral evidence belum cukup.'
            : 'Eksperimen dihentikan sebelum hasil dapat dinilai.',
    recordedAt: new Date().toISOString(),
  };
}

export function recommendDecision(
  quest: QuestItem,
  plan: ExperimentPlan | null,
  result: ExperimentResult | null,
): DecisionRecord {
  let recommendedAction: DecisionAction = 'RESEARCH_MORE';
  let reasons = ['Behavioral evidence belum cukup untuk keputusan yang lebih mahal.'];
  let nextTest = 'Lengkapi denominator dan behavioral measurement.';

  if (result?.outcome === 'PASS') {
    recommendedAction = quest.actionState === 'MAKE_NOW' ? 'BUILD' : quest.actionState === 'VALIDATE_ONLY' ? 'PROTOTYPE' : 'TEST_CONTENT';
    reasons = ['Hasil PASS diperiksa terhadap behavioral target yang dibekukan.', 'Vanity metrics tidak dipakai sebagai bukti utama.'];
    nextTest = quest.experiment?.nextStep || 'Jalankan versi berikutnya dengan scope yang sama.';
  } else if (result?.outcome === 'FAIL') {
    recommendedAction = 'REWORK';
    reasons = ['Eksperimen terukur pertama gagal memenuhi behavioral target.', 'Kebutuhan masih memiliki evidence, sehingga bentuk perlu diubah sebelum tes ulang.'];
    nextTest = 'Catat perubahan material sebelum menjalankan eksperimen kedua.';
  } else if (result?.outcome === 'CANCELLED') {
    recommendedAction = 'HOLD';
    reasons = ['Eksperimen dibatalkan sebelum hasil cukup.'];
    nextTest = 'Tinjau timing, kapasitas, biaya, dan dependensi.';
  }

  return {
    id: uid('decision'),
    questId: quest.id || `slot-${quest.rank}`,
    experimentId: plan?.id || null,
    recommendedAction,
    finalAction: null,
    confidenceBand: result ? 'MEDIUM' : 'INSUFFICIENT',
    reasons,
    evidence: quest.evidence,
    counterEvidence: quest.counterEvidence,
    dataGaps: quest.missingData,
    nextTest,
    ownerReason: '',
    createdAt: new Date().toISOString(),
    resolvedAt: null,
  };
}
