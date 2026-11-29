import { useEffect, useRef, useState } from 'react';
import {
  ChartNoAxesCombined, Check, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList,
  Compass, FlaskConical, GitFork, HardDrive, ListTodo, MessageCircle, Scale,
  Settings2, Tag, TrendingUp, Wifi, WifiOff, type LucideIcon,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import './judgeTour.css';

type Goal = 'explore' | 'compare' | 'execute';
type Opportunity = 'pricing' | 'growth' | 'operations';
type Outcome = 'map' | 'task' | 'experiment';
type Preview = 'chat' | 'map' | 'practice';

interface TourChoices {
  goal: Goal;
  opportunity: Opportunity;
  outcome: Outcome;
}

export interface JudgeTourSelection extends TourChoices {
  starterPrompt: string;
}

interface JudgeTourProps {
  language: AppLanguage;
  kind?: 'demo' | 'onboarding' | 'signin';
  cacheReady?: boolean;
  onLanguageChange: (language: AppLanguage) => void;
  onComplete: (selection: JudgeTourSelection) => void;
}

const initialChoices: TourChoices = { goal: 'compare', opportunity: 'pricing', outcome: 'map' };
const goalOptions = [
  { value: 'explore', icon: Compass }, { value: 'compare', icon: Scale }, { value: 'execute', icon: CheckCircle2 },
] as const;
const opportunityOptions = [
  { value: 'pricing', icon: Tag }, { value: 'growth', icon: TrendingUp }, { value: 'operations', icon: Settings2 },
] as const;
const outcomeOptions = [
  { value: 'map', icon: GitFork }, { value: 'task', icon: ListTodo }, { value: 'experiment', icon: FlaskConical },
] as const;
const previewOptions = [
  { value: 'chat', icon: MessageCircle }, { value: 'map', icon: GitFork }, { value: 'practice', icon: ClipboardList },
] as const;

const copy = {
  en: {
    language: 'Interface language', demo: 'Judge demo', signin: 'Local workspace',
    introTitle: 'From a question to a decision',
    introDemo: 'Choose a case, try the tools, and see what you can do without a connection.',
    introSignin: 'Open your workspace with the profile saved in this browser.',
    introOnboarding: 'Choose what you want to work on and see how INTOS works online and offline.',
    demoLogin: 'Open demo examples', tourLink: 'Take the guided tour', localLogin: 'Sign in on this device', demoNote: 'Demo work is temporary and ends when this tab closes.',
    onboardingNote: 'Your profile and workspace are saved in this browser.',
    groupTitle: 'What are you working on?', groupLead: 'Your choices prepare a message you can edit before sending.',
    goal: 'Your goal', opportunity: 'Opportunity to explore', outcome: 'What you want to produce',
    explore: 'Find a direction', compare: 'Weigh options', execute: 'Decide what to do',
    pricing: 'Ad pricing', growth: 'Customer growth', operations: 'Team operations',
    map: 'Decision map', task: 'Task', experiment: 'Experiment',
    previewTitle: 'Try the workflow', previewLead: 'Choose a step to see how the example moves through INTOS.',
    chat: 'Chat', practice: 'Put it to work', fictional: 'Fictional example',
    comparison: 'Compare options before choosing what to test.',
    taskDetail: 'Save as a task with a due date.', experimentDetail: 'Compare qualified inquiries.',
    online: 'Online', offline: 'Offline',
    onlineDetail: 'Cloud replies are available when configured and requested.',
    offlineReady: 'The workspace is cached on this device.',
    offlinePending: 'Keep this tab open while working offline. Opening it again requires a cached copy.',
    offlineDescription: 'Use the local guide, tasks and experiments without a connection.',
    back: 'Back', next: 'Continue', review: 'Review and enter',
    readyTitle: 'Welcome to INTOS', readyLead: 'Your starting choices are ready. Open the workspace to begin.',
    enter: 'Open workspace',
    samplePrefix: 'Fictional example.', buying: 'Seven of 12 design prospects stopped replying after the quote.',
    growing: 'A design studio gets referrals but has few returning customers.',
    running: 'A small design team loses time when it hands work over.',
  },
  id: {
    language: 'Bahasa antarmuka', demo: 'Demo untuk juri', signin: 'Ruang kerja lokal',
    introTitle: 'Dari pertanyaan ke keputusan',
    introDemo: 'Pilih satu kasus, coba alatnya, lalu lihat apa yang bisa dikerjakan tanpa internet.',
    introSignin: 'Buka ruang kerja dengan profil yang tersimpan di browser ini.',
    introOnboarding: 'Pilih yang ingin kamu kerjakan dan lihat cara INTOS bekerja saat daring maupun luring.',
    demoLogin: 'Buka contoh demo', tourLink: 'Ikuti tur singkat', localLogin: 'Masuk di perangkat ini', demoNote: 'Data demo bersifat sementara dan hilang saat tab ini ditutup.',
    onboardingNote: 'Profil dan ruang kerjamu tersimpan di browser ini.',
    groupTitle: 'Apa yang ingin kamu kerjakan?', groupLead: 'Pilihanmu menyiapkan pesan yang bisa diedit sebelum dikirim.',
    goal: 'Tujuan', opportunity: 'Peluang yang ingin dijajaki', outcome: 'Hasil yang kamu inginkan',
    explore: 'Cari arah', compare: 'Bandingkan pilihan', execute: 'Tentukan langkah',
    pricing: 'Harga di iklan', growth: 'Pertumbuhan pelanggan', operations: 'Operasional tim',
    map: 'Peta keputusan', task: 'Tugas', experiment: 'Eksperimen',
    previewTitle: 'Lihat alur kerjanya', previewLead: 'Pilih langkah untuk melihat bagaimana contoh ini diproses di INTOS.',
    chat: 'Percakapan', practice: 'Ambil tindakan', fictional: 'Contoh fiktif',
    comparison: 'Bandingkan pilihan sebelum menentukan apa yang akan diuji.',
    taskDetail: 'Simpan sebagai tugas dengan tenggat.', experimentDetail: 'Bandingkan prospek yang memenuhi syarat.',
    online: 'Daring', offline: 'Luring',
    onlineDetail: 'Pemrosesan awan tersedia jika sudah dikonfigurasi dan dipilih.',
    offlineReady: 'Ruang kerja siap dibuka tanpa internet di perangkat ini.',
    offlinePending: 'Biarkan tab ini terbuka saat bekerja luring. Membukanya kembali memerlukan salinan lokal.',
    offlineDescription: 'Gunakan panduan lokal, tugas, dan eksperimen tanpa internet.',
    back: 'Kembali', next: 'Lanjut', review: 'Tinjau dan masuk',
    readyTitle: 'Selamat datang di INTOS', readyLead: 'Pilihan awalmu sudah siap. Buka ruang kerja untuk mulai.',
    enter: 'Buka ruang kerja',
    samplePrefix: 'Contoh fiktif.', buying: 'Tujuh dari 12 calon pelanggan jasa desain berhenti membalas setelah menerima harga.',
    growing: 'Studio desain mendapat rujukan, tetapi hanya sedikit pelanggan yang kembali.',
    running: 'Tim desain kecil kehilangan waktu saat menyerahkan pekerjaan.',
  },
};

type TourCopy = typeof copy.en;

const sample = {
  en: {
    pricing: {
      question: 'Seven inquiries stopped after the quote. Should the ad show a starting price?',
      answer: 'Compare two ads that differ only in whether they show a starting price.',
      decision: 'When should customers see the price?',
      alternatives: ['Show a starting price', 'Share price at consultation'],
      task: 'Prepare two versions of the ad', experiment: 'Test price visibility', measure: 'Compare qualified inquiries.',
    },
    growth: {
      question: 'We get referrals, but few customers return. What should we try?',
      answer: 'Compare a follow-up after delivery with a quick review call a week later.',
      decision: 'How should we reconnect after a sale?',
      alternatives: ['Send a short follow-up', 'Offer a review call'],
      task: 'Draft two follow-up messages', experiment: 'Test the follow-up format', measure: 'Compare returning customers.',
    },
    operations: {
      question: 'Handoffs take too long. Which part of our routine should we change?',
      answer: 'Start with the handoff itself. Compare a written checklist with a short briefing.',
      decision: 'How should we hand work over?',
      alternatives: ['Use a written checklist', 'Hold a short briefing'],
      task: 'Draft the handoff checklist', experiment: 'Test the handoff format', measure: 'Compare time to start each task.',
    },
  },
  id: {
    pricing: {
      question: 'Tujuh calon pelanggan berhenti setelah menerima harga. Perlukah harga awal muncul di iklan?',
      answer: 'Bandingkan dua iklan yang hanya berbeda pada tampilan harga awal.',
      decision: 'Kapan pelanggan sebaiknya melihat harga?',
      alternatives: ['Tampilkan harga awal', 'Berikan harga saat konsultasi'],
      task: 'Siapkan dua versi iklan', experiment: 'Uji tampilan harga', measure: 'Bandingkan prospek yang memenuhi syarat.',
    },
    growth: {
      question: 'Kami mendapat rujukan, tapi jarang ada pelanggan yang kembali. Apa yang sebaiknya kami coba?',
      answer: 'Bandingkan pesan tindak lanjut setelah penyerahan dengan panggilan singkat seminggu kemudian.',
      decision: 'Bagaimana cara menghubungi pelanggan setelah penjualan?',
      alternatives: ['Kirim pesan singkat', 'Tawarkan panggilan evaluasi'],
      task: 'Siapkan dua contoh pesan', experiment: 'Uji cara menindaklanjuti', measure: 'Bandingkan jumlah pelanggan yang kembali.',
    },
    operations: {
      question: 'Serah terima membuat tim melambat. Bagian mana yang sebaiknya diubah?',
      answer: 'Mulai dari proses serah terima. Bandingkan daftar periksa dan pengarahan singkat.',
      decision: 'Bagaimana cara menyerahkan pekerjaan?',
      alternatives: ['Gunakan daftar periksa', 'Adakan pengarahan singkat'],
      task: 'Susun daftar periksa serah terima', experiment: 'Uji cara serah terima', measure: 'Bandingkan waktu hingga tugas dimulai.',
    },
  },
};


function makeStarterPrompt(language: AppLanguage, choices: TourChoices) {
  const strings = copy[language];
  const context = { pricing: strings.buying, growth: strings.growing, operations: strings.running }[choices.opportunity];
  const subject = strings[choices.opportunity].toLocaleLowerCase(language);

  if (choices.outcome === 'task') {
    return language === 'id'
      ? `Tambah tugas tinjau ${subject} dan catat satu langkah yang bisa dicoba besok.`
      : `Add a task to review ${subject} and record one next step tomorrow.`;
  }

  const ask = language === 'id'
    ? { explore: 'Beri tiga peluang yang layak dijajaki.', compare: 'Bandingkan tiga peluang dan jelaskan pilihan yang paling layak.', execute: 'Prioritaskan satu peluang dan jelaskan langkah pertamanya.' }
    : { explore: 'Suggest three opportunities worth exploring.', compare: 'Compare three opportunities and explain which is most practical.', execute: 'Prioritize one opportunity and explain its first step.' };
  const experiment = language === 'id'
    ? 'Rancang eksperimen yang membandingkan dua pilihan dengan satu tolok ukur.'
    : 'Design an experiment that compares two options using one measure.';
  return `${strings.samplePrefix} ${context} ${choices.outcome === 'experiment' ? experiment : ask[choices.goal]}`;
}

function preloadDemoAssets() {
  const assets = ['assets/brand/logo-clean.png', 'assets/brand/logo-white.png', 'assets/profile/avatar.png'];
  for (const asset of assets) {
    const image = new Image();
    image.src = `${import.meta.env.BASE_URL}${asset}`;
    void image.decode().catch(() => {});
  }
  // Warm the same code used for the first reply. Imports do not run inference.
  void import('../firebase/experimentRuntime').catch(() => {});
}

function ChoiceRow<T extends Goal | Opportunity | Outcome>({ legend, options, selected, onSelect, strings }: {
  legend: string;
  options: ReadonlyArray<{ value: T; icon: LucideIcon }>;
  selected: T;
  onSelect: (value: T) => void;
  strings: TourCopy;
}) {
  return <fieldset className="tour-choice-row">
    <legend>{legend}</legend>
    <div className="tour-choices">
      {options.map(({ value, icon: Icon }) => <label key={value}>
        <input type="radio" name={legend} value={value} checked={selected === value} onChange={() => onSelect(value)} />
        <Icon size={17} aria-hidden="true" />
        <span>{strings[value]}</span>
        {selected === value && <Check size={15} className="tour-choice-check" aria-hidden="true" />}
      </label>)}
    </div>
  </fieldset>;
}

function TourPreview({ preview, strings, example }: { preview: Preview; strings: TourCopy; example: typeof sample.en.pricing }) {
  return <div className="tour-preview-content" key={preview}>
    {preview === 'chat' && <div className="tour-demo-chat">
      <p className="tour-user-bubble">{example.question}</p>
      <div className="tour-assistant-row"><img alt="" src={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} />
        <p>{example.answer}</p>
      </div>
    </div>}
    {preview === 'map' && <div className="tour-demo-map">
      <p className="tour-map-question"><GitFork size={17} aria-hidden="true" />{example.decision}</p>
      <div className="tour-map-choices">{example.alternatives.map(alternative => <p key={alternative}>{alternative}</p>)}</div>
      <p className="tour-preview-caption">{strings.comparison}</p>
    </div>}
    {preview === 'practice' && <div className="tour-demo-practice">
      <div><ListTodo size={20} aria-hidden="true" /><div><strong>{example.task}</strong><p>{strings.taskDetail}</p></div></div>
      <div><ChartNoAxesCombined size={20} aria-hidden="true" /><div><strong>{example.experiment}</strong><p>{example.measure}</p></div></div>
    </div>}
  </div>;
}

export function JudgeTour({ language, kind = 'demo', cacheReady = false, onLanguageChange, onComplete }: JudgeTourProps) {
  const strings = copy[language];
  const hasWalkthrough = kind !== 'signin';
  const [step, setStep] = useState(0);
  const [choices, setChoices] = useState<TourChoices>(initialChoices);
  const [preview, setPreview] = useState<Preview>('chat');
  const [online, setOnline] = useState(() => navigator.onLine);
  const heading = useRef<HTMLHeadingElement>(null);
  const page = useRef<HTMLElement>(null);
  const finishing = useRef(false);
  const completingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [completing, setCompleting] = useState(false);

  useEffect(() => {
    page.current?.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
      clearTimeout(completingTimer.current);
    };
  }, []);

  const select = <T extends keyof TourChoices>(key: T, value: TourChoices[T]) => {
    setChoices(current => ({ ...current, [key]: value }));
  };

  const start = () => {
    preloadDemoAssets();
    setStep(hasWalkthrough ? 1 : 3);
  };

  const finish = (skipTour = false) => {
    if (finishing.current) return;
    finishing.current = true;
    const selection = { ...choices, starterPrompt: hasWalkthrough && !skipTour ? makeStarterPrompt(language, choices) : '' };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onComplete(selection);
      return;
    }
    setCompleting(true);
    completingTimer.current = setTimeout(() => onComplete(selection), 220);
  };

  return <main className={`judge-tour${completing ? ' is-completing' : ''}`} lang={language} ref={page}>
    <header className="tour-header">
      <div className="tour-brand"><span className="tour-brand-mark"><img alt="" src={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} /></span><span>INTOS</span></div>
      <label className="tour-language"><span className="visually-hidden">{strings.language}</span>
        <select value={language} onChange={event => onLanguageChange(event.target.value as AppLanguage)}>
          <option value="en" lang="en">English</option>
          <option value="id" lang="id">Bahasa Indonesia</option>
        </select>
      </label>
    </header>
    <div className="tour-panel" key={step}>
      {step === 0 && <section className="tour-step tour-intro" aria-labelledby="tour-heading">
        <div className="tour-intro-mark" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} alt="" /></div>
        <h1 id="tour-heading" ref={heading} tabIndex={-1}>{strings.introTitle}</h1>
        <p>{{ demo: strings.introDemo, onboarding: strings.introOnboarding, signin: strings.introSignin }[kind]}</p>
        <div className="tour-intro-actions">
          <button className="tour-button tour-primary" type="button" disabled={completing} onClick={kind === 'demo' ? () => finish(true) : start}>{kind === 'demo' ? strings.demoLogin : strings.localLogin}</button>
          {kind === 'demo' && <button className="tour-button tour-secondary" type="button" disabled={completing} onClick={start}>{strings.tourLink}</button>}
        </div>
        {hasWalkthrough && <small>{kind === 'demo' ? strings.demoNote : strings.onboardingNote}</small>}
      </section>}
      {step === 1 && <section className="tour-step tour-setup" aria-labelledby="tour-heading">
        <div className="tour-heading"><h1 id="tour-heading" ref={heading} tabIndex={-1}>{strings.groupTitle}</h1><p>{strings.groupLead}</p></div>
        <div className="tour-choice-groups">
          <ChoiceRow legend={strings.goal} options={goalOptions} selected={choices.goal} onSelect={value => select('goal', value)} strings={strings} />
          <ChoiceRow legend={strings.opportunity} options={opportunityOptions} selected={choices.opportunity} onSelect={value => select('opportunity', value)} strings={strings} />
          <ChoiceRow legend={strings.outcome} options={outcomeOptions} selected={choices.outcome} onSelect={value => select('outcome', value)} strings={strings} />
        </div>
        <div className="tour-navigation"><button className="tour-button tour-secondary" type="button" onClick={() => setStep(0)}><ChevronLeft size={18} />{strings.back}</button>
          <button className="tour-button tour-primary" type="button" onClick={() => setStep(2)}>{strings.next}<ChevronRight size={18} /></button></div>
      </section>}
      {step === 2 && <section className="tour-step tour-walkthrough" aria-labelledby="tour-heading">
        <div className="tour-heading"><h1 id="tour-heading" ref={heading} tabIndex={-1}>{strings.previewTitle}</h1><p>{strings.previewLead}</p></div>
        <div className="tour-demo-window">
          <div className="tour-preview-bar" role="group" aria-label={strings.previewTitle}>
            {previewOptions.map(({ value, icon: Icon }) => <button key={value} type="button" aria-pressed={preview === value} onClick={() => setPreview(value)}>
              <Icon size={16} aria-hidden="true" /><span>{strings[value]}</span>
            </button>)}
          </div>
          <p className="tour-example-label">{strings.fictional}</p>
          <div aria-live="polite"><TourPreview preview={preview} strings={strings} example={sample[language][choices.opportunity]} /></div>
        </div>
        <div className="tour-connectivity">
          <div><span className="tour-mode-icon"><Wifi size={17} aria-hidden="true" /></span><div><strong>{strings.online}</strong><p>{strings.onlineDetail}</p></div></div>
          <div><span className="tour-mode-icon"><WifiOff size={17} aria-hidden="true" /></span><div><strong>{strings.offline}</strong><p>{strings.offlineDescription}</p></div></div>
        </div>
        <div className="tour-navigation"><button className="tour-button tour-secondary" type="button" onClick={() => setStep(1)}><ChevronLeft size={18} />{strings.back}</button>
          <button className="tour-button tour-primary" type="button" onClick={() => setStep(3)}>{strings.review}<ChevronRight size={18} /></button></div>
      </section>}
      {step === 3 && <section className="tour-step tour-intro tour-ready" aria-labelledby="tour-heading">
        <div className="tour-intro-mark" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}assets/brand/logo-clean.png`} alt="" /></div>
        <h1 id="tour-heading" ref={heading} tabIndex={-1}>{strings.readyTitle}</h1>
        {hasWalkthrough && <><p>{strings.readyLead}</p><ul className="tour-selection" aria-label={strings.groupTitle}>
          <li>{strings[choices.goal]}</li><li>{strings[choices.opportunity]}</li><li>{strings[choices.outcome]}</li>
        </ul></>}
        <p className="tour-cache-note" role="status"><HardDrive size={16} aria-hidden="true" />{cacheReady ? strings.offlineReady : strings.offlinePending}</p>
        <button className="tour-button tour-primary" type="button" onClick={() => finish()} disabled={completing}>{strings.enter}</button>
        <button className="tour-button tour-secondary" type="button" onClick={() => setStep(hasWalkthrough ? 2 : 0)} disabled={completing}>{strings.back}</button>
      </section>}
    </div>
    <footer className="tour-footer"><span>{kind === 'demo' ? strings.demo : strings.signin}</span><span role="status" className="tour-network">
      {online ? <Wifi size={15} aria-hidden="true" /> : <WifiOff size={15} aria-hidden="true" />}{online ? strings.online : strings.offline}
    </span></footer>
  </main>;
}
