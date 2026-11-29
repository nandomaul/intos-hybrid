export type QuestPlatform =
  | 'youtube'
  | 'instagram'
  | 'tiktok'
  | 'facebook'
  | 'linkedin'
  | 'x'
  | 'threads'
  | 'pinterest';

export type QuestActionState =
  | 'MAKE_NOW'
  | 'VALIDATE_ONLY'
  | 'RESEARCH_MORE'
  | 'COLLECT_EVIDENCE';

export type QuestConfidenceBand =
  | 'HIGH'
  | 'MEDIUM_HIGH'
  | 'MEDIUM'
  | 'LOW'
  | 'INSUFFICIENT';

export type ExperimentStatus = 'DRAFT' | 'RUNNING' | 'COMPLETED' | 'CANCELLED';
export type ExperimentOutcome = 'PASS' | 'FAIL' | 'INCONCLUSIVE' | 'CANCELLED';

export type DecisionAction =
  | 'BUILD'
  | 'PROTOTYPE'
  | 'TEST_CONTENT'
  | 'RESEARCH_MORE'
  | 'REWORK'
  | 'HOLD'
  | 'ARCHIVE'
  | 'KILL';

export interface QuestExperimentTemplate {
  hypothesis: string;
  experimentType: 'SHORT_VIDEO' | 'STORYBOARD' | 'LANDING_PAGE' | 'INTERVIEW' | 'MANUAL_SERVICE';
  format: string;
  targetAudience: string;
  plannedCost: number | null;
  plannedHours: number | null;
  minimumExposures: number | null;
  materials: string[];
  behavioralMetrics: string[];
  vanityMetrics: string[];
  successCriteria: string[];
  nextStep: string;
}

export interface QuestItem {
  id: string | null;
  candidateId: string | null;
  rank: number;
  title: string;
  summary: string;
  platform: QuestPlatform;
  formatLabel: string;
  algorithmSignals: string[];
  actionState: QuestActionState;
  confidenceBand: QuestConfidenceBand;
  confidenceLabel: string;
  confidenceReasons: string[];
  evidenceScore: number | null;
  evidence: string[];
  counterEvidence: string[];
  assumptions: string[];
  missingData: string[];
  invalidationTriggers: string[];
  experiment: QuestExperimentTemplate | null;
  isPrimary: boolean;
}

export interface QuestBoard {
  platform: QuestPlatform;
  generatedAt: string;
  methodVersion: string;
  boardStatus: 'READY' | 'PARTIAL' | 'EMPTY';
  disclosure: string;
  items: QuestItem[];
}

export interface ExperimentPlan {
  id: string;
  questId: string;
  status: ExperimentStatus;
  hypothesis: string;
  experimentType: QuestExperimentTemplate['experimentType'];
  format: string;
  targetAudience: string;
  plannedCost: number | null;
  plannedHours: number | null;
  minimumExposures: number | null;
  materials: string[];
  behavioralMetrics: string[];
  vanityMetrics: string[];
  successCriteria: string[];
  nextStep: string;
  frozenAt: string | null;
  createdAt?: string;
  updatedAt?: string;
  abTest?: {
    question: string;
    notes: string;
    fictional?: boolean;
    sourceQuote: string;
    variantA: string;
    variantB: string;
    metric: string;
    targetDeltaPp: number;
    inferenceSource: 'on_device' | 'in_cloud' | null;
  };
}

export interface ExperimentResult {
  id: string;
  experimentId: string;
  outcome: ExperimentOutcome;
  exposures: number | null;
  qualifiedActions: number | null;
  actualCost: number | null;
  actualHours: number | null;
  interpretation: string;
  recordedAt: string;
}

export interface VariantResult {
  visits: number;
  inquiries: number;
}

export interface ABExperimentResult {
  id: string;
  variantA: VariantResult;
  variantB: VariantResult;
  source: 'manual' | 'fictional';
  recordedAt: string;
}

export type ABDecisionAction = 'ADOPT_B' | 'KEEP_A' | 'CONTINUE_TESTING';

export interface ABExperimentDecision {
  id: string;
  action: ABDecisionAction;
  reason: string;
  result: ABExperimentResult;
  recordedAt: string;
}

export interface ABExperiment extends ExperimentPlan {
  abTest: NonNullable<ExperimentPlan['abTest']>;
  minimumExposures: number;
  status: 'RUNNING' | 'COMPLETED';
  frozenAt: string;
  result?: ABExperimentResult;
  decisions: ABExperimentDecision[];
}

export interface DecisionRecord {
  id: string;
  questId: string;
  experimentId: string | null;
  recommendedAction: DecisionAction;
  finalAction: DecisionAction | null;
  confidenceBand: QuestConfidenceBand;
  reasons: string[];
  evidence: string[];
  counterEvidence: string[];
  dataGaps: string[];
  nextTest: string;
  ownerReason: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface QuestMemoryEntry {
  id: string;
  questId: string;
  kind: 'DECISION' | 'OUTCOME' | 'LEARNING' | 'ASSUMPTION';
  title: string;
  detail: string;
  createdAt: string;
  experimentId?: ABExperiment['id'];
  decisionId?: ABExperimentDecision['id'];
}

export interface QuestSource {
  id: string;
  name: string;
  type: 'PUBLIC' | 'INTERNAL' | 'API' | 'OBSERVATION';
  records: number;
  status: 'CONNECTED' | 'DEMO' | 'NEEDS_REVIEW';
  lastUpdated: string;
  allowedForAnalysis: boolean;
  coverage: QuestPlatform[];
}

export interface QuestLabState {
  boards: Record<QuestPlatform, QuestBoard>;
  selectedPlatform: QuestPlatform;
  selectedQuestId: string | null;
  drafts: ExperimentPlan[];
  experiments: ExperimentPlan[];
  abExperiments: ABExperiment[];
  results: ExperimentResult[];
  decisions: DecisionRecord[];
  memory: QuestMemoryEntry[];
  sources: QuestSource[];
}
