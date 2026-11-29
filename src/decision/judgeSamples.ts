import type { AppLanguage, Conversation, IntelligenceMode, MessageAction } from '../types';
import type { DecisionReply } from './chatRuntime';
import { dateKey } from './taskStore';

export const JUDGE_SAMPLE_IDS = ['labs-pricing', 'labs-experiment', 'labs-agenda'] as const;
type SampleId = (typeof JUDGE_SAMPLE_IDS)[number];

interface SampleScript {
  title: string;
  description: string;
  question: string;
  reply: Pick<DecisionReply, 'panel' | 'text' | 'options' | 'evidence'>;
  action?: MessageAction;
}

const pricingNotes = {
  en: 'Of 12 recent prospects, 7 stopped replying after we shared the package price.',
  id: 'Dari 12 calon pelanggan, 7 berhenti membalas setelah kami menyebutkan harga paket.',
};

const scripts: Record<AppLanguage, Record<SampleId, SampleScript>> = {
  en: {
    'labs-pricing': {
      title: 'Compare ad pricing',
      description: 'Turn a sales observation into a decision map.',
      question: `Fictional design studio in Bogor. ${pricingNotes.en} Two asked for a price range before booking a call. Should we show a starting price in the ad?`,
      reply: {
        panel: 'opportunities',
        text: 'Keep the current ad as a control and compare it with the same ad showing a starting price. The seven stalled conversations give you a reason to test. Measure how many visitors become qualified inquiries so you can see whether the change helps.',
        evidence: pricingNotes.en,
        options: [
          { title: 'Show a starting price', detail: 'Prospects can check their budget before making contact. Track whether the price attracts good-fit inquiries.', action: 'Choose a starting price for the test ad' },
          { title: 'Share the price during consultation', detail: 'Keep the existing ad as a baseline and give a quote once the scope is clear.', action: 'Document the current consultation and quote flow' },
        ],
      },
    },
    'labs-experiment': {
      title: 'Plan an A/B test',
      description: 'Prepare an editable draft with a rule for choosing a winner.',
      question: `${pricingNotes.en} This is a fictional campaign for a design studio in Bogor. Should we test showing a starting price on the ad?`,
      reply: {
        panel: 'experiment',
        text: 'Use two otherwise identical ads. A keeps the price off the ad, and B shows a starting price. Define a qualified inquiry as one that matches your service and minimum budget. The sample draft uses at least 200 visits per variant and a two-percentage-point improvement as a decision threshold. Open the experiment and select “Use example draft” to review or change these values.',
        evidence: pricingNotes.en,
      },
    },
    'labs-agenda': {
      title: 'Open the campaign agenda',
      description: 'Review scheduled tasks and mark one complete.',
      question: 'Fictional campaign for a design studio in Bogor. What should the team do today to get the pricing test ready?',
      reply: {
        panel: 'tasks',
        text: 'Prepare both ad variants first, then check whether the inquiry form records the same fields for each one. The sample agenda contains both tasks for today and a follow-up tomorrow to check whether visits and inquiries are being recorded.',
      },
      action: { id: 'open-calendar', label: 'Open calendar', kind: 'primary' },
    },
  },
  id: {
    'labs-pricing': {
      title: 'Bandingkan harga di iklan',
      description: 'Ubah catatan penjualan menjadi peta keputusan.',
      question: `Contoh fiktif studio desain di Bogor. ${pricingNotes.id} Dua orang meminta kisaran harga sebelum konsultasi. Perlukah harga awal ditampilkan di iklan?`,
      reply: {
        panel: 'opportunities',
        text: 'Pakai iklan yang sekarang sebagai pembanding, lalu buat versi yang sama dengan harga awal. Tujuh percakapan yang terhenti memberi alasan untuk menguji. Ukur berapa pengunjung yang menjadi calon pelanggan yang sesuai dengan layanan dan anggaran minimum.',
        evidence: pricingNotes.id,
        options: [
          { title: 'Tampilkan harga awal', detail: 'Calon pelanggan bisa menilai anggaran sebelum menghubungi studio. Ukur apakah harga yang dicantumkan menarik pelanggan yang sesuai.', action: 'Tentukan harga awal untuk iklan uji coba' },
          { title: 'Sampaikan harga saat konsultasi', detail: 'Pertahankan iklan yang sekarang sebagai pembanding dan berikan penawaran setelah cakupan proyek jelas.', action: 'Catat alur konsultasi dan penawaran saat ini' },
        ],
      },
    },
    'labs-experiment': {
      title: 'Rancang uji A/B',
      description: 'Siapkan draf yang bisa diedit dan aturan memilih hasil terbaik.',
      question: `${pricingNotes.id} Ini kampanye fiktif untuk studio desain di Bogor. Perlukah kita menguji penayangan harga awal di iklan?`,
      reply: {
        panel: 'experiment',
        text: 'Gunakan dua iklan yang hanya berbeda di informasi harga. Varian A tanpa harga dan varian B menampilkan harga awal. Hitung prospek yang cocok dengan layanan dan memenuhi anggaran minimum. Draf contoh memakai minimal 200 kunjungan per varian serta selisih dua poin persentase sebagai ambang keputusan. Buka eksperimen dan pilih “Pakai draf contoh” untuk meninjau atau mengubah angkanya.',
        evidence: pricingNotes.id,
      },
    },
    'labs-agenda': {
      title: 'Buka agenda kampanye',
      description: 'Lihat tugas terjadwal dan tandai satu tugas selesai.',
      question: 'Contoh fiktif kampanye studio desain di Bogor. Apa yang harus tim siapkan hari ini untuk uji harga?',
      reply: {
        panel: 'tasks',
        text: 'Siapkan kedua versi iklan dulu, lalu cek apakah formulir mencatat informasi yang sama untuk keduanya. Agenda contoh berisi dua tugas tersebut untuk hari ini dan pemeriksaan besok untuk memastikan kunjungan dan prospek tercatat.',
      },
      action: { id: 'open-calendar', label: 'Buka kalender', kind: 'primary' },
    },
  },
};

export function isJudgeSample(id: string): id is SampleId {
  return JUDGE_SAMPLE_IDS.some(sampleId => sampleId === id);
}

export function judgeSampleDescription(id: string, language: AppLanguage) {
  return isJudgeSample(id) ? scripts[language][id].description : undefined;
}

export function judgeSampleConversations(language: AppLanguage, now = Date.now()): Conversation[] {
  return JUDGE_SAMPLE_IDS.map((id, index) => {
    const { title, question, reply, action } = scripts[language][id];
    const mode: IntelligenceMode = id === 'labs-agenda' ? 'workspace' : 'opportunity';
    const updatedAt = new Date(now - index * 60_000).toISOString();
    const userId = `${id}-question`;

    return {
      id, title, mode, updatedAt,
      activeTool: mode === 'workspace' ? 'projects' : 'opportunity-board',
      unreadCount: 0, pinned: false,
      messages: [
        { id: userId, role: 'user', content: question, createdAt: updatedAt, sample: true },
        {
          id: `${id}-reply`, role: 'assistant', content: reply.text, createdAt: updatedAt, sample: true,
          replyTo: userId, decision: { source: 'local', suggestions: [], ...reply },
          actions: action ? [action] : undefined,
        },
      ],
    };
  });
}

export function translateJudgeSamples(conversations: Conversation[], language: AppLanguage): Conversation[] {
  const translated = new Map(judgeSampleConversations(language).map(sample => [sample.id, sample]));
  return conversations.map(conversation => {
    const example = translated.get(conversation.id);
    if (!example || !isJudgeSample(conversation.id)) return conversation;

    const id = conversation.id;
    const canTranslateTitle = conversation.title === scripts.en[id].title || conversation.title === scripts.id[id].title;
    const messages = conversation.messages.map(message => {
      const translatedMessage = example.messages.find(candidate => candidate.id === message.id);
      return translatedMessage ? { ...translatedMessage, createdAt: message.createdAt } : message;
    });
    return { ...conversation, title: canTranslateTitle ? example.title : conversation.title, messages };
  });
}

export function judgeSampleTasks(language: AppLanguage, now = new Date()) {
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const titles = language === 'id'
    ? ['Siapkan dua versi iklan', 'Periksa pencatatan di formulir prospek', 'Cek data awal kunjungan dan prospek']
    : ['Prepare both ad variants', 'Check tracking on the inquiry form', 'Check the first visit and inquiry records'];

  return [
    { title: titles[0], date: dateKey(now), time: '09:00' },
    { title: titles[1], date: dateKey(now), time: '13:30' },
    { title: titles[2], date: dateKey(tomorrow), time: '10:00' },
  ];
}
