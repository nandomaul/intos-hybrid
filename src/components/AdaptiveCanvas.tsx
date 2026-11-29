import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  Database,
  ExternalLink,
  Hourglass,
  MapPinned,
  MessageSquareMore,
  Minus,
  Network,
  PieChart,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  UsersRound,
  WalletCards,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getTool, getToolGroup } from '../data/toolCatalog';
import { groupLabel, toolLabel } from '../i18n';
import type { AppLanguage, Project, ToolId } from '../types';
import {
  AreaTrendChart,
  DualTrendChart,
  InsightStatus,
  InteractiveBarChart,
  MetricDeck,
  type ChartPeriod,
  type MetricItem,
  type TrendPoint,
} from './InsightCharts';
import { QuestLab, type AlgorithmTab } from './QuestLab';
import type { ExperimentEntry } from './ExperimentDraftEditor';

interface AdaptiveCanvasProps {
  activeTool: ToolId;
  language: AppLanguage;
  expanded: boolean;
  project?: Project;
  onToggle: () => void;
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
    '7D': [4.1, 4.3, 4.8, 5.2, 6.1, 7.0, 8.2],
    '30D': [3.2, 3.8, 4.6, 4.4, 5.7, 6.8, 8.2],
    '90D': [5.8, 6.4, 7.2, 8.1, 8.9, 10.2, 11.6],
    '1Y': [8.2, 10.1, 12.8, 15.2, 18.6, 22.4, 27.1],
  },
};

function OpportunityBoard({ language }: { language: AppLanguage }) {
  const [period, setPeriod] = useState<ChartPeriod>('30D');
  const [metric, setMetric] = useState('rising');
  const [scanState, setScanState] = useState<'idle' | 'running' | 'done'>('idle');
  const id = language === 'id';

  const metrics: MetricItem[] = [
    { id: 'records', label: id ? 'Rekaman' : 'Records', value: '315', detail: id ? '30 hari' : '30 days', delta: '+11', status: id ? 'Demo' : 'Demo', icon: Database },
    { id: 'rising', label: id ? 'Naik' : 'Rising', value: '90', detail: id ? 'momentum positif' : 'positive momentum', delta: '+12%', status: id ? 'Estimasi' : 'Estimate', tone: 'green', icon: TrendingUp },
    { id: 'falling', label: id ? 'Turun' : 'Falling', value: '60', detail: id ? 'perlu ditinjau' : 'needs review', delta: '-8%', status: id ? 'Estimasi' : 'Estimate', tone: 'red', icon: TrendingDown },
    { id: 'reopened', label: id ? 'Dibuka ulang' : 'Reopened', value: '15', detail: id ? 'sinyal lama aktif' : 'old signal active', delta: '+4', status: id ? 'Demo' : 'Demo', tone: 'blue', icon: BrainCircuit },
    { id: 'value', label: id ? 'Nilai potensial' : 'Potential value', value: 'Rp 8,2M', detail: id ? 'bukan revenue aktual' : 'not actual revenue', delta: '+18%', status: id ? 'Prediksi' : 'Forecast', tone: 'green', icon: CircleDollarSign },
  ];

  const data = useMemo(() => {
    const notes = [
      id ? 'Baseline pemindaian lokal.' : 'Local scan baseline.',
      id ? 'Tiga sinyal baru dari pasar lokal.' : 'Three new local market signals.',
      id ? 'Satu asumsi dibatalkan setelah review.' : 'One assumption was removed after review.',
      id ? 'Kompetitor baru terdeteksi.' : 'A new competitor was detected.',
      id ? 'Evidence perilaku menambah confidence.' : 'Behavioral evidence increased confidence.',
      id ? 'Peluang lama kembali relevan.' : 'A dormant opportunity became relevant again.',
      id ? 'Scan hari ini menambah 11 rekaman.' : 'Today’s scan added 11 records.',
    ];
    const values = opportunityValues[metric][period];
    const comparison = values.map((value, index) => {
      if (metric === 'falling') return value + Math.max(4, value * 0.16) - index * 0.4;
      if (metric === 'reopened') return Math.max(0, value * 0.62);
      return value * (0.62 + index * 0.018);
    });
    return series(period, values, comparison, notes);
  }, [id, metric, period]);

  const selected = metrics.find((item) => item.id === metric) ?? metrics[1];
  const formatValue = metric === 'value'
    ? (value: number) => `Rp ${value.toFixed(1)}M`
    : (value: number) => `${Math.round(value)}`;

  const scan = () => {
    if (scanState === 'running') return;
    setScanState('running');
    window.setTimeout(() => setScanState('done'), 850);
  };

  return (
    <div className="tool-view-stack insight-view-stack">
      <MetricDeck items={metrics} activeId={metric} onSelect={setMetric} />
      <AreaTrendChart
        eyebrow={id ? 'Aktivitas peluang' : 'Opportunity activity'}
        title={`${selected.label} · ${period}`}
        data={data}
        period={period}
        onPeriodChange={setPeriod}
        valueLabel={selected.label}
        formatValue={formatValue}
        footer={scanState === 'done'
          ? (id ? 'Pemindaian lokal selesai · 3 sinyal baru' : 'Local scan complete · 3 new signals')
          : (id ? 'Data demo lokal · alasan perubahan tersedia saat hover' : 'Local demo data · hover for movement context')}
        actionLabel={scanState === 'running'
          ? (id ? 'Memindai…' : 'Scanning…')
          : (id ? 'Analisis hari ini' : 'Analyze today')}
        onAction={scan}
        tone="green"
        language={language}
        curve="linear"
        comparisonLabel={id ? 'Baseline pasar' : 'Market baseline'}
      />
    </div>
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

const financeData: Record<string, Record<ChartPeriod, TrendPoint[]>> = {
  cash: {
    '7D': series('7D', [27, 28, 27.5, 29, 30.2, 31.1, 32.3], [25, 25.5, 26, 26.4, 27, 27.5, 28]),
    '30D': series('30D', [24, 25.8, 27.2, 26.5, 28.8, 30.4, 32.3], [23, 24, 25, 26, 27, 28, 29]),
    '90D': series('90D', [18, 20, 22.5, 24, 26, 29, 32.3], [19, 20.5, 22, 23.5, 25, 27, 29]),
    '1Y': series('1Y', [12, 15, 18, 21, 24, 28, 32.3], [13, 16, 19, 22, 25, 28, 31]),
  },
  budget: {
    '7D': series('7D', [1.2, 1.8, 2.5, 3.2, 4.1, 5.2, 6.1], [6.1, 6.1, 6.1, 6.1, 6.1, 6.1, 6.1]),
    '30D': series('30D', [.8, 1.4, 2.1, 3, 4, 5.1, 6.1], [6.1, 6.1, 6.1, 6.1, 6.1, 6.1, 6.1]),
    '90D': series('90D', [.6, 1.2, 1.8, 2.7, 3.6, 4.8, 6.1], [6.1, 6.1, 6.1, 6.1, 6.1, 6.1, 6.1]),
    '1Y': series('1Y', [.4, .8, 1.5, 2.4, 3.5, 4.9, 6.1], [6.1, 6.1, 6.1, 6.1, 6.1, 6.1, 6.1]),
  },
  forecast: {
    '7D': series('7D', [11, 18, 28, 42, 61, 83, 108], [42, 58, 76, 94, 116, 139, 165]),
    '30D': series('30D', [8, 16, 24, 19, 38, 45, 30], [45, 82, 126, 173, 228, 291, 365.3]),
    '90D': series('90D', [18, 32, 48, 67, 92, 124, 162], [64, 112, 172, 236, 310, 392, 486]),
    '1Y': series('1Y', [60, 92, 128, 175, 232, 305, 390], [110, 180, 260, 360, 480, 620, 790]),
  },
  actual: {
    '7D': series('7D', [4, 8, 12, 16, 20, 25, 30], [42, 58, 76, 94, 116, 139, 165]),
    '30D': series('30D', [3, 8, 11, 9, 16, 22, 30], [45, 82, 126, 173, 228, 291, 365.3]),
    '90D': series('90D', [8, 18, 28, 42, 61, 84, 112], [64, 112, 172, 236, 310, 392, 486]),
    '1Y': series('1Y', [28, 52, 81, 118, 163, 219, 286], [110, 180, 260, 360, 480, 620, 790]),
  },
  runway: {
    '7D': series('7D', [6.3, 6.4, 6.5, 6.7, 6.8, 7, 7.1], [6, 6, 6, 6, 6, 6, 6]),
    '30D': series('30D', [5.8, 6, 6.1, 6.3, 6.5, 6.8, 7.1], [6, 6, 6, 6, 6, 6, 6]),
    '90D': series('90D', [4.9, 5.2, 5.6, 5.9, 6.3, 6.7, 7.1], [6, 6, 6, 6, 6, 6, 6]),
    '1Y': series('1Y', [3.2, 3.8, 4.5, 5.1, 5.8, 6.5, 7.1], [6, 6, 6, 6, 6, 6, 6]),
  },
};

function FinanceView({ language }: { language: AppLanguage }) {
  const id = language === 'id';
  const [period, setPeriod] = useState<ChartPeriod>('30D');
  const [metric, setMetric] = useState('actual');
  const metrics: MetricItem[] = [
    { id: 'cash', label: id ? 'Kas tersedia' : 'Cash available', value: 'Rp 32,3jt', detail: id ? 'saldo demo saat ini' : 'current demo balance', delta: '+8,2%', status: id ? 'Demo' : 'Demo', icon: WalletCards },
    { id: 'budget', label: id ? 'Budget validasi' : 'Validation budget', value: 'Rp 6,1jt', detail: id ? 'guardrail terpisah' : 'separate guardrail', delta: '73% used', status: id ? 'Estimasi' : 'Estimate', tone: 'green', icon: ShieldCheck },
    { id: 'forecast', label: id ? 'Revenue forecast' : 'Forecast revenue', value: 'Rp 365,3jt', detail: id ? '30 hari' : '30 days', delta: '+18%', status: id ? 'Prediksi' : 'Forecast', tone: 'green', icon: TrendingUp },
    { id: 'actual', label: id ? 'Revenue aktual' : 'Actual revenue', value: 'Rp 30jt', detail: '-92% vs forecast', delta: '+5jt', status: id ? 'Aktual' : 'Actual', tone: 'red', icon: PieChart },
    { id: 'runway', label: 'Runway', value: '7,1 months', detail: id ? 'skenario demo' : 'demo scenario', delta: '+1,1', status: id ? 'Estimasi' : 'Estimate', tone: 'yellow', icon: Hourglass },
  ];
  const selected = metrics.find((item) => item.id === metric) ?? metrics[3];
  const currentData = financeData[metric][period];
  const isMoney = metric !== 'runway';
  const formatter = (value: number) => isMoney ? `Rp ${value.toFixed(value < 10 ? 1 : 0)}jt` : `${value.toFixed(1)} mo`;
  const bars = periodLabels[period].map((label, index) => ({
    label,
    value: [3, 8, 11, 9, 16, 22, 30][index],
    detail: id ? 'revenue aktual' : 'actual revenue',
  }));

  return (
    <div className="tool-view-stack insight-view-stack">
      <MetricDeck items={metrics} activeId={metric} onSelect={setMetric} />
      <div className="insight-finance-toolbar">
        <div><InsightStatus tone="green">{id ? 'Local demo · interaktif' : 'Local demo · interactive'}</InsightStatus><span>{id ? 'Klik metrik untuk mengubah fokus chart.' : 'Click a metric to change chart focus.'}</span></div>
        <div className="insight-inline-periods">
          {(['7D', '30D', '90D', '1Y'] as ChartPeriod[]).map((value) => <button key={value} className={period === value ? 'is-active' : ''} onClick={() => setPeriod(value)}>{value}</button>)}
        </div>
      </div>
      <div className="insight-dashboard-split">
        <InteractiveBarChart title={id ? 'Revenue aktual' : 'Actual revenue'} eyebrow={id ? 'Per periode' : 'Per period'} data={bars} formatValue={(value) => `Rp ${value}jt`} tone="purple" />
        <DualTrendChart title={`${selected.label} · ${period}`} eyebrow={id ? 'Aktual vs pembanding' : 'Actual vs comparison'} data={currentData} primaryLabel={metric === 'forecast' ? (id ? 'Prediksi' : 'Forecast') : (id ? 'Aktual' : 'Actual')} comparisonLabel={metric === 'budget' ? (id ? 'Batas budget' : 'Budget limit') : metric === 'runway' ? (id ? 'Batas aman' : 'Safe line') : 'Forecast'} formatValue={formatter} curve="linear" />
      </div>
    </div>
  );
}

function MarketingView({ language }: { language: AppLanguage }) {
  const id = language === 'id';
  const [period, setPeriod] = useState<ChartPeriod>('30D');
  const [campaign, setCampaign] = useState(0);
  const campaigns = [
    { name: 'Bogor Property Reality Check', channel: 'Instagram + TikTok', response: 4.8, leads: 36 },
    { name: 'Stop AI-Decorated Productivity', channel: 'LinkedIn + X', response: 2.9, leads: 18 },
    { name: 'Menu Redesign Before/After', channel: 'Instagram + YouTube', response: 3.7, leads: 24 },
  ];
  const selected = campaigns[campaign];
  const trend = series(period, [1.2, 1.8, 2.4, 2.1, 3.2, 3.9, selected.response], undefined, [
    id ? 'Baseline eksperimen.' : 'Experiment baseline.',
    id ? 'Hook pertama diuji.' : 'First hook tested.',
    id ? 'Audience dipersempit.' : 'Audience narrowed.',
    id ? 'Respons menurun setelah repetisi.' : 'Response softened after repetition.',
    id ? 'Creative kedua menaikkan respons.' : 'Second creative improved response.',
    id ? 'Lead quality mulai stabil.' : 'Lead quality started to stabilize.',
    id ? `${selected.leads} lead berkualitas terdeteksi.` : `${selected.leads} qualified leads detected.`,
  ]);
  return (
    <div className="tool-view-stack insight-view-stack">
      <MetricDeck items={[
        { id: 'signals', label: id ? 'Sinyal aktif' : 'Active signals', value: '3', detail: id ? '2 naik' : '2 rising', delta: '+1', status: id ? 'Demo' : 'Demo', tone: 'green' },
        { id: 'campaigns', label: id ? 'Kampanye' : 'Campaigns', value: '3', detail: id ? '1 aktif' : '1 active', status: id ? 'Demo' : 'Demo' },
        { id: 'response', label: id ? 'Rata-rata respons' : 'Avg response', value: `${selected.response}%`, detail: id ? 'demo internal' : 'internal demo', delta: '+0,8%', status: id ? 'Estimasi' : 'Estimate', tone: 'green' },
        { id: 'leads', label: id ? 'Lead berkualitas' : 'Qualified leads', value: `${selected.leads}`, detail: id ? 'lintas channel' : 'across channels', delta: '+9', status: id ? 'Demo' : 'Demo', tone: 'yellow' },
        { id: 'revenue', label: id ? 'Revenue teratribusi' : 'Attributed revenue', value: 'Rp 0', detail: id ? 'aktual saja' : 'actual only', status: id ? 'Aktual' : 'Actual', tone: 'red' },
      ]} />
      <div className="marketing-layout fluid-marketing-layout insight-marketing-layout">
        <AreaTrendChart eyebrow={id ? 'Respons kampanye' : 'Campaign response'} title={selected.name} data={trend} period={period} onPeriodChange={setPeriod} valueLabel={id ? 'Respons' : 'Response'} formatValue={(value) => `${value.toFixed(1)}%`} footer={`${selected.channel} · ${selected.leads} leads`} tone="red" language={language} curve="soft" />
        <section className="campaign-list clean-list">
          <header><span>{id ? 'Kampanye' : 'Campaigns'}</span><strong>{id ? 'Pilih eksperimen' : 'Choose experiment'}</strong></header>
          {campaigns.map((item, index) => (
            <button key={item.name} className={campaign === index ? 'is-selected' : ''} onClick={() => setCampaign(index)}>
              <i className={index === 0 ? 'green' : ''} /><span><strong>{item.name}</strong><small>{item.channel} · {item.response}%</small></span><ArrowRight size={15} />
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}

function CalendarView({ language }: { language: AppLanguage }) {
  const id = language === 'id';
  const [selected, setSelected] = useState(14);
  const [monthOffset, setMonthOffset] = useState(0);
  const months = id ? ['Juni 2026', 'Juli 2026', 'Agustus 2026'] : ['June 2026', 'July 2026', 'August 2026'];
  return (
    <div className="calendar-tool-layout fluid-calendar-layout">
      <section className="calendar-board">
        <header><button onClick={() => setMonthOffset((value) => Math.max(-1, value - 1))}>‹</button><strong>{months[monthOffset + 1]}</strong><button onClick={() => setMonthOffset((value) => Math.min(1, value + 1))}>›</button><span /><button className="is-active">{id ? 'Bulan' : 'Month'}</button></header>
        <div className="calendar-weekdays">{(id ? ['Sen','Sel','Rab','Kam','Jum','Sab','Min'] : ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']).map((day) => <span key={day}>{day}</span>)}</div>
        <div className="calendar-cells">{Array.from({ length: 28 }, (_, index) => {
          const day = index + 1;
          return <button key={day} className={selected === day ? 'is-selected' : ''} onClick={() => setSelected(day)}><strong>{day}</strong>{[5,12,14,16,18,24].includes(day) && <i />}{selected === day && <small>{id ? '1 update' : '1 update'}</small>}</button>;
        })}</div>
      </section>
      <aside className="calendar-detail"><span>{id ? 'Tanggal dipilih' : 'Selected date'}</span><h3>{selected} {months[monthOffset + 1]}</h3><article><Target size={18} /><div><strong>{id ? 'Review Opportunity Radar' : 'Review Opportunity Radar'}</strong><small>{id ? 'Pilih satu eksperimen untuk dijalankan minggu ini.' : 'Choose one experiment to run this week.'}</small></div><ArrowRight size={15} /></article></aside>
    </div>
  );
}

function MemoryView({ language }: { language: AppLanguage }) {
  const id = language === 'id';
  const [period, setPeriod] = useState<ChartPeriod>('90D');
  const memoryTrend = series(period, [58, 64, 66, 72, 78, 82, 86], undefined, [
    id ? 'Baseline memori.' : 'Memory baseline.',
    id ? 'Dua sumber ditautkan.' : 'Two sources linked.',
    id ? 'Kontradiksi pertama ditandai.' : 'First contradiction flagged.',
    id ? 'Decision rationale ditambahkan.' : 'Decision rationale added.',
    id ? 'Outcome coverage membaik.' : 'Outcome coverage improved.',
    id ? 'Sumber lebih mudah ditelusuri.' : 'Sources became easier to trace.',
    id ? 'Quality score mencapai 86%.' : 'Quality score reached 86%.',
  ]);
  return (
    <div className="memory-tool-layout fluid-memory-layout">
      <section className="memory-ring-card"><span>{id ? 'Kualitas memori' : 'Memory quality'}</span><div className="memory-ring"><strong>86%</strong><small>{id ? 'kualitas' : 'quality'}</small></div><p>{id ? 'Konsistensi, sumber, kontradiksi, dan cakupan outcome.' : 'Consistency, source traceability, contradiction handling, and outcome coverage.'}</p></section>
      <AreaTrendChart eyebrow={id ? 'Kurva pembelajaran' : 'Learning curve'} title={id ? 'Intelligence proyek' : 'Project intelligence'} data={memoryTrend} period={period} onPeriodChange={setPeriod} valueLabel={id ? 'Kualitas' : 'Quality'} formatValue={(value) => `${Math.round(value)}%`} footer="v2.2 · local memory" tone="purple" language={language} curve="soft" />
      <section className="scorecard"><header><span>{id ? 'Evaluasi' : 'Evaluation'}</span><strong>{id ? 'Scorecard agent' : 'Agent scorecard'}</strong></header>{[[id ? 'Penalaran' : 'Reasoning',91],[id ? 'Akurasi' : 'Accuracy',78],[id ? 'Memori' : 'Memory',86],[id ? 'Kegunaan' : 'Usefulness',89]].map(([label,value], index) => <div key={label as string}><span>{label}</span><strong>{value}%</strong><i><em style={{ width: `${value}%` }} /></i></div>)}</section>
    </div>
  );
}

function MapsView({ language }: { language: AppLanguage }) {
  const id = language === 'id';
  const [selected, setSelected] = useState(0);
  const [radius, setRadius] = useState(10);
  const places = [['Restaurant A','86','4.2 · 148 reviews'],['Restaurant B','78','4.4 · 96 reviews'],['Restaurant C','71','4.1 · 63 reviews']];
  return (
    <div className="maps-tool-layout fluid-maps-layout">
      <section className="real-map-placeholder is-photo-map">
        <img className="map-demo-image" src={`${import.meta.env.BASE_URL}assets/maps/demo-map.png`} alt={id ? 'Preview peta area target' : 'Target area map preview'} />
        <div className="map-radius-ring" style={{ width: `${Math.min(300, 72 + radius * 4.3)}px`, height: `${Math.min(300, 72 + radius * 4.3)}px` }} />
        {[0,1,2].map((index) => <button key={index} onClick={() => setSelected(index)} className={`map-pin p${index + 1} ${selected === index ? 'is-selected' : ''}`}>{index + 1}</button>)}
        <div className="map-search"><Search size={15} /><span>{id ? `Restoran sekitar Bogor · ${radius} km` : `Restaurants around Bogor · ${radius} km`}</span></div>
        <div className="map-radius-switcher">{[1,5,10,25,50].map((value) => <button key={value} className={radius === value ? 'is-active' : ''} onClick={() => setRadius(value)}>{value} km</button>)}</div>
        <div className="map-status"><strong>{id ? '3 target berkualitas' : '3 qualified targets'}</strong><small>{id ? 'Peta demo visual · adapter live menyusul.' : 'Visual map demo · live adapter later.'}</small></div>
      </section>
      <aside className="map-results clean-list"><header><span>{id ? 'Tempat terurut' : 'Ranked places'}</span><strong>{id ? 'Peluang terbaik dulu' : 'Best opportunity first'}</strong></header>{places.map(([name,score,detail], index) => <button key={name} className={selected === index ? 'is-selected' : ''} onClick={() => setSelected(index)}><span className="result-rank">{index+1}</span><div><strong>{name}</strong><small>{detail}</small></div><em>{score}</em></button>)}</aside>
    </div>
  );
}

const developmentCopy: Record<string, { en: [string,string]; id: [string,string] }> = {
  'agent-lab': { en: ['Agents develop here before production', 'Role, data, memory, findings, evaluation, version, and promotion gate remain visible.'], id: ['Agent dikembangkan di sini sebelum production', 'Role, data, memori, temuan, evaluasi, versi, dan promotion gate tetap terlihat.'] },
  'training-progress': { en: ['Training progress must be visible', 'Compare learning curves instead of trusting a percentage alone.'], id: ['Progres training harus terlihat', 'Bandingkan kurva pembelajaran, bukan hanya satu angka persentase.'] },
  findings: { en: ['What did each agent discover?', 'Challenge, compare, and approve findings before shared memory.'], id: ['Apa yang ditemukan setiap agent?', 'Uji, bandingkan, dan setujui temuan sebelum masuk memori bersama.'] },
  evaluation: { en: ['Evaluate the whole intelligence profile', 'Reasoning, accuracy, memory, usefulness, and errors are reviewed together.'], id: ['Evaluasi seluruh profil intelligence', 'Penalaran, akurasi, memori, kegunaan, dan error ditinjau bersama.'] },
  versions: { en: ['Every important change has a version', 'Instructions, data access, memory, and behavior can be compared and restored.'], id: ['Setiap perubahan penting punya versi', 'Instruksi, akses data, memori, dan perilaku dapat dibandingkan serta dipulihkan.'] },
  'promotion-gate': { en: ['Human approval protects production', 'Agents cannot promote themselves or silently change the shared system.'], id: ['Persetujuan manusia melindungi production', 'Agent tidak dapat mempromosikan diri atau mengubah sistem diam-diam.'] },
};

function DevelopmentView({ toolId, language }: { toolId: ToolId; language: AppLanguage }) {
  const id = language === 'id';
  const copy = developmentCopy[toolId]?.[language] ?? developmentCopy['agent-lab'][language];
  const [stage, setStage] = useState(0);
  const [trainingPeriod, setTrainingPeriod] = useState<ChartPeriod>('90D');
  if (toolId === 'training-progress') {
    return (
      <div className="tool-view-stack insight-view-stack">
        <MetricDeck items={[
          { id: 'dev', label: 'Development', value: '3', detail: id ? 'agent aktif' : 'active agents', status: id ? 'Demo' : 'Demo' },
          { id: 'testing', label: 'Testing', value: '1', detail: id ? 'siap evaluasi' : 'ready for evaluation', status: id ? 'Demo' : 'Demo', tone: 'blue' },
          { id: 'review', label: 'Review', value: '0', detail: id ? 'menunggu human gate' : 'waiting human gate', status: id ? 'Demo' : 'Demo', tone: 'yellow' },
          { id: 'production', label: 'Production', value: '1', detail: id ? 'agent disetujui' : 'approved agent', status: id ? 'Demo' : 'Demo', tone: 'green' },
        ]} />
        <AreaTrendChart eyebrow={id ? 'Readiness agent' : 'Agent readiness'} title={id ? 'Progres pembelajaran' : 'Learning progress'} data={series(trainingPeriod,[42,48,53,61,68,76,86],undefined,[id ? 'Prompt dasar dibuat.' : 'Base prompt created.',id ? 'Data source ditambah.' : 'Data source added.',id ? 'Memory diuji.' : 'Memory tested.',id ? 'Hallucination challenge.' : 'Hallucination challenge.',id ? 'Feedback internal.' : 'Internal feedback.',id ? 'Evaluasi kedua.' : 'Second evaluation.',id ? 'Siap human review.' : 'Ready for human review.'])} period={trainingPeriod} onPeriodChange={setTrainingPeriod} valueLabel="Readiness" formatValue={(value)=>`${value}%`} footer={id ? 'Demo evaluasi lokal' : 'Local evaluation demo'} tone="blue" language={language} curve="linear" />
      </div>
    );
  }
  return (
    <div className="tool-view-stack">
      <div className="pipeline-flow">{[[id ? 'Pengembangan' : 'Development','3'],['Testing','1'],['Review','0'],['Production','1']].map(([label,count], index) => <button key={label} className={stage === index ? 'is-active' : ''} onClick={() => setStage(index)}><span>0{index+1}</span><strong>{label}</strong><small>{count} agents</small>{index < 3 && <ArrowRight size={15} />}</button>)}</div>
      <div className="agent-layout fluid-agent-layout">
        <section className="agent-copy"><span className="tool-kicker">Development intelligence</span><h3>{copy[0]}</h3><p>{copy[1]}</p><button>{id ? 'Buka agent terpilih' : 'Open selected agent'} <ArrowRight size={14} /></button></section>
        <section className="agent-cards clean-list">{[['NI','Nando Intelligence','86','Production'],['BI','Bagus Intelligence','67','Testing'],['FI','Finance Intelligence','48','Development'],['MI','Marketing Intelligence','39','Development']].map(([initials,name,score,status], index) => <article key={name}><span>{initials}</span><div><strong>{name}</strong><small>{status}</small><i><em style={{ width: `${score}%` }} /></i></div><b>{score}%</b></article>)}</section>
      </div>
    </div>
  );
}

const workspaceCopy: Record<string, { en: [string,string]; id: [string,string] }> = {
  projects: { en: ['Projects keep one objective and one memory', 'Each project can contain a main chat, research, pricing, outreach, and execution sub-chats.'], id: ['Proyek menjaga satu tujuan dan satu memori', 'Setiap proyek dapat memiliki chat utama, riset, pricing, outreach, dan sub-chat eksekusi.'] },
  'sub-chats': { en: ['Split complex work without losing context', 'Sub-chats inherit approved project memory but keep their own focused discussion.'], id: ['Pisahkan pekerjaan kompleks tanpa kehilangan konteks', 'Sub-chat mewarisi memori proyek yang disetujui namun tetap fokus.'] },
  'decision-room': { en: ['Humans and agents discuss one decision', 'Mention a person or agent, attach evidence, and require approval before action.'], id: ['Manusia dan agent membahas satu keputusan', 'Mention orang atau agent, lampirkan bukti, dan wajibkan approval.'] },
  'shared-memory': { en: ['Only approved context becomes shared', 'Private notes and agent findings stay separate until a human promotes them.'], id: ['Hanya konteks yang disetujui menjadi shared', 'Catatan pribadi dan temuan agent tetap terpisah sampai dipromosikan manusia.'] },
  tasks: { en: ['Turn decisions into measurable actions', 'Every task keeps owner, deadline, evidence, and the decision that created it.'], id: ['Ubah keputusan menjadi aksi terukur', 'Setiap tugas menyimpan owner, deadline, bukti, dan keputusan pembentuknya.'] },
};

function WorkspaceView({ toolId, project, language }: { toolId: ToolId; project?: Project; language: AppLanguage }) {
  const id = language === 'id';
  const copy = workspaceCopy[toolId]?.[language] ?? workspaceCopy.projects[language];
  const [selected, setSelected] = useState(0);
  const folders = id ? ['Diskusi utama','Analisis peluang','Strategi kontak','Simulasi finance','Rencana eksekusi'] : ['Main discussion','Opportunity analysis','Contact strategy','Finance simulation','Execution plan'];
  return (
    <div className="workspace-tool-layout fluid-workspace-layout">
      <section className="workspace-project-card"><span className="tool-kicker">{id ? 'Proyek aktif' : 'Active project'}</span><h3>{project?.name ?? 'Opportunity Intelligence OS'}</h3><p>{copy[0]}</p><small>{copy[1]}</small><button>{id ? 'Buka proyek' : 'Open project'} <ArrowRight size={14} /></button></section>
      <section className="workspace-folder-list clean-list"><header><span>{id ? 'Struktur proyek' : 'Project structure'}</span><strong>Sub chats</strong></header>{folders.map((item,index) => <button key={item} className={selected === index ? 'is-selected' : ''} onClick={() => setSelected(index)}><span><MessageSquareMore size={15} /></span><div><strong>{item}</strong><small>{index === selected ? (id ? 'Aktif sekarang' : 'Active now') : (id ? 'Siap saat dibutuhkan' : 'Ready when needed')}</small></div><ArrowRight size={15} /></button>)}</section>
      <section className="workspace-memory-card"><BrainCircuit size={20} /><span>{id ? 'Memori proyek' : 'Project memory'}</span><strong>{project?.memory.currentFocus ?? (id ? 'UI chat-first dan contextual tools.' : 'Chat-first UI and contextual tools.')}</strong><small>{project?.memory.nextAction ?? (id ? 'Validasi aksi bernilai berikutnya.' : 'Validate the next useful action.')}</small></section>
    </div>
  );
}

const systemCopy: Record<string, { en: [string,string]; id: [string,string] }> = {
  'data-sources': { en: ['Agent reads only approved sources', 'Raw data keeps source, timestamp, status, and access scope.'], id: ['Agent hanya membaca sumber yang disetujui', 'Data mentah menyimpan sumber, timestamp, status, dan scope akses.'] },
  'api-ai': { en: ['Each intelligence can use its own provider', 'Provider, model, role, memory, and endpoint remain separate.'], id: ['Setiap intelligence dapat memakai provider sendiri', 'Provider, model, role, memori, dan endpoint tetap terpisah.'] },
  integrations: { en: ['Connect external tools without exposing keys', 'Google Maps, Supabase, webhooks, and business APIs run through a server layer.'], id: ['Hubungkan tool eksternal tanpa membuka key', 'Google Maps, Supabase, webhook, dan API bisnis berjalan lewat server layer.'] },
  usage: { en: ['Usage must be visible before it becomes expensive', 'Track model tokens, API requests, storage, scheduled jobs, and user limits.'], id: ['Penggunaan harus terlihat sebelum menjadi mahal', 'Lacak token model, request API, storage, scheduled job, dan batas user.'] },
  settings: { en: ['System behavior stays under human control', 'Workspace, appearance, memory, notifications, privacy, and permissions.'], id: ['Perilaku sistem tetap di bawah kontrol manusia', 'Workspace, tampilan, memori, notifikasi, privasi, dan permission.'] },
  trash: { en: ['Soft delete first, restore when needed', 'Hard delete requires permission, confirmation, and an audit record.'], id: ['Soft delete dahulu, restore saat dibutuhkan', 'Hard delete membutuhkan permission, konfirmasi, dan audit record.'] },
};

function SystemView({ toolId, language }: { toolId: ToolId; language: AppLanguage }) {
  const id = language === 'id';
  const copy = systemCopy[toolId]?.[language] ?? systemCopy['data-sources'][language];
  const [connected, setConnected] = useState<Record<string, boolean>>({ observations: true });
  const cards = [
    ['market','Market & Currency Feed','860 records','Demo',Database],
    ['news','Indonesia News & Regulation','312 records','Demo',Network],
    ['observations','Internal Observations','148 records','Connected',BrainCircuit],
    ['maps','Google Maps & Places','0 cached','Key required',MapPinned],
  ] as const;
  return (
    <div className="tool-view-stack">
      <section className="system-intro"><div><span className="tool-kicker">System intelligence</span><h3>{copy[0]}</h3><p>{copy[1]}</p></div><button>{id ? 'Konfigurasi' : 'Configure'} <Settings2 size={14} /></button></section>
      <div className="system-source-list clean-list">{cards.map(([key,name,records,status,Icon], index) => {
        const active = connected[key] ?? false;
        return <button key={name} className={active ? 'is-connected' : ''} onClick={() => setConnected((current) => ({ ...current, [key]: !active }))}><span><Icon size={18} /></span><div><strong>{name}</strong><small>{records}</small></div><em>{active ? (id ? 'Terhubung' : 'Connected') : status}</em>{active ? <Wifi size={15} /> : <WifiOff size={15} />}</button>;
      })}</div>
    </div>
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
  return <section className="general-tool-card"><Sparkles size={22} /><div><span className="tool-kicker">General tool</span><h3>{content[0]}</h3><p>{content[1]}</p></div><button onClick={onContinue}>{id ? 'Lanjutkan' : 'Continue'} <ArrowRight size={14} /></button></section>;
}

export function ToolBody({
  toolId,
  project,
  language = 'en',
  questTab,
  experimentEntry,
  onQuestTabChange,
  onContinue,
}: {
  toolId: ToolId;
  project?: Project;
  language?: AppLanguage;
  questTab?: AlgorithmTab;
  experimentEntry?: ExperimentEntry;
  onQuestTabChange?: (tab: AlgorithmTab) => void;
  onContinue?: () => void;
}) {
  switch (toolId) {
    case 'opportunity-board': return <OpportunityBoard language={language} />;
    case 'deep-analysis': return <DeepAnalysis language={language} />;
    case 'quest-lab': return <QuestLab activeTab={questTab} onTabChange={onQuestTabChange} experimentEntry={experimentEntry} />;
    case 'strategy': return <StrategyView language={language} />;
    case 'finance': return <FinanceView language={language} />;
    case 'marketing': return <MarketingView language={language} />;
    case 'calendar': return <CalendarView language={language} />;
    case 'memory': return <MemoryView language={language} />;
    case 'maps': return <MapsView language={language} />;
    case 'agent-lab':
    case 'training-progress':
    case 'findings':
    case 'evaluation':
    case 'versions':
    case 'promotion-gate': return <DevelopmentView toolId={toolId} language={language} />;
    case 'projects':
    case 'sub-chats':
    case 'decision-room':
    case 'shared-memory':
    case 'tasks': return <WorkspaceView toolId={toolId} project={project} language={language} />;
    case 'data-sources':
    case 'api-ai':
    case 'integrations':
    case 'usage':
    case 'settings':
    case 'trash': return <SystemView toolId={toolId} language={language} />;
    default: return <GeneralView toolId={toolId} language={language} onContinue={onContinue} />;
  }
}

export function AdaptiveCanvas({ activeTool, expanded, project, language, onToggle, onOpenFullView }: AdaptiveCanvasProps) {
  if (activeTool === 'ask-anything') return null;
  const tool = getTool(activeTool);
  const group = getToolGroup(activeTool);

  return (
    <section className={`adaptive-canvas tool-adaptive-canvas ${expanded ? 'is-expanded' : 'is-collapsed'}`}>
      <header className="canvas-header">
        <div className="canvas-title">
                    <div><span className="eyebrow">{groupLabel(group.id, language)}</span><strong>{toolLabel(tool.id, language)}{project ? ` · ${project.name}` : ''}</strong></div>
        </div>
        <div className="canvas-header-actions">
          <button className="canvas-open-button" onClick={() => onOpenFullView(activeTool)}><ExternalLink size={14} /> {language === 'id' ? 'Buka layar penuh' : 'Open full view'}</button>
          <button className="icon-button canvas-toggle-button" onClick={onToggle} aria-label={expanded ? 'Minimize canvas' : 'Expand canvas'}>{expanded ? <Minus size={17} /> : <ChevronDown size={17} />}</button>
        </div>
      </header>

      {expanded ? (
        <div key={activeTool} className="canvas-body tool-canvas-body">
          <ToolBody toolId={activeTool} project={project} language={language} onContinue={() => onOpenFullView(activeTool)} />
        </div>
      ) : (
        <button key="collapsed" className="collapsed-canvas-line" onClick={onToggle}>
          <Sparkles size={14} /><span>{toolLabel(tool.id, language)} {language === 'id' ? 'aktif' : 'is active'}</span><ChevronDown size={15} />
        </button>
      )}
    </section>
  );
}
