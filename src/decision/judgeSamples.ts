import { bogorReply } from './bogorOpportunities';
import type { AppLanguage, Conversation, MessageAction } from '../types';
import type { DecisionReply } from './chatRuntime';
import { dateKey } from './taskStore';

export const JUDGE_SAMPLE_IDS = ['labs-bogor', 'labs-pricing', 'labs-experiment', 'labs-agenda', 'labs-sales', 'labs-results'] as const;
type SampleId = (typeof JUDGE_SAMPLE_IDS)[number];

interface SampleScript {
  title: string;
  description: string;
  question: string;
  reply: Pick<DecisionReply, 'panel' | 'text' | 'options' | 'evidence' | 'recommendation'>;
  action?: MessageAction;
}

const pricingNotes = {
  en: 'Of 12 recent prospects, 7 stopped replying after we shared the package price.',
  id: 'Dari 12 calon pelanggan, 7 berhenti membalas setelah kami menyebutkan harga paket.',
};

const scripts: Record<AppLanguage, Record<SampleId, SampleScript>> = {
  en: {
    'labs-bogor': {
      title: 'Find a business opportunity in Bogor',
      description: 'Compare four ideas, pick one, and see how to test it.',
      question: 'Fictional example: What business opportunities could I explore around Bogor with a small budget? Give me a recommendation and a way to test it.',
      reply: bogorReply('en'),
    },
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
    'labs-sales': {
      title: 'Chart weekly inquiries',
      description: 'Turn a few numbers into a chart in chat.',
      question: 'Chart fictional inquiries: Monday 12, Tuesday 18, Wednesday 15, Thursday 24, Friday 20.',
      reply: {
        panel: 'none',
        text: 'Thursday has the most inquiries at 24. Compare the daily counts in the chart.',
      },
    },
    'labs-results': {
      title: 'Review the A/B results',
      description: 'Explain whether the example meets the preset rule.',
      question: 'Fictional outcome: A received 12 qualified inquiries from 200 visits. B received 18 from 200. Is that enough to meet our threshold of 2 percentage points and 200 visits per variant?',
      reply: {
        panel: 'none',
        text: 'A reached 6% and B reached 9%, a lift of 3 percentage points. Both variants reached 200 visits. That meets the preset rule for adopting B in this example. Record the reasoning and monitor inquiry quality after rollout.',
      },
    },
  },
  id: {
    'labs-bogor': {
      title: 'Cari peluang usaha di Bogor',
      description: 'Bandingkan empat ide, pilih satu, lalu lihat cara mengujinya.',
      question: 'Contoh fiktif: Peluang usaha apa yang bisa aku coba di Bogor dengan modal kecil? Beri rekomendasi dan cara mengujinya.',
      reply: bogorReply('id'),
    },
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
    'labs-sales': {
      title: 'Buat grafik prospek mingguan',
      description: 'Ubah beberapa angka menjadi grafik di chat.',
      question: 'Buat grafik jumlah prospek fiktif: Senin 12, Selasa 18, Rabu 15, Kamis 24, Jumat 20.',
      reply: {
        panel: 'none',
        text: 'Kamis punya jumlah prospek terbanyak, yaitu 24. Bandingkan angkanya per hari di grafik.',
      },
    },
    'labs-results': {
      title: 'Tinjau hasil uji A/B',
      description: 'Cek hasil contoh terhadap aturan yang sudah ditetapkan.',
      question: 'Hasil fiktif: A mendapat 12 prospek yang memenuhi syarat dari 200 kunjungan. B mendapat 18 dari 200. Apakah hasil ini melampaui ambang 2 poin persentase dengan minimal 200 kunjungan tiap varian?',
      reply: {
        panel: 'none',
        text: 'A mencapai 6% dan B 9%, selisih 3 poin persentase. Kedua varian mencapai 200 kunjungan. Dalam contoh ini, hasilnya memenuhi aturan untuk memilih B. Simpan alasannya dan pantau kualitas prospek setelah perubahan diterapkan.',
      },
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
    const updatedAt = new Date(now - index * 60_000).toISOString();
    const userId = `${id}-question`;

    return {
      id, title, mode: 'general', updatedAt,
      activeTool: 'ask-anything',
      unreadCount: 0, pinned: true,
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
  const reviewDay = new Date(now);
  reviewDay.setDate(reviewDay.getDate() + 4);
  const titles = language === 'id'
    ? ['Siapkan dua versi iklan', 'Periksa pencatatan di formulir prospek', 'Tetapkan ambang kelulusan uji A/B', 'Cek data awal kunjungan dan prospek', 'Tinjau hasil dan catat keputusan']
    : ['Prepare both ad variants', 'Check tracking on the inquiry form', 'Set the A/B test pass threshold', 'Check the first visit and inquiry records', 'Review the results and record a decision'];

  return [
    { title: titles[0], date: dateKey(now), time: '09:00' },
    { title: titles[1], date: dateKey(now), time: '13:30' },
    { title: titles[2], date: dateKey(now), time: '15:00' },
    { title: titles[3], date: dateKey(tomorrow), time: '10:00' },
    { title: titles[4], date: dateKey(reviewDay), time: '14:00' },
  ];
}
