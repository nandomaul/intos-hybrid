import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CircleDollarSign,
  Database,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  UsersRound,
  X,
  Wifi,
} from 'lucide-react';
import { getTool, getToolGroup } from '../data/toolCatalog';
import { judgeSampleTasks } from '../decision/judgeSamples';
import { useDecisionTasks } from '../decision/taskStore';
import { formatUsd } from '../decision/usd';
import { groupLabel, toolLabel } from '../i18n';
import type { AppLanguage, IntelligenceState, Project, ToolId } from '../types';
import {
  AreaTrendChart,
  MetricDeck,
  type ChartPeriod,
  type MetricItem,
  type TrendPoint,
} from './InsightCharts';
import { QuestLab, type AlgorithmTab } from './QuestLab';
import type { ExperimentEntry } from './ExperimentDraftEditor';
import { OpportunityLocations } from './OpportunityLocations';
import type { MapChatPin } from '../decision/mapChatContext';
import { WorkspaceCalendar } from './WorkspaceCalendar';
import { OpportunityFinance, OpportunityMarketing } from './OpportunityEconomics';
import { DecisionReview } from './DecisionReview';
import { WorkspaceToolContent } from './WorkspaceToolContent';
import './adaptiveTaskViews.css';

interface AdaptiveCanvasProps {
  activeTool: ToolId;
  language: AppLanguage;
  project?: Project;
  opportunityPlan?: ReactNode;
  mapArea?: string;
  mapSessionKey?: string;
  isVisible?: boolean;
  chatPin?: MapChatPin;
  onChatPinChange?: (pin: MapChatPin) => void;
  questTab?: AlgorithmTab;
  experimentEntry?: ExperimentEntry;
  onQuestTabChange?: (tab: AlgorithmTab) => void;
  workspace?: Pick<IntelligenceState, 'projects' | 'conversations'>;
  onSettings?: () => void;
  onImproveDecision?: (prompt: string) => void;
  onClose: () => void;
  onToolChange: (toolId: ToolId) => void;
  onOpenFullView: (toolId: ToolId) => void;
}


const periodLabels: Record<ChartPeriod, string[]> = {
  '7D': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  '30D': ['1 Aug', '5 Aug', '10 Aug', '15 Aug', '20 Aug', '25 Aug', '30 Aug'],
  '90D': ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
  '1Y': ['Sep', 'Nov', 'Jan', 'Mar', 'May', 'Jul', 'Aug'],
};

function series(period: ChartPeriod, values: number[], comparison?: number[], notes?: string[]): TrendPoint[] {
  return values.map((value, index) => ({
    label: periodLabels[period][index] ?? `${index + 1}`,
    value,
    comparison: comparison?.[index],
    delta: index === 0 ? undefined : `${value >= values[index - 1] ? '+' : ''}${Math.round(value - values[index - 1])}`,
    note: notes?.[index],
  }));
}

const opportunityPeriodLabelsId: Record<ChartPeriod, string[]> = {
  '7D': ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
  '30D': ['1 Agu', '5 Agu', '10 Agu', '15 Agu', '20 Agu', '25 Agu', '30 Agu'],
  '90D': ['Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov'],
  '1Y': ['Sep', 'Nov', 'Jan', 'Mar', 'Mei', 'Jul', 'Agu'],
};

const opportunityValues: Record<string, Record<ChartPeriod, number[]>> = {
  records: {
    '7D': [36, 41, 45, 48, 54, 57, 63],
    '30D': [205, 224, 241, 238, 270, 286, 315],
    '90D': [580, 642, 720, 775, 842, 930, 1018],
    '1Y': [1120, 1380, 1720, 2130, 2560, 2930, 3360],
  },
  rising: {
    '7D': [8, 10, 12, 11, 15, 16, 19],
    '30D': [52, 58, 65, 62, 74, 78, 90],
    '90D': [118, 130, 145, 158, 171, 184, 207],
    '1Y': [170, 205, 246, 291, 344, 388, 430],
  },
  falling: {
    '7D': [12, 11, 13, 10, 9, 8, 7],
    '30D': [83, 78, 72, 75, 68, 64, 60],
    '90D': [190, 178, 169, 160, 151, 143, 138],
    '1Y': [280, 255, 236, 218, 190, 171, 154],
  },
  reopened: {
    '7D': [1, 2, 2, 3, 4, 4, 5],
    '30D': [4, 5, 7, 6, 9, 11, 15],
    '90D': [9, 12, 14, 18, 21, 24, 29],
    '1Y': [18, 22, 27, 31, 38, 43, 51],
  },
  value: {
    '7D': [260, 275, 305, 330, 385, 445, 520],
    '30D': [205, 240, 290, 280, 360, 430, 520],
    '90D': [365, 405, 455, 515, 565, 645, 735],
    '1Y': [520, 640, 810, 965, 1180, 1420, 1720],
  },
};

function OpportunityBoard({ language }: { language: AppLanguage }) {
  const [period, setPeriod] = useState<ChartPeriod>('30D');
  const [metric, setMetric] = useState('rising');
  const id = language === 'id';

  const metrics: MetricItem[] = [
    { id: 'records', label: id ? 'Peluang tercatat' : 'Tracked ideas', value: '315', detail: id ? '30 hari' : '30 days', delta: '+11', status: id ? 'Demo' : 'Demo', icon: Database },
    { id: 'rising', label: id ? 'Tren naik' : 'Gaining momentum', value: '90', detail: id ? 'momentum positif' : 'positive momentum', delta: '+12%', status: 'Demo', tone: 'green', icon: TrendingUp },
    { id: 'falling', label: id ? 'Tren turun' : 'Losing momentum', value: '60', detail: id ? 'perlu ditinjau' : 'needs review', delta: '-8%', status: 'Demo', tone: 'red', icon: TrendingDown },
    { id: 'reopened', label: id ? 'Perlu dicek lagi' : 'Revisit', value: '15', detail: id ? 'sinyal lama aktif' : 'old signal active', delta: '+4', status: id ? 'Demo' : 'Demo', tone: 'blue', icon: BrainCircuit },
    { id: 'value', label: id ? 'Nilai potensial' : 'Potential value', value: formatUsd(opportunityValues.value['30D'].at(-1)!, language), detail: id ? 'contoh dalam USD' : 'sample in USD', status: 'Demo', tone: 'green', icon: CircleDollarSign },
  ];

  const data = useMemo(() => {
    const values = opportunityValues[metric][period];
    const comparison = values.map((value, index) => {
      if (metric === 'falling') return value + Math.max(4, value * 0.16) - index * 0.4;
      if (metric === 'reopened') return Math.max(0, value * 0.62);
      return value * (0.62 + index * 0.018);
    });
    const points = series(period, values, comparison);
    return id ? points.map((point, index) => ({ ...point, label: opportunityPeriodLabelsId[period][index] })) : points;
  }, [id, metric, period]);

  const selected = metrics.find((item) => item.id === metric) ?? metrics[1];
  const formatValue = metric === 'value'
    ? (value: number) => formatUsd(value, language)
    : (value: number) => `${Math.round(value)}`;

  return (
    <section className="opportunity-chart-region opportunity-sample-trends" aria-label={id ? 'Tren peluang' : 'Opportunity trends'}>
      <h3>{id ? 'Tren peluang' : 'Opportunity trends'}</h3>
      <div className="tool-view-stack insight-view-stack">
        <p className="insight-explanation">{id
          ? 'Pilih satu angka dan rentang waktu untuk melihat trennya. Angka ini memakai data rekaan untuk memperlihatkan cara membaca panel.'
          : 'Select a metric and time range to see how it changes. The numbers use fictional data to show how the board works.'}</p>
        <MetricDeck items={metrics} activeId={metric} onSelect={setMetric} />
        <AreaTrendChart
          eyebrow={id ? 'Aktivitas peluang' : 'Opportunity activity'}
          title={`${selected.label} · ${period}`}
          data={data}
          period={period}
          onPeriodChange={setPeriod}
          valueLabel={selected.label}
          formatValue={formatValue}
          footer={id ? 'Data contoh' : 'Sample data'}
          tone="green"
          language={language}
          curve="soft"
          animateGeometry
          comparisonLabel={id ? 'Pembanding contoh' : 'Sample baseline'}
        />
      </div>
    </section>
  );
}

function DeepAnalysis({ language }: { language: AppLanguage }) {
  const id = language === 'id';
  const [selected, setSelected] = useState(0);
  const rows = [
    {
      title: id ? 'Sinyal masalah' : 'Problem signal',
      detail: id ? 'Presentasi menu restoran tidak konsisten di berbagai channel.' : 'Restaurant menu presentation is inconsistent across channels.',
      state: id ? 'Kuat' : 'Strong',
      confidence: id ? 'Confidence tinggi' : 'High confidence',
      tone: 'strong',
      icon: TrendingUp,
    },
    {
      title: id ? 'Bukti permintaan' : 'Demand evidence',
      detail: id ? 'Aktivitas ekspansi dan traffic pelanggan terlihat meningkat.' : 'Expansion activity and customer traffic appear to be rising.',
      state: id ? 'Kuat' : 'Strong',
      confidence: id ? 'Confidence tinggi' : 'High confidence',
      tone: 'strong',
      icon: BarChart3,
    },
    {
      title: id ? 'Akses' : 'Access',
      detail: id ? 'Kontak publik dan channel pendekatan tersedia.' : 'Public contacts and outreach channels are available.',
      state: id ? 'Sedang' : 'Medium',
      confidence: id ? 'Confidence moderat' : 'Moderate confidence',
      tone: 'medium',
      icon: UsersRound,
    },
    {
      title: id ? 'Risiko' : 'Risk',
      detail: id ? 'Budget dan akses decision maker masih perlu dikonfirmasi.' : 'Budget and decision-maker access still need confirmation.',
      state: id ? 'Terbuka' : 'Open',
      confidence: id ? 'Confidence rendah' : 'Low confidence',
      tone: 'open',
      icon: ShieldCheck,
    },
  ] as const;

  return (
    <div className="deep-analysis-shell">
      <header className="deep-analysis-header">
        <div>
          <span className="tool-kicker">{id ? 'Analisis mendalam' : 'Deep analysis'}</span>
          <h3>{id ? 'Redesain visual restoran' : 'Restaurant visual redesign'}</h3>
          <p>{id ? 'Faktor utama dinilai terpisah agar keputusan tetap dapat diaudit.' : 'Key factors are evaluated separately so the decision remains auditable.'}</p>
        </div>
        <div className="deep-analysis-score"><strong>86</strong><span>{id ? 'Skor peluang' : 'Opportunity score'}</span></div>
      </header>

      <section className="deep-analysis-grid">
        {rows.map((row, index) => {
          const Icon = row.icon;
          const active = selected === index;
          return (
            <button
              type="button"
              key={row.title}
              className={`deep-analysis-card tone-${row.tone} ${active ? 'is-selected' : ''}`}
              onClick={() => setSelected(index)}
            >
              <span className="deep-analysis-icon"><Icon size={19} strokeWidth={1.8} /></span>
              <div className="deep-analysis-copy"><strong>{row.title}</strong><small>{row.detail}</small></div>
              <footer><em>{row.state}</em><span>{row.confidence}<i><b /><b /><b /><b /><b /></i></span></footer>
            </button>
          );
        })}
      </section>
    </div>
  );
}

function StrategyView({ language }: { language: AppLanguage }) {
  const id = language === 'id';
  const [active, setActive] = useState(0);
  const steps = [
    [id ? 'Tujuan' : 'Objective', id ? 'Menangkan satu proyek redesign berbayar tanpa membangun offer berlebihan.' : 'Win one paid redesign project without overbuilding the first offer.'],
    [id ? 'Tesis' : 'Thesis', id ? 'Audit visual fokus memberi kepercayaan lebih tinggi daripada pitch generik.' : 'A focused visual audit creates more trust than a generic sales pitch.'],
    [id ? 'Batasan' : 'Constraints', id ? 'Waktu, akses owner, sensitivitas harga, dan kualitas bukti.' : 'Time, owner access, price sensitivity, and proof quality.'],
    [id ? 'Gerbang keputusan' : 'Decision gate', id ? 'Lanjut setelah masalah dan rentang budget terkonfirmasi.' : 'Proceed after problem confirmation and budget range.'],
  ];
  return (
    <div className="tool-view-stack">
      <MetricDeck items={[
        { id: 'accepted', label: id ? 'Peluang' : 'Opportunity', value: id ? 'Diterima' : 'Accepted', detail: id ? 'siap disusun' : 'ready to structure', status: id ? 'Demo' : 'Demo' },
        { id: 'score', label: id ? 'Skor' : 'Score', value: '70', detail: '64% confidence', delta: '+6', status: id ? 'Estimasi' : 'Estimate', tone: 'green' },
        { id: 'status', label: id ? 'Status' : 'Status', value: 'Draft', detail: id ? 'butuh human gate' : 'human gate required', status: id ? 'Demo' : 'Demo', tone: 'blue' },
      ]} />
      <div className="strategy-flow-list">
        {steps.map(([label, text], index) => (
          <button key={label} className={active === index ? 'is-active' : ''} onClick={() => setActive(index)}>
            <span>0{index + 1}</span><div><small>{label}</small><strong>{text}</strong></div><ArrowRight size={15} />
          </button>
        ))}
      </div>
    </div>
  );
}

function taskStatusLabel(done: boolean, indonesian: boolean) {
  if (indonesian) return done ? 'Selesai' : 'Aktif';
  return done ? 'Done' : 'Open';
}

function TaskStorageNotice({ visible, language }: { visible: boolean; language: AppLanguage }) {
  if (!visible) return null;
  return <p className="task-tool-empty" role="status">{language === 'id'
    ? 'Penyimpanan browser gagal. Perubahan tugas hanya berlaku selama halaman ini terbuka.'
    : 'Browser storage failed. Task changes are available until this page closes.'}</p>;
}

function WorkspaceTaskList({ language }: { language: AppLanguage }) {
  const id = language === 'id';
  const { tasks, toggleTask, scheduleTask, storageError, addTask } = useDecisionTasks();
  return (
    <section className="workspace-folder-list clean-list workspace-task-list">
      <header>
        <span>{id ? 'Perangkat ini' : 'This device'}</span>
        <strong>{id ? 'Tugas' : 'Tasks'}</strong>
      </header>
      {tasks.map((task) => (
        <article className="workspace-task-row" key={task.id}>
          <input type="checkbox" aria-label={task.title} checked={task.done} onChange={() => toggleTask(task.id)} />
          <div><strong>{task.title}</strong><small>{taskStatusLabel(task.done, id)}</small></div>
          <input type="date" aria-label={id ? `Jadwal ${task.title}` : `Schedule ${task.title}`} value={task.date}
            onChange={(event) => scheduleTask(task.id, event.target.value)} />
        </article>
      ))}
      {!tasks.length && <div className="workspace-sample-tasks">
        <p>{id ? 'Contoh agenda · pilih untuk menambah ke tugasmu' : 'Sample agenda · choose a task to add to your list'}</p>
        {judgeSampleTasks(language).slice(0, 3).map(task =>
          <article key={task.title}><div><strong>{task.title}</strong><small>{task.date} · {task.time}</small></div>
            <button type="button" onClick={() => addTask(task.title, task.date, task.time)}>{id ? 'Tambah' : 'Add'}</button>
          </article>)}
      </div>}
      <TaskStorageNotice visible={storageError} language={language} />
    </section>
  );
}

function GeneralView({ toolId, language, onContinue }: { toolId: ToolId; language: AppLanguage; onContinue?: () => void }) {
  const id = language === 'id';
  const contentByTool: Partial<Record<ToolId, readonly [string, string]>> = {
    'new-analysis': [id ? 'Mulai analisis terstruktur baru' : 'Start a new structured analysis', id ? 'Pilih proyek, sumber, dan pertanyaan yang perlu diputuskan.' : 'Choose a project, source, and the question you need to decide.'],
    'daily-update': [id ? 'Pembaruan intelligence hari ini' : 'Today’s intelligence update', id ? 'Dua peluang berubah dan satu keputusan perlu ditinjau.' : 'Two opportunities changed and one decision needs review.'],
    'search-chat': [id ? 'Cari seluruh percakapan' : 'Search across conversations', id ? 'Temukan proyek, keputusan lama, file, atau temuan agent.' : 'Find a project, past decision, file, or agent finding.'],
    'upload-source': [id ? 'Tambah sumber ke percakapan' : 'Add a source to the conversation', id ? 'Dokumen, gambar, spreadsheet, link, dan lokasi dapat menjadi konteks sementara.' : 'Documents, images, spreadsheets, links, and locations can become temporary context.'],
  };
  const content = contentByTool[toolId];
  if (!content) return null;
  return <section className="general-tool-card"><Sparkles size={22} /><div><span className="tool-kicker">General tool</span><h3>{content[0]}</h3><p>{content[1]}</p></div>{onContinue && <button onClick={onContinue}>{id ? 'Lanjutkan' : 'Continue'} <ArrowRight size={14} /></button>}</section>;
}

export function ToolBody({
  toolId,
  project,
  workspace,
  language,
  questTab,
  experimentEntry,
  onQuestTabChange,
  onContinue,
  onSettings,
  onImproveDecision,
  mapArea, mapSessionKey, isVisible,
  chatPin,
  onChatPinChange,
}: {
  toolId: ToolId;
  project?: Project;
  workspace?: Pick<IntelligenceState, 'projects' | 'conversations'>;
  language: AppLanguage;
  questTab?: AlgorithmTab;
  experimentEntry?: ExperimentEntry;
  onQuestTabChange?: (tab: AlgorithmTab) => void;
  onContinue?: () => void;
  onSettings?: () => void;
  onImproveDecision?: (prompt: string) => void;
  mapArea?: string;
  mapSessionKey?: string;
  isVisible?: boolean;
  chatPin?: MapChatPin;
  onChatPinChange?: (pin: MapChatPin) => void;
}) {
  switch (toolId) {
    case 'opportunity-board': return <OpportunityBoard language={language} />;
    case 'deep-analysis': return <DeepAnalysis language={language} />;
    case 'quest-lab': return <QuestLab language={language} activeTab={questTab} onTabChange={onQuestTabChange} experimentEntry={experimentEntry} />;
    case 'strategy': return <StrategyView language={language} />;
    case 'finance': return <OpportunityFinance language={language} />;
    case 'marketing': return <OpportunityMarketing language={language} />;
    case 'calendar': return <WorkspaceCalendar language={language} />;
    case 'memory': return <DecisionReview language={language} onImprove={onImproveDecision} />;
    case 'maps': return <OpportunityLocations sessionKey={mapSessionKey} isVisible={isVisible} key={mapArea} language={language} initialArea={mapArea} chatPin={chatPin} onChatPinChange={onChatPinChange} />;
    case 'tasks': return <WorkspaceTaskList language={language} />;
    default: return getToolGroup(toolId).id === 'general'
      ? <GeneralView toolId={toolId} language={language} onContinue={onContinue} />
      : <WorkspaceToolContent toolId={toolId} project={project} workspace={workspace} language={language} onSettings={onSettings} />;
  }
}

export function AdaptiveCanvas({
  activeTool, project, workspace, language, opportunityPlan, mapArea, mapSessionKey, isVisible, questTab, experimentEntry,
  chatPin, onChatPinChange, onQuestTabChange, onSettings, onImproveDecision, onClose, onToolChange, onOpenFullView,
}: AdaptiveCanvasProps) {
  if (activeTool === 'ask-anything') return null;
  const group = getToolGroup(activeTool);
  const nested = group.id !== 'opportunity' && group.id !== 'general';
  const groupName = groupLabel(group.id, language);
  const title = nested ? groupName : toolLabel(activeTool, language);
  const fullLabel = language === 'id' ? 'Buka tampilan lengkap' : 'Open full view';
  const closeLabel = language === 'id' ? 'Tutup panel dan kembali ke chat' : 'Close panel and return to chat';

  return (
    <section className="adaptive-canvas tool-adaptive-canvas is-expanded" aria-label={title}>
      <header className="canvas-header">
        <div className="canvas-title">
          <div><strong>{title}{project ? ` · ${project.name}` : ''}</strong>
            {!nested && groupName !== title && <span className="eyebrow">{groupName}</span>}
          </div>
        </div>
        <div className="canvas-header-actions">
          <button type="button" className="canvas-open-button" onClick={() => onOpenFullView(activeTool)} aria-label={fullLabel} title={fullLabel}>
            <ExternalLink size={14} aria-hidden="true" />{language === 'id' ? 'Tampilan lengkap' : 'Full view'}
          </button>
          <button type="button" className="icon-button canvas-toggle-button" onClick={onClose} aria-label={closeLabel} title={closeLabel}><X size={17} aria-hidden="true" /></button>
        </div>
      </header>

      {nested && <nav className="inline-workspace-tabs" aria-label={groupName}>
        {group.tools.map(({ id, icon: Icon }) => <button type="button" key={id} aria-current={id === activeTool ? 'page' : undefined}
          onClick={() => { if (id !== activeTool) onToolChange(id); }}>
          <Icon size={14} aria-hidden="true" />{toolLabel(id, language)}
        </button>)}
      </nav>}
      <div key={activeTool} className="canvas-body tool-canvas-body">
        {activeTool === 'opportunity-board' && opportunityPlan}
        <ToolBody toolId={activeTool} project={project} workspace={workspace} language={language} questTab={questTab}
          experimentEntry={experimentEntry} onQuestTabChange={onQuestTabChange} mapArea={mapArea} mapSessionKey={mapSessionKey} isVisible={isVisible} chatPin={chatPin} onChatPinChange={onChatPinChange}
          onSettings={onSettings} onImproveDecision={onImproveDecision} />
      </div>
    </section>
  );
}
