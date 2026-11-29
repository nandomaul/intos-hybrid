import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Check,
  ChevronRight,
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
  QuestPlatform,
} from '../quest/types';
import { ExperimentDraftEditor, type ExperimentEntry } from './ExperimentDraftEditor';
import { ABExperimentResults, ABResultEvidence } from './ABExperimentResults';
import './questLab.css';

export type AlgorithmTab = 'board' | 'sources' | 'experiment' | 'memory';

const tabs: Array<{ id: AlgorithmTab; label: string; icon: typeof Target }> = [
  { id: 'board', label: 'Multi-Quest Board', icon: Layers3 },
  { id: 'sources', label: 'Sources', icon: Database },
  { id: 'experiment', label: 'Experiment & Decision', icon: FlaskConical },
  { id: 'memory', label: 'Memory', icon: History },
];

const actionLabels: Record<DecisionAction, string> = {
  BUILD: 'Build',
  PROTOTYPE: 'Prototype',
  TEST_CONTENT: 'Test Content',
  RESEARCH_MORE: 'Research More',
  REWORK: 'Rework',
  HOLD: 'Hold',
  ARCHIVE: 'Archive',
  KILL: 'Kill',
};

const stateLabels: Record<QuestItem['actionState'], string> = {
  MAKE_NOW: 'Make now',
  VALIDATE_ONLY: 'Uji dulu',
  RESEARCH_MORE: 'Cari bukti',
  COLLECT_EVIDENCE: 'Kumpulkan bukti',
};

function formatMoney(value: number | null) {
  if (value === null) return 'Belum diukur';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value: string | null | undefined) {
  if (!value) return 'Belum tersedia';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function ListBlock({ title, items, tone = 'neutral' }: { title: string; items: string[]; tone?: string }) {
  return (
    <section className={`algorithm-list-block tone-${tone}`}>
      <h4>{title}</h4>
      {items.length ? <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul> : <p>Belum ada data.</p>}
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
}

export function QuestLab({ activeTab: controlledTab, onTabChange, experimentEntry }: QuestLabProps = {}) {
  const [state, setState] = useState<QuestLabState>(loadQuestState);
  const [storageError, setStorageError] = useState('');
  const [openedABExperimentId, setOpenedABExperimentId] = useState<string | null>();
  const [questTemplateOpen, setQuestTemplateOpen] = useState(false);
  const [internalTab, setInternalTab] = useState<AlgorithmTab>('board');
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
  const openedABExperiment = openedABExperimentId === undefined && !experimentEntry
    ? state.abExperiments[0]
    : state.abExperiments.find((item) => item.id === openedABExperimentId);
  const abDecisionCount = state.abExperiments.reduce((count, experiment) => count + experiment.decisions.length, 0);

  useEffect(() => {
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
      setStorageError('Could not save the change to this browser.');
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
          title: 'Rencana eksperimen dibekukan',
          detail: `Hipotesis, behavioral metrics, biaya, dan success criteria dikunci pada ${formatDate(plan.frozenAt)}.`,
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
          title: `Eksperimen ${outcome}`,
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
        ? { ...item, finalAction: action, ownerReason: 'Disetujui melalui INTOS Algorithm Quest.', resolvedAt }
        : item),
      memory: [
        ...current.memory,
        {
          id: `memory-${Date.now()}`,
          questId: selectedQuest.id as string,
          kind: 'DECISION',
          title: `Keputusan final: ${actionLabels[action]}`,
          detail: `Rekomendasi sistem ${actionLabels[activeDecision.recommendedAction]} ditinjau dan diputuskan manusia sebagai ${actionLabels[action]}.`,
          createdAt: resolvedAt,
        },
      ],
    }));
    if (saved) changeTab('memory');
  };

  return (
    <div className="algorithm-shell">
      {activeTab !== 'experiment' && (activeTab !== 'memory' || abDecisionCount === 0) && (
        <header className="algorithm-hero">
          <div>
            <span className="tool-kicker">Opportunity · Algorithm Quest</span>
            <h3>Rancang arah konten berdasarkan sinyal algoritma—bukan tebak viral.</h3>
            <p>Sistem terpisah di dalam Opportunity untuk membandingkan lima Quest per platform, mengaudit sumber, lalu mengunci eksperimen dan keputusan.</p>
          </div>
          <div className="algorithm-demo-state"><Radar size={15} /><span>Demo intelligence aktif</span></div>
        </header>
      )}

      <nav className="algorithm-tabs" aria-label="Algorithm Quest views">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} className={activeTab === id ? 'is-active' : ''} onClick={() => changeTab(id)}>
            <Icon size={15} /><span>{label}</span>
          </button>
        ))}
      </nav>
      {storageError && <p className="experiment-error" role="alert">{storageError}</p>}

      <AnimatePresence mode="wait" initial={false}>
        {activeTab === 'board' && (
          <motion.div key="board" className="algorithm-view" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
            <section className="algorithm-platform-section">
              <div className="algorithm-section-copy">
                <span>Arah berbeda untuk setiap distribusi</span>
                <h3>Pilih platform</h3>
                <p>Brief dan metrik mengikuti cara distribusi tiap platform. Analytics native belum tersambung, jadi semua angka ditandai sebagai demo.</p>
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
                  <span>Lima arah yang dapat dibandingkan</span>
                  <h3>Quest untuk {platformMeta.label}</h3>
                  <p>{activeBoard.disclosure}</p>
                </div>
                <button className="algorithm-scan-button"><Radar size={16} /> Scan demo</button>
              </header>

              <div className="algorithm-board-grid">
                <div className="algorithm-table-wrap">
                  <table className="algorithm-table">
                    <thead>
                      <tr><th>#</th><th>Quest</th><th>Format</th><th>Algorithm signal</th><th>Evidence</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {activeBoard.items.map((quest) => (
                        <tr key={quest.id ?? quest.rank} className={quest.id === selectedQuest.id ? 'is-selected' : ''} onClick={() => void commit((current) => ({ ...current, selectedPlatform: quest.platform, selectedQuestId: quest.id }))}>
                          <td><span className="algorithm-rank">{quest.rank}</span></td>
                          <td><strong>{quest.title}</strong><small>{quest.summary}</small></td>
                          <td>{quest.formatLabel}</td>
                          <td><div className="algorithm-signal-list">{quest.algorithmSignals.slice(0, 3).map((signal) => <span key={signal}>{signal}</span>)}</div></td>
                          <td><b>{quest.evidenceScore ?? '—'}</b><small>{quest.confidenceLabel}</small></td>
                          <td><em className={`state-${quest.actionState.toLowerCase()}`}>{stateLabels[quest.actionState]}</em></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <aside className="algorithm-detail">
                  <header>
                    <div><span>Quest #{selectedQuest.rank}</span><h3>{selectedQuest.title}</h3><p>{selectedQuest.summary}</p></div>
                    <div className="algorithm-score"><strong>{selectedQuest.evidenceScore}</strong><small>evidence</small></div>
                  </header>
                  <div className="algorithm-detail-grid">
                    <ListBlock title="Signal yang dibaca" items={selectedQuest.algorithmSignals} tone="positive" />
                    <ListBlock title="Evidence" items={selectedQuest.evidence} />
                    <ListBlock title="Counter evidence" items={selectedQuest.counterEvidence} tone="risk" />
                    <ListBlock title="Data yang masih kurang" items={selectedQuest.missingData} tone="warning" />
                  </div>
                  <button className="algorithm-primary-action" onClick={startExperiment}>
                    {activeExperiment ? <><FlaskConical size={15} /> Buka eksperimen</> : <><LockKeyhole size={15} /> Review & kunci eksperimen</>}
                    <ArrowRight size={15} />
                  </button>
                </aside>
              </div>
            </section>
          </motion.div>
        )}

        {activeTab === 'sources' && (
          <motion.div key="sources" className="algorithm-view" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
            <section className="algorithm-source-rule">
              <ShieldCheck size={22} />
              <div><span>Sumber fleksibel</span><h3>Aturan tiap sumber tetap jelas.</h3><p>Sumber yang tidak diizinkan masih boleh tampil sebagai bukti mentah, tetapi tidak boleh diam-diam memengaruhi ranking Quest.</p></div>
              <button>＋ Tambah sumber</button>
            </section>
            <section className="algorithm-source-table-card">
              <table className="algorithm-source-table">
                <thead><tr><th>Sumber</th><th>Jenis</th><th>Coverage</th><th>Records</th><th>Dipakai analisis</th><th>Status</th></tr></thead>
                <tbody>
                  {state.sources.map((source) => (
                    <tr key={source.id}>
                      <td><Database size={15} /><span><strong>{source.name}</strong><small>Update {formatDate(source.lastUpdated)}</small></span></td>
                      <td>{source.type}</td>
                      <td><div className="algorithm-coverage">{source.coverage.slice(0, 5).map((platform) => <PlatformIcon key={platform} platform={platform} />)}{source.coverage.length > 5 && <b>+{source.coverage.length - 5}</b>}</div></td>
                      <td>{source.records.toLocaleString('id-ID')}</td>
                      <td><em className={source.allowedForAnalysis ? 'is-allowed' : 'is-blocked'}>{source.allowedForAnalysis ? 'Allowed' : 'Raw only'}</em></td>
                      <td><span className={`source-${source.status.toLowerCase()}`}>{source.status.replace('_', ' ')}</span></td>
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
              <label className="ab-experiment-select">A/B experiments
                <select value={openedABExperiment?.id ?? ''} onChange={(event) => setOpenedABExperimentId(event.target.value || null)}>
                  <option value="">Drafts</option>
                  {state.abExperiments.map((experiment) => (
                    <option key={experiment.id} value={experiment.id}>{experiment.abTest.question} · {formatDate(experiment.frozenAt)}</option>
                  ))}
                </select>
              </label>
            )}
            {openedABExperiment ? (
              <ABExperimentResults key={openedABExperiment.id} experiment={openedABExperiment}
                onBack={() => setOpenedABExperimentId(null)}
                onChange={setState}
                onDecision={(next) => { setState(next); changeTab('memory'); }} />
            ) : (
              <>
                <ExperimentDraftEditor
                  key={typeof experimentEntry === 'object' ? experimentEntry.draftId : experimentEntry}
                  quest={selectedQuest}
                  drafts={state.drafts}
                  entry={experimentEntry}
                  onSaved={() => setState(loadQuestState())}
                  onStarted={(next, id) => { setState(next); setOpenedABExperimentId(id); }}
                />
                <details className="algorithm-plan-card quest-template" open={questTemplateOpen}
                  onToggle={(event) => setQuestTemplateOpen(event.currentTarget.open)}>
                  <summary>Quest template</summary>
                  <div className="algorithm-view">
                    <section className="algorithm-experiment-head">
                      <div><span>Uji kecil, keputusan nyata, pelajaran tersimpan</span><h3>Eksperimen & Keputusan</h3><p>Ikuti satu alur dari Quest sampai memory. Hasil tidak diubah menjadi probabilitas viral.</p></div>
                      <div className="algorithm-lifecycle"><b>Quest</b><i /><b className={activeExperiment ? 'is-active' : ''}>Experiment</b><i /><b className={activeResult ? 'is-active' : ''}>Result</b><i /><b className={activeDecision ? 'is-active' : ''}>Decision</b></div>
                    </section>

                    {!activeExperiment ? (
                      <section className="algorithm-empty-state"><FlaskConical size={30} /><h3>Rencana belum dibekukan.</h3><p>Pilih Quest di Multi-Quest Board, lalu kunci hipotesis, biaya, behavioral metrics, dan success criteria sebelum hasil dilihat.</p><button className="algorithm-primary-action" onClick={startExperiment}><Play size={15} /> Mulai dari Quest terpilih</button></section>
                    ) : (
                      <div className="algorithm-experiment-grid">
                        <section className="algorithm-plan-card">
                          <header><div><span>Frozen experiment</span><h3>{activeExperiment.hypothesis}</h3></div><LockKeyhole size={20} /></header>
                          <div className="algorithm-facts">
                            <div><span>Platform</span><strong>{platformMeta.label}</strong></div>
                            <div><span>Format</span><strong>{activeExperiment.format}</strong></div>
                            <div><span>Budget</span><strong>{formatMoney(activeExperiment.plannedCost)}</strong></div>
                            <div><span>Hours</span><strong>{activeExperiment.plannedHours ?? '—'}</strong></div>
                          </div>
                          <div className="algorithm-detail-grid two-column">
                            <ListBlock title="Behavioral metrics" items={activeExperiment.behavioralMetrics} tone="positive" />
                            <ListBlock title="Vanity metrics" items={activeExperiment.vanityMetrics} tone="muted" />
                            <ListBlock title="Success criteria" items={activeExperiment.successCriteria} />
                            <ListBlock title="Materials" items={activeExperiment.materials} />
                          </div>
                        </section>

                        <section className="algorithm-decision-card">
                          {!activeResult ? (
                            <>
                              <span className="tool-kicker">Record result</span>
                              <h3>Catat hasil tanpa mengubah target.</h3>
                              <p>Outcome dinilai terhadap behavioral metrics yang sudah dibekukan.</p>
                              <div className="algorithm-outcomes">{(['PASS', 'INCONCLUSIVE', 'FAIL', 'CANCELLED'] as ExperimentOutcome[]).map((outcome) => <button key={outcome} onClick={() => submitOutcome(outcome)}>{outcome}</button>)}</div>
                            </>
                          ) : !activeDecision ? null : (
                            <>
                              <span className="tool-kicker">System recommendation</span>
                              <h3>{actionLabels[activeDecision.recommendedAction]}</h3>
                              <p>{activeDecision.reasons.join(' ')}</p>
                              <div className="algorithm-result"><Check size={15} /><span>{activeResult.outcome}</span><small>{activeResult.interpretation}</small></div>
                              {!activeDecision.finalAction ? (
                                <div className="algorithm-actions">
                                  {(Object.keys(actionLabels) as DecisionAction[]).map((action) => <button key={action} className={action === activeDecision.recommendedAction ? 'is-recommended' : ''} onClick={() => resolveDecision(action)}>{actionLabels[action]}</button>)}
                                </div>
                              ) : <div className="algorithm-final-decision"><BookOpenCheck size={18} /><span><small>Human decision</small><strong>{actionLabels[activeDecision.finalAction]}</strong></span></div>}
                            </>
                          )}
                        </section>
                      </div>
                    )}
                  </div>
                </details>
              </>
            )}
          </motion.div>
        )}

        {activeTab === 'memory' && (
          <motion.div key="memory" className={abDecisionCount ? 'algorithm-view ab-memory-view' : 'algorithm-view'} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}>
            <section className="algorithm-memory-summary">
              <div><span>Platforms</span><strong>{QUEST_PLATFORMS.length}</strong></div>
              <div><span>Quest snapshots</span><strong>{Object.values(state.boards).reduce((sum, board) => sum + board.items.length, 0)}</strong></div>
              <div><span>Experiments</span><strong>{state.experiments.length + state.abExperiments.length}</strong></div>
              <div><span>Decisions</span><strong>{state.decisions.filter((item) => item.finalAction).length
                + abDecisionCount}</strong></div>
            </section>
            <section className="algorithm-memory-list">
              {state.memory.length ? [...state.memory].reverse().map((entry) => {
                const experiment = state.abExperiments.find((item) => item.id === entry.experimentId);
                const decision = experiment?.decisions.find((item) => item.id === entry.decisionId);
                return (
                  <article key={entry.id}><span>{entry.kind}</span>
                    <div><strong>{entry.title}</strong><p>{entry.detail}</p><small>{formatDate(entry.createdAt)}</small>
                      {experiment && decision && (
                        <details className="ab-memory-detail">
                          <summary>Open decision</summary>
                          <ABResultEvidence experiment={experiment} result={decision.result} describeVariants />
                          <p className="ab-memory-rule">{decisionRule(experiment.abTest.targetDeltaPp, experiment.minimumExposures)}</p>
                        </details>
                      )}
                    </div>
                    <ChevronRight size={15} />
                  </article>
                );
              }) : <div className="algorithm-empty-state"><History size={30} /><h3>Belum ada memory.</h3><p>Jalankan eksperimen dan selesaikan human decision agar pembelajaran pertama tersimpan.</p></div>}
            </section>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="algorithm-footer"><CircleAlert size={14} /><span>Quest board examples use demonstration data. INTOS does not read native analytics or internal platform algorithms.</span><Sparkles size={14} /></footer>
    </div>
  );
}
