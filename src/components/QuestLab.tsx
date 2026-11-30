import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Check,
  CircleAlert,
  Database,
  FlaskConical,
  History,
  Layers3,
  LockKeyhole,
  Play,
  Radar,
  Scale,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { previewDecisions } from '../quest/previewDecisions';
import { decisionRule } from '../quest/draft';
import { QUEST_PLATFORMS } from '../quest/seed';
import {
  createExperimentPlan,
  loadQuestState,
  QUEST_STORAGE_KEY,
  recommendDecision,
  recordExperimentResult,
  updateQuestState,
} from '../quest/service';
import type {
  DecisionAction,
  ExperimentOutcome,
  QuestItem,
  QuestLabState,
  QuestMemoryEntry,
  QuestSource,
  QuestPlatform,
} from '../quest/types';
import { ExperimentDraftEditor, type ExperimentEntry } from './ExperimentDraftEditor';
import { ABExperimentResults, ABResultEvidence, abDecisionLabel } from './ABExperimentResults';
import type { AppLanguage } from '../types';
import { demoLanguage, isDemoSession } from '../decision/workspaceStorage';
import './questLab.css';

export type AlgorithmTab = 'board' | 'sources' | 'experiment' | 'memory';

const tabs: Array<{ id: AlgorithmTab; label: string; idLabel: string; icon: typeof Target }> = [
  { id: 'board', label: 'Multi-Quest Board', idLabel: 'Papan Quest', icon: Layers3 },
  { id: 'sources', label: 'Sources', idLabel: 'Sumber', icon: Database },
  { id: 'experiment', label: 'Experiment & Decision', idLabel: 'Eksperimen dan keputusan', icon: FlaskConical },
  { id: 'memory', label: 'Memory', idLabel: 'Memori', icon: History },
];

const englishActions: Record<DecisionAction, string> = {
  BUILD: 'Build',
  PROTOTYPE: 'Prototype',
  TEST_CONTENT: 'Test Content',
  RESEARCH_MORE: 'Research More',
  REWORK: 'Rework',
  HOLD: 'Hold',
  ARCHIVE: 'Archive',
  KILL: 'Kill',
};

const indonesianActions: Record<DecisionAction, string> = {
  BUILD: 'Bangun', PROTOTYPE: 'Buat prototipe', TEST_CONTENT: 'Uji konten', RESEARCH_MORE: 'Riset lebih lanjut',
  REWORK: 'Kerjakan ulang', HOLD: 'Tunda', ARCHIVE: 'Arsipkan', KILL: 'Hentikan',
};

const stateLabels: Record<QuestItem['actionState'], readonly [string, string]> = {
  MAKE_NOW: ['Make now', 'Buat sekarang'],
  VALIDATE_ONLY: ['Validate first', 'Uji dulu'],
  RESEARCH_MORE: ['Research more', 'Cari bukti'],
  COLLECT_EVIDENCE: ['Collect evidence', 'Kumpulkan bukti'],
};

const outcomes: Record<ExperimentOutcome, readonly [string, string]> = {
  PASS: ['Pass', 'Berhasil'], FAIL: ['Fail', 'Gagal'], INCONCLUSIVE: ['Inconclusive', 'Belum meyakinkan'], CANCELLED: ['Cancelled', 'Dibatalkan'],
};

const memoryKinds: Record<QuestMemoryEntry['kind'], readonly [string, string]> = {
  DECISION: ['Decision', 'Keputusan'], OUTCOME: ['Outcome', 'Hasil'], LEARNING: ['Learning', 'Pembelajaran'], ASSUMPTION: ['Assumption', 'Asumsi'],
};

const sourceTypes: Record<QuestSource['type'], readonly [string, string]> = {
  PUBLIC: ['Public', 'Publik'], INTERNAL: ['Internal', 'Internal'], API: ['API', 'API'], OBSERVATION: ['Observation', 'Observasi'],
};

const sourceStatuses: Record<QuestSource['status'], readonly [string, string]> = {
  CONNECTED: ['Connected', 'Terhubung'], DEMO: ['Demo', 'Demo'], NEEDS_REVIEW: ['Needs review', 'Perlu ditinjau'],
};

function formatMoney(value: number | null, language: AppLanguage) {
  if (value === null) return language === 'id' ? 'Belum diukur' : 'Not measured';
  return new Intl.NumberFormat(language === 'id' ? 'id-ID' : 'en-US', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string | null | undefined, language: AppLanguage) {
  if (!value) return language === 'id' ? 'Belum tersedia' : 'Unavailable';
  return new Intl.DateTimeFormat(language === 'id' ? 'id-ID' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function ListBlock({ title, items, empty, tone = 'neutral' }: { title: string; items: string[]; empty: string; tone?: string }) {
  return (
    <section className={`algorithm-list-block tone-${tone}`}>
      <h4>{title}</h4>
      {items.length ? <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul> : <p>{empty}</p>}
    </section>
  );
}

function PlatformIcon({ platform }: { platform: QuestPlatform }) {
  return <span className={`algorithm-platform-mark platform-${platform}`}>{QUEST_PLATFORMS.find((item) => item.id === platform)?.shortLabel}</span>;
}

interface QuestLabProps {
  activeTab?: AlgorithmTab;
  onTabChange?: (tab: AlgorithmTab) => void;
  experimentEntry?: ExperimentEntry;
  language?: AppLanguage;
}

export function QuestLab({ activeTab: controlledTab, onTabChange, experimentEntry, language = demoLanguage ?? 'en' }: QuestLabProps = {}) {
  const copy = (en: string, id: string) => language === 'id' ? id : en;
  const noData = copy('No data yet.', 'Belum ada data.');
  const enumLabel = (value: string, labels: Partial<Record<string, readonly [string, string]>>) =>
    labels[value]?.[language === 'id' ? 1 : 0] ?? value;
  const actionLabels = language === 'id' ? indonesianActions : englishActions;
  const date = (value: string | null | undefined) => formatDate(value, language);
  const [state, setState] = useState<QuestLabState>(loadQuestState);
  const [storageError, setStorageError] = useState('');
  const [openedABExperimentId, setOpenedABExperimentId] = useState<string | null>();
  const [questTemplateOpen, setQuestTemplateOpen] = useState(true);
  const [internalTab, setInternalTab] = useState<AlgorithmTab>('experiment');
  const activeTab = controlledTab ?? internalTab;
  const changeTab = (tab: AlgorithmTab) => {
    if (controlledTab === undefined) setInternalTab(tab);
    onTabChange?.(tab);
  };

  const activeBoard = state.boards[state.selectedPlatform];
  const platformMeta = QUEST_PLATFORMS.find((item) => item.id === state.selectedPlatform) ?? QUEST_PLATFORMS[0];
  const selectedQuest = useMemo(
    () => activeBoard.items.find((item) => item.id === state.selectedQuestId) ?? activeBoard.items[0],
    [activeBoard, state.selectedQuestId],
  );
  const activeExperiment = useMemo(
    () => state.experiments.find((item) => item.questId === selectedQuest?.id) ?? null,
    [selectedQuest?.id, state.experiments],
  );
  const activeResult = useMemo(
    () => state.results.find((item) => item.experimentId === activeExperiment?.id) ?? null,
    [activeExperiment?.id, state.results],
  );
  const activeDecision = useMemo(
    () => [...state.decisions].reverse().find((item) => item.questId === selectedQuest?.id) ?? null,
    [selectedQuest?.id, state.decisions],
  );
  // An editor action in the chat dock can reopen this already-mounted workspace.
  const [previousEntry, setPreviousEntry] = useState(experimentEntry);
  if (previousEntry !== experimentEntry) {
    setPreviousEntry(experimentEntry);
    setOpenedABExperimentId(undefined);
  }
  const editorKey = typeof experimentEntry === 'object'
    ? ('draftId' in experimentEntry ? experimentEntry.draftId : 'chat-entry-' + experimentEntry.entryId)
    : experimentEntry;
  const openedABExperiment = openedABExperimentId === undefined && !experimentEntry
    ? state.abExperiments[0]
    : state.abExperiments.find((item) => item.id === openedABExperimentId);
  const abDecisionCount = state.abExperiments.reduce((count, experiment) => count + experiment.decisions.length, 0);

  // Examples stay out of the experiment store, exports and saved decisions.
  const examples = state.memory.length ? [] : previewDecisions(language);
  const sampleCount = examples.length;
  const sampleQualifier = sampleCount ? copy(' · includes examples', ' · termasuk contoh') : '';

  useEffect(() => {
    if (isDemoSession) return;
    const sync = (event: StorageEvent) => {
      if (event.key === QUEST_STORAGE_KEY || event.key === null) setState(loadQuestState());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const commit = async (update: (current: QuestLabState) => QuestLabState) => {
    try {
      await updateQuestState(update);
      setState(loadQuestState());
      setStorageError('');
      return true;
    } catch {
      setStorageError(copy('Could not save the change to this browser.', 'Perubahan belum tersimpan di peramban ini.'));
      return false;
    }
  };

  const choosePlatform = (platform: QuestPlatform) => {
    void commit((current) => {
      const board = current.boards[platform];
      return {
        ...current,
        selectedPlatform: platform,
        selectedQuestId: board.items.find((item) => item.isPrimary)?.id ?? board.items[0]?.id ?? null,
      };
    });
  };

  const startExperiment = async () => {
    if (!selectedQuest?.id || !selectedQuest.experiment) return;
    setOpenedABExperimentId(null);
    setQuestTemplateOpen(true);
    if (activeExperiment) {
      changeTab('experiment');
      return;
    }
    const plan = createExperimentPlan(selectedQuest);
    if (!plan) return;
    const saved = await commit((current) => current.experiments.some((item) => item.questId === plan.questId) ? current : ({
      ...current,
      experiments: [...current.experiments, plan],
      memory: [
        ...current.memory,
        {
          id: `memory-${Date.now()}`,
          questId: selectedQuest.id as string,
          kind: 'ASSUMPTION',
          title: copy('Experiment plan locked', 'Rencana eksperimen dikunci'),
          detail: copy(
            `The hypothesis, behavioral metrics, budget, and success criteria were locked on ${date(plan.frozenAt)}.`,
            `Hipotesis, metrik perilaku, biaya, dan kriteria keberhasilan dikunci pada ${date(plan.frozenAt)}.`,
          ),
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    if (saved) changeTab('experiment');
  };

  const submitOutcome = (outcome: ExperimentOutcome) => {
    if (!selectedQuest || !activeExperiment || activeResult) return;
    const result = recordExperimentResult(activeExperiment, outcome);
    const decision = recommendDecision(selectedQuest, activeExperiment, result);
    void commit((current) => current.results.some((item) => item.experimentId === activeExperiment.id) ? current : ({
      ...current,
      experiments: current.experiments.map((item) => item.id === activeExperiment.id ? { ...item, status: 'COMPLETED' } : item),
      results: [...current.results, result],
      decisions: [...current.decisions, decision],
      memory: [
        ...current.memory,
        {
          id: `memory-${Date.now()}`,
          questId: selectedQuest.id as string,
          kind: 'OUTCOME',
          title: copy('Experiment', 'Eksperimen') + ' · ' + enumLabel(outcome, outcomes),
          detail: result.interpretation,
          createdAt: result.recordedAt,
        },
      ],
    }));
  };

  const resolveDecision = async (action: DecisionAction) => {
    if (!selectedQuest || !activeDecision) return;
    const resolvedAt = new Date().toISOString();
    const saved = await commit((current) => current.decisions.find((item) => item.id === activeDecision.id)?.finalAction ? current : ({
      ...current,
      decisions: current.decisions.map((item) => item.id === activeDecision.id
        ? { ...item, finalAction: action, ownerReason: copy('Approved in INTOS Algorithm Quest.', 'Disetujui melalui INTOS Algorithm Quest.'), resolvedAt }
        : item),
      memory: [
        ...current.memory,
        {
          id: `memory-${Date.now()}`,
          questId: selectedQuest.id as string,
          kind: 'DECISION',
          title: copy('Final decision', 'Keputusan akhir') + ' · ' + actionLabels[action],
          detail: copy(
            `The system suggested ${actionLabels[activeDecision.recommendedAction]}. The reviewer chose ${actionLabels[action]}.`,
            `Sistem merekomendasikan ${actionLabels[activeDecision.recommendedAction]}. Peninjau memilih ${actionLabels[action]}.`,
          ),
          createdAt: resolvedAt,
        },
      ],
    }));
    if (saved) changeTab('memory');
  };

  return (
    <div className="algorithm-shell">
      {(activeTab === 'board' || activeTab === 'sources') && (
        <header className="algorithm-hero">
          <div>
            <span className="tool-kicker">{copy('Opportunity · Algorithm Quest', 'Peluang · Algorithm Quest')}</span>
            <h3>{copy('Plan content around platform signals.', 'Rancang konten berdasarkan sinyal platform.')}</h3>
            <p>{copy('Compare five Quests per platform, review the sources, and lock in experiments and decisions.', 'Bandingkan lima Quest per platform, tinjau sumbernya, lalu kunci eksperimen dan keputusan.')}</p>
          </div>
          <div className="algorithm-demo-state"><Radar size={15} /><span>{copy('Demo mode', 'Mode demo')}</span></div>
        </header>
      )}

      <nav className="algorithm-tabs" aria-label={copy('Algorithm Quest views', 'Tampilan Algorithm Quest')}>
        {tabs.map(({ id, label, idLabel, icon: Icon }) => (
          <button key={id} className={activeTab === id ? 'is-active' : ''} onClick={() => changeTab(id)}>
            <Icon size={15} /><span>{copy(label, idLabel)}</span>
          </button>
        ))}
      </nav>
      {storageError && <p className="experiment-error" role="alert">{storageError}</p>}

      <AnimatePresence mode="wait" initial={false}>
        {activeTab === 'board' && (
          <motion.div key="board" className="algorithm-view" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
            <section className="algorithm-platform-section">
              <div className="algorithm-section-copy">
                <span>{copy('Distribution by platform', 'Distribusi per platform')}</span>
                <h3>{copy('Choose a platform', 'Pilih platform')}</h3>
                <p>{copy('Briefs and metrics follow each platform’s distribution. All figures are demonstration data.', 'Brief dan metrik mengikuti distribusi tiap platform. Semua angka memakai data demo.')}</p>
              </div>
              <div className="algorithm-platforms">
                {QUEST_PLATFORMS.map((platform) => (
                  <button key={platform.id} className={state.selectedPlatform === platform.id ? 'is-active' : ''} onClick={() => choosePlatform(platform.id)}>
                    <PlatformIcon platform={platform.id} />
                    <span><strong>{platform.label}</strong><small>{platform.description}</small></span>
                  </button>
                ))}
              </div>
            </section>

            <section className="algorithm-board-section">
              <header>
                <div>
                  <span>{copy('Five approaches to compare', 'Lima arah untuk dibandingkan')}</span>
                  <h3>{copy('Quests for', 'Quest untuk')} {platformMeta.label}</h3>
                  <p>{activeBoard.disclosure}</p>
                </div>
                {!isDemoSession && <button className="algorithm-scan-button"><Radar size={16} /> {copy('Demo scan', 'Pindai demo')}</button>}
              </header>

              {selectedQuest ? <div className="algorithm-board-grid">
                <div className="algorithm-table-wrap">
                  <table className="algorithm-table">
                    <thead>
                      <tr><th>#</th><th>Quest</th><th>Format</th><th>{copy('Algorithm signal', 'Sinyal algoritma')}</th><th>{copy('Evidence', 'Bukti')}</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {activeBoard.items.map((quest) => (
                        <tr key={quest.id ?? quest.rank} className={quest.id === selectedQuest.id ? 'is-selected' : ''} onClick={() => void commit((current) => ({ ...current, selectedPlatform: quest.platform, selectedQuestId: quest.id }))}>
                          <td><span className="algorithm-rank">{quest.rank}</span></td>
                          <td><strong>{quest.title}</strong><small>{quest.summary}</small></td>
                          <td>{quest.formatLabel}</td>
                          <td><div className="algorithm-signal-list">{quest.algorithmSignals.slice(0, 3).map((signal) => <span key={signal}>{signal}</span>)}</div></td>
                          <td><b>{quest.evidenceScore ?? '—'}</b><small>{quest.confidenceLabel}</small></td>
                          <td><em className={`state-${quest.actionState.toLowerCase()}`}>{enumLabel(quest.actionState, stateLabels)}</em></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <aside className="algorithm-detail">
                  <header>
                    <div><span>Quest #{selectedQuest.rank}</span><h3>{selectedQuest.title}</h3><p>{selectedQuest.summary}</p></div>
                    <div className="algorithm-score"><strong>{selectedQuest.evidenceScore}</strong><small>{copy('evidence', 'bukti')}</small></div>
                  </header>
                  <div className="algorithm-detail-grid">
                    <ListBlock title={copy('Observed signals', 'Sinyal yang diamati')} empty={noData} items={selectedQuest.algorithmSignals} tone="positive" />
                    <ListBlock title={copy('Evidence', 'Bukti')} empty={noData} items={selectedQuest.evidence} />
                    <ListBlock title={copy('Counter evidence', 'Bukti sanggahan')} empty={noData} items={selectedQuest.counterEvidence} tone="risk" />
                    <ListBlock title={copy('Missing data', 'Data yang masih kurang')} empty={noData} items={selectedQuest.missingData} tone="warning" />
                  </div>
                  <button className="algorithm-primary-action" onClick={startExperiment}>
                    {activeExperiment ? <><FlaskConical size={15} /> {copy('Open experiment', 'Buka eksperimen')}</> : <><LockKeyhole size={15} /> {copy('Review and lock experiment', 'Tinjau dan kunci eksperimen')}</>}
                    <ArrowRight size={15} />
                  </button>
                </aside>
              </div> : <section className="algorithm-empty-state">
                <FlaskConical size={30} aria-hidden="true" />
                <button type="button" className="algorithm-primary-action" onClick={() => changeTab('experiment')}>
                  {copy('Plan an experiment', 'Rancang eksperimen')}
                </button>
              </section>}
            </section>
          </motion.div>
        )}

        {activeTab === 'sources' && (
          <motion.div key="sources" className="algorithm-view" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
            <section className="algorithm-source-rule">
              <ShieldCheck size={22} />
              <div><span>{copy('Source permissions', 'Izin sumber')}</span><h3>{copy('Choose which sources inform analysis.', 'Pilih sumber yang boleh dipakai dalam analisis.')}</h3><p>{copy('Excluded sources remain visible as raw evidence and stay out of Quest rankings.', 'Sumber yang dikecualikan tetap tampil sebagai bukti mentah dan tidak memengaruhi peringkat Quest.')}</p></div>
              <button>{copy('Add source', 'Tambah sumber')}</button>
            </section>
            <section className="algorithm-source-table-card">
              <table className="algorithm-source-table">
                <thead><tr><th>{copy('Source', 'Sumber')}</th><th>{copy('Type', 'Jenis')}</th><th>{copy('Coverage', 'Cakupan')}</th><th>{copy('Records', 'Rekaman')}</th><th>{copy('Used for analysis', 'Dipakai dalam analisis')}</th><th>Status</th></tr></thead>
                <tbody>
                  {state.sources.map((source) => (
                    <tr key={source.id}>
                      <td><Database size={15} /><span><strong>{source.name}</strong><small>{copy('Updated', 'Diperbarui')} {date(source.lastUpdated)}</small></span></td>
                      <td>{enumLabel(source.type, sourceTypes)}</td>
                      <td><div className="algorithm-coverage">{source.coverage.slice(0, 5).map((platform) => <PlatformIcon key={platform} platform={platform} />)}{source.coverage.length > 5 && <b>+{source.coverage.length - 5}</b>}</div></td>
                      <td>{source.records.toLocaleString(language === 'id' ? 'id-ID' : 'en-US')}</td>
                      <td><em className={source.allowedForAnalysis ? 'is-allowed' : 'is-blocked'}>{source.allowedForAnalysis ? copy('Allowed', 'Diizinkan') : copy('Raw data only', 'Data mentah saja')}</em></td>
                      <td><span className={`source-${source.status.toLowerCase()}`}>{enumLabel(source.status, sourceStatuses)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </motion.div>
        )}

        {activeTab === 'experiment' && (
          <motion.div key="experiment" className="algorithm-view" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
            {state.abExperiments.length > 0 && (
              <label className="ab-experiment-select">{copy('A/B experiments', 'Eksperimen A/B')}
                <select value={openedABExperiment?.id ?? ''} onChange={(event) => setOpenedABExperimentId(event.target.value || null)}>
                  <option value="">{copy('Drafts', 'Draf')}</option>
                  {state.abExperiments.map((experiment) => (
                    <option key={experiment.id} value={experiment.id}>{experiment.abTest.question} · {date(experiment.frozenAt)}</option>
                  ))}
                </select>
              </label>
            )}
            {openedABExperiment ? (
              <ABExperimentResults key={openedABExperiment.id} experiment={openedABExperiment} language={language}
                onBack={() => setOpenedABExperimentId(null)}
                onChange={setState}
                onDecision={(next) => { setState(next); changeTab('memory'); }} />
            ) : (
              <>
                <ExperimentDraftEditor
                  key={editorKey}
                  quest={selectedQuest}
                  drafts={state.drafts}
                  language={language}
                  entry={experimentEntry ?? 'sample'}
                  workspaceId={isDemoSession ? 'labs-ab' : undefined}
                  onSaved={() => setState(loadQuestState())}
                  onStarted={(next, id) => { setState(next); setOpenedABExperimentId(id); }}
                />
                {selectedQuest?.experiment && <details className="algorithm-plan-card quest-template" open={questTemplateOpen}
                  onToggle={(event) => setQuestTemplateOpen(event.currentTarget.open)}>
                  <summary>{copy('Quest template', 'Templat Quest')}</summary>
                  <div className="algorithm-view">
                    <section className="algorithm-experiment-head">
                      <div><span>{copy('From test to decision', 'Dari uji ke keputusan')}</span><h3>{copy('Experiment and decision', 'Eksperimen dan keputusan')}</h3><p>{copy('Record the outcome and your decision in memory.', 'Catat hasil dan keputusanmu di memori.')}</p></div>
                      <div className="algorithm-lifecycle"><b>Quest</b><i /><b className={activeExperiment ? 'is-active' : ''}>{copy('Experiment', 'Eksperimen')}</b><i /><b className={activeResult ? 'is-active' : ''}>{copy('Result', 'Hasil')}</b><i /><b className={activeDecision ? 'is-active' : ''}>{copy('Decision', 'Keputusan')}</b></div>
                    </section>

                    {!activeExperiment ? (
                      <section className="algorithm-plan-card">
                        <header><div><span>{copy('Selected Quest', 'Quest terpilih')}</span><h3>{selectedQuest.title}</h3><p>{selectedQuest.experiment.hypothesis}</p></div></header>
                        <ListBlock title={copy('Success criteria', 'Kriteria keberhasilan')} items={selectedQuest.experiment.successCriteria} empty={noData} />
                        <button className="algorithm-primary-action" onClick={startExperiment}><Play size={15} /> {copy('Start with selected Quest', 'Mulai dari Quest terpilih')}</button>
                      </section>
                    ) : (
                      <div className="algorithm-experiment-grid">
                        <section className="algorithm-plan-card">
                          <header><div><span>{copy('Locked experiment', 'Eksperimen terkunci')}</span><h3>{activeExperiment.hypothesis}</h3></div><LockKeyhole size={20} /></header>
                          <div className="algorithm-facts">
                            <div><span>Platform</span><strong>{platformMeta.label}</strong></div>
                            <div><span>Format</span><strong>{activeExperiment.format}</strong></div>
                            <div><span>{copy('Budget', 'Biaya')}</span><strong>{formatMoney(activeExperiment.plannedCost, language)}</strong></div>
                            <div><span>{copy('Hours', 'Jam')}</span><strong>{activeExperiment.plannedHours ?? '—'}</strong></div>
                          </div>
                          <div className="algorithm-detail-grid two-column">
                            <ListBlock title={copy('Behavioral metrics', 'Metrik perilaku')} empty={noData} items={activeExperiment.behavioralMetrics} tone="positive" />
                            <ListBlock title={copy('Vanity metrics', 'Metrik popularitas')} empty={noData} items={activeExperiment.vanityMetrics} tone="muted" />
                            <ListBlock title={copy('Success criteria', 'Kriteria keberhasilan')} empty={noData} items={activeExperiment.successCriteria} />
                            <ListBlock title={copy('Materials', 'Materi')} empty={noData} items={activeExperiment.materials} />
                          </div>
                        </section>

                        <section className="algorithm-decision-card">
                          {!activeResult ? (
                            <>
                              <span className="tool-kicker">{copy('Record result', 'Catat hasil')}</span>
                              <h3>{copy('Record results against the locked target.', 'Catat hasil sesuai target terkunci.')}</h3>
                              <p>{copy('The outcome uses the locked behavioral metrics.', 'Penilaian memakai metrik perilaku yang sudah dikunci.')}</p>
                              <div className="algorithm-outcomes">{(['PASS', 'INCONCLUSIVE', 'FAIL', 'CANCELLED'] as ExperimentOutcome[]).map((outcome) => <button key={outcome} onClick={() => submitOutcome(outcome)}>{enumLabel(outcome, outcomes)}</button>)}</div>
                            </>
                          ) : !activeDecision ? null : (
                            <>
                              <span className="tool-kicker">{copy('System recommendation', 'Rekomendasi sistem')}</span>
                              <h3>{actionLabels[activeDecision.recommendedAction]}</h3>
                              <p>{activeDecision.reasons.join(' ')}</p>
                              <div className="algorithm-result"><Check size={15} /><span>{enumLabel(activeResult.outcome, outcomes)}</span><small>{activeResult.interpretation}</small></div>
                              {!activeDecision.finalAction ? (
                                <div className="algorithm-actions">
                                  {(Object.keys(actionLabels) as DecisionAction[]).map((action) => <button key={action} className={action === activeDecision.recommendedAction ? 'is-recommended' : ''} onClick={() => resolveDecision(action)}>{actionLabels[action]}</button>)}
                                </div>
                              ) : <div className="algorithm-final-decision"><BookOpenCheck size={18} /><span><small>{copy('Human decision', 'Keputusan akhir')}</small><strong>{actionLabels[activeDecision.finalAction]}</strong></span></div>}
                            </>
                          )}
                        </section>
                      </div>
                    )}
                  </div>
                </details>}
              </>
            )}
          </motion.div>
        )}

        {activeTab === 'memory' && (
          <motion.div key="memory" className={abDecisionCount ? 'algorithm-view ab-memory-view' : 'algorithm-view'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
            <section className="algorithm-memory-summary">
              <div><span>{copy('Platforms', 'Platform')}</span><strong>{QUEST_PLATFORMS.length}</strong></div>
              <div><span>{copy('Quest snapshots', 'Rekaman Quest')}</span><strong>{Object.values(state.boards).reduce((sum, board) => sum + board.items.length, 0)}</strong></div>
              <div><span>{copy('Experiments', 'Eksperimen')}{sampleQualifier}</span><strong>{state.experiments.length + state.abExperiments.length + sampleCount}</strong></div>
              <div><span>{copy('Decisions', 'Keputusan')}{sampleQualifier}</span><strong>{state.decisions.filter((item) => item.finalAction).length
                + abDecisionCount + sampleCount}</strong></div>
            </section>
            <section className="algorithm-memory-list">
              {state.memory.length ? [...state.memory].reverse().map((entry) => {
                const experiment = state.abExperiments.find((item) => item.id === entry.experimentId);
                const decision = experiment?.decisions.find((item) => item.id === entry.decisionId);
                return (
                  <article key={entry.id}><span>{enumLabel(entry.kind, memoryKinds)}</span>
                    <div><strong>{experiment && decision ? `${abDecisionLabel(decision.action, language)} · ${experiment.abTest.question}` : entry.title}</strong><p>{entry.detail}</p><small>{date(entry.createdAt)}</small>
                      {experiment && decision && (
                        <details className="ab-memory-detail" open>
                          <summary>{copy('Decision evidence', 'Bukti keputusan')}</summary>
                          <ABResultEvidence experiment={experiment} result={decision.result} language={language} describeVariants />
                          <p className="ab-memory-rule">{decisionRule(experiment.abTest.targetDeltaPp, experiment.minimumExposures, language)}</p>
                        </details>
                      )}
                    </div>
                  </article>
                );
              }) : examples.map(example => (
                <article key={example.id} className="algorithm-preview-record">
                  <span>{copy('Fictional example', 'Contoh fiktif')}</span>
                  <div>
                    <small>{example.test}</small>
                    <strong>{example.title}</strong>
                    <p>{example.detail}</p>
                    <p><b>{copy('Next test', 'Uji berikutnya')}</b> · {example.next}</p>
                  </div>
                </article>
              ))}
            </section>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="algorithm-footer"><CircleAlert size={14} /><span>{copy('Quest examples use demonstration data.', 'Contoh Quest memakai data demo.')}</span><Sparkles size={14} /></footer>
    </div>
  );
}
