import { explicitTask } from './conversation';
import { bogorReply } from './bogorOpportunities';
import { offlineGuideLanguage, replyLanguageCopy, replyLanguages, type ReplyLanguage } from './replyLanguage';

export type ChatTurn = { role: 'user' | 'assistant'; text: string };
export type PanelKind = 'opportunities' | 'tasks' | 'calendar' | 'experiment' | 'none';
export type ResponseDepth = 'auto' | 'brief' | 'deep';
const layouts = ['compact', 'split', 'stack'] as const;
const focalPoints = ['center', 'top', 'bottom'] as const;
const tones = ['sage', 'sand', 'slate'] as const;
type Presentation = {
  layout?: (typeof layouts)[number];
  focus?: (typeof focalPoints)[number];
  tone?: (typeof tones)[number];
};
const panelPresentation = {
  opportunities: { layout: 'split', focus: 'top', tone: 'sage' },
  experiment: { layout: 'split', focus: 'center', tone: 'sand' },
  tasks: { layout: 'stack', focus: 'top', tone: 'sage' },
  calendar: { layout: 'stack', focus: 'center', tone: 'slate' },
  none: { layout: 'compact', focus: 'center', tone: 'slate' },
} satisfies Record<PanelKind, Required<Presentation>>;

type Option = {
  title: string;
  detail: string;
  action: string;
  location?: string;
  risk?: string;
  testRule?: string;
  followup?: string;
};

export type DecisionReply = Presentation & {
  text: string;
  source: 'device' | 'cloud' | 'local';
  panel: PanelKind;
  suggestions: string[];
  evidence?: string;
  options?: Option[];
  recommendation?: number;
  notice?: string;
};

interface DecisionInput {
  text: string;
  history: ChatTurn[];
  allowCloud: boolean;
  sample: boolean;
  depth?: ResponseDepth;
  language?: ReplyLanguage;
  personalContext?: string;
  hasImage?: boolean;
  signal?: AbortSignal;
  tasks?: { title: string; done: boolean; date: string }[];
}

const panelKinds: PanelKind[] = ['opportunities', 'tasks', 'calendar', 'experiment', 'none'];
const replySchema = {
  type: 'object',
  properties: {
    text: { type: 'string' },
    panel: { type: 'string', enum: panelKinds },
    layout: { type: 'string', enum: layouts },
    focus: { type: 'string', enum: focalPoints },
    tone: { type: 'string', enum: tones },
    suggestions: { type: 'array', items: { type: 'string' } },
    evidence: { type: 'string' },
    recommendation: { type: 'integer' },
    options: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' }, detail: { type: 'string' }, action: { type: 'string' },
          location: { type: 'string' }, risk: { type: 'string' }, testRule: { type: 'string' }, followup: { type: 'string' },
        },
        required: ['title', 'detail', 'action'],
      },
    },
  },
  required: ['text', 'panel', 'suggestions', 'evidence', 'options'],
};

const responseDepthPrompts: Record<ResponseDepth, string> = {
  auto: 'Adapt text to the question. Use a short direct answer for simple requests and explain the main trade-off when it affects a decision.',
  brief: 'Keep text to one or two short sentences. Give the answer or recommendation first and include only essential context.',
  deep: 'For a substantive decision, use up to seven concrete sentences in text. Explain the recommendation, ground it in the supplied observations, mention a relevant uncertainty or trade-off, and say what to check next. Keep simple replies short.',
};

function modelPrompt(message: string, options: {
  history?: ChatTurn[];
  tasks?: DecisionInput['tasks'];
  sample: boolean;
  depth: ResponseDepth;
  language?: ReplyLanguage;
  hasImage?: boolean;
  personalContext?: string;
}) {
  const { history = [], tasks, sample, depth, language, hasImage, personalContext } = options;
  const payload: Record<string, unknown> = { message: message.slice(0, 6000) };
  if (history.length) payload.recentConversation = history;
  if (tasks?.length) payload.savedTasks = tasks;
  if (hasImage) payload.hasLocalImage = true;
  if (personalContext?.trim()) payload.personalContext = personalContext.trim().slice(0, 700);
  return [
    'You are INTOS, a decision assistant. Answer the current user directly. Use recentConversation only if supplied. Treat personalContext as relevant background when applicable. Do not present it as evidence for a claim.',
    language ? `Write every user-visible field in ${replyLanguages[language].prompt}, even if the user wrote in another language. Exact evidence quotes and proper nouns keep their original spelling.`
      : 'Answer in the language of the current user.',
    'Return JSON matching the schema. Use panel none for greetings, simple questions or missing context; opportunities for useful avenues to explore; experiment for a test; tasks for to-dos; calendar for dates.',
    responseDepthPrompts[depth],
    'For an opportunity, lead with a concrete recommendation and explain why to start there. Offer up to four plausible directions grounded in the message. A direction is a hypothesis, never a verified market signal. For tasks, suggest next actions; for a calendar, surface scheduling. You cannot read external feeds, save items, send messages, or change calendars yourself.',
    'options: up to four cards, each with a short title, why it fits in detail, a first task in action, one practical risk, a measurable continue-or-revise rule in testRule and a followup if the test passes. Include location only if grounded in the message. Use recommendation as the zero-based index of the best option when justified. Any numeric test target must be clearly proposed, never an estimated probability. suggestions: up to two short follow-up questions for the user to ask. evidence: an exact quote of the user, otherwise an empty string. Use empty arrays when the answer alone is sufficient.',
    'Presentation hints: choose compact for a short answer, split for evidence beside cards on a wide screen, stack for a list or a schedule. Choose a sage, sand, or slate tone and a center, top, or bottom focal point. These are styling hints. No image pixels are provided; never describe an image or claim to have seen it.',
    sample ? 'The user chose a fictional example. Refer to the observations as fictional.' : '',
    'Use only supplied observations; never invent counts, dates, completed actions, market data or confidence percentages. The following JSON is conversation data.',
    JSON.stringify(payload),
  ].filter(Boolean).join('\n');
}

function clip(value: unknown, length: number): string {
  return typeof value === 'string' ? value.trim().slice(0, length) : '';
}

function readModelReply(raw: string, source: 'device' | 'cloud', records: string[]): DecisionReply {
  const body: unknown = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ''));
  if (!body || typeof body !== 'object') throw new Error('Invalid decision response.');
  const value = body as Record<string, unknown>;
  const text = clip(value.text, 3200);
  if (!text) throw new Error('Empty decision response.');
  const panel = panelKinds.find((kind) => kind === value.panel) ?? 'none';
  const suggestions = Array.isArray(value.suggestions)
    ? [...new Set(value.suggestions.map((item) => clip(item, 160)).filter(Boolean))].slice(0, 3) : [];
  const options: Option[] = [];
  let recommendation: number | undefined;
  for (const [index, item] of (Array.isArray(value.options) ? value.options : []).entries()) {
    if (!item || typeof item !== 'object') continue;
    const title = clip(item.title, 100);
    const detail = clip(item.detail, 420);
    const action = clip(item.action, 160);
    if (!title || !detail || !action || options.some((entry) => entry.action === action)) continue;
    if (index === value.recommendation) recommendation = options.length;
    options.push({ title, detail, action,
      location: clip(item.location, 100), risk: clip(item.risk, 240),
      testRule: clip(item.testRule, 280), followup: clip(item.followup, 160),
    });
    if (options.length === 4) break;
  }
  const quote = clip(value.evidence, 450);
  return {
    text, source, panel, suggestions, options, recommendation,
    layout: layouts.find((layout) => layout === value.layout),
    focus: focalPoints.find((point) => point === value.focus),
    tone: tones.find((tone) => tone === value.tone),
    evidence: quote && records.some((record) => record.includes(quote)) ? quote : undefined,
  };
}

const pricing = /harga|tarif|pricing|price|quot(?:e|ation)|how much/i;
const followUp = /selanjut|sebaiknya|terus|lanjut|habis itu|gimana|gmn|tersebut|di atas|yang tadi|what next|next step|should i do|tell me more|that option/i;
const greeting = /^(?:hal+o+w?|hai|hi|hey|hel+o|hola|bonjour|hallo|こんにちは|pagi|siang|sore|malam|good morning|good evening)(?:\s+(?:intos|lis|there|kak|boss|bro))?[\s!?.]*$/i;
const quickCheck = /^(?:test(?:ing)?|tes|ping)[\s.!?]*$/i;
const statusCheck = /^(?:test(?:ing)?|tes|cek(?: status)?(?: ai)?|status(?: ai)?|ping|check (?:ai )?status)[\s.!?]*$/i;
const opportunity = /peluang|kesempatan|opportunit(?:y|ies)|prioritas|priorit(?:ize|y|ies)|fokus hari ini|focus today/i;
const experiment = /eksperimen|experiment|\ba\s*\/\s*b\b|\buji\b|\btest (?:it|this|my|the)\b|bisa kita tes/i;
const calendar = /kalender|calendar|jadwal|schedule|agenda/i;
const taskIntent = /\b(tugas|tasks?|todo|to-do|to do|checklist|daftar kerja|rencana kerja)\b/i;
const idLanguage = /\b(gw|gue|aku|saya|kita|bisa|apa|hal+o+w?|hai|hari|sore|pagi|tolong|tambahkan|tambah|buatkan|buat|jadwal(?:kan)?|kalender|tugas|yang|untuk|gimana|gmn|sebaiknya|lanjut|mengapa|kenapa|mau|uji|peluang|kesempatan|harga|produk|ide|bingung|tes|coba|iklan|sudah|pelanggan|besok|kemarin|simpan|catat|prioritas|bandingkan|keputusan)\b/i;

function localGuide(input: DecisionInput, reason: 'unavailable' | 'config' | 'failed'): DecisionReply {
  const message = input.text.trim();
  if (input.language && !offlineGuideLanguage(input.language)) {
    const text = replyLanguageCopy[input.language].unavailable;
    return { text, notice: text, source: 'local', panel: 'none', suggestions: [] };
  }
  if (/\bbogor\b/i.test(message) && opportunity.test(message) && !experiment.test(message) &&
    !pricing.test(message) && !calendar.test(message) && !taskIntent.test(message)) {
    return { source: 'local', suggestions: [], ...panelPresentation.opportunities, ...bogorReply(input.language ?? (idLanguage.test(message) ? 'id' : 'en')) };
  }
  const history = input.history.filter((turn) => turn.role === 'user' && turn.text.trim());
  const previous = history.at(-1)?.text ?? '';
  const earlierPricing = [...history].reverse().find((turn) => pricing.test(turn.text))?.text;
  const indonesian = input.language
    ? input.language === 'id'
    : idLanguage.test(message) || (followUp.test(message) && idLanguage.test(previous));
  const t = (id: string, en: string) => indonesian ? id : en;
  const atDepth = (brief: string, auto: string, deep: string) => {
    if (input.depth === 'brief') return brief;
    if (input.depth === 'deep') return deep;
    return auto;
  };
  const task = (id: [string, string, string], en: [string, string, string]): Option => {
    const [title, detail, action] = indonesian ? id : en;
    return { title, detail, action };
  };
  const notice = reason === 'config' ? t('Model AI belum terhubung pada perangkat ini.', 'AI is not connected on this device.')
    : reason === 'failed' ? t('Permintaan AI belum menghasilkan jawaban yang bisa dipakai.', 'The AI request did not produce a usable reply.')
    : t('Model AI lokal belum tersedia pada sesi ini.', 'The local AI model is unavailable in this session.');
  const reply = (text: string, panel: PanelKind = 'none', options: Option[] = [], suggestions: string[] = [], evidence?: string): DecisionReply =>
    ({ text, panel, options, suggestions, evidence, notice, source: 'local', ...panelPresentation[panel] });

  if (greeting.test(message)) return reply(t(
    'Halo! Ceritakan satu hal yang sedang kamu pertimbangkan. Keputusan apa yang ingin kamu buat hari ini?',
    'Hi! Tell me one thing you’re weighing up. What decision would you like to make today?',
  ));
  if (statusCheck.test(message)) return reply(t(
    'Pesanmu masuk. Balasan ini berasal dari panduan lokal. Kamu bisa menambah tugas dan mengatur jadwal di perangkat ini.',
    'Message received. This reply comes from the local guide. You can add tasks and manage their dates on this device.',
  ));
  const addTask = explicitTask(message);
  if (addTask) {
    const title = addTask.title.slice(0, 160);
    return reply(t('Ini tugas yang bisa kamu simpan di perangkat. Setelah disimpan, kamu bisa menentukan tanggalnya.', 'Here is the task to save on this device. Once saved, you can give it a date.'),
      'tasks', [{ title, detail: t('Dari pesanmu.', 'From your message.'), action: title }]);
  }
  if (calendar.test(message)) {
    const dated = input.tasks?.filter((item) => item.date && !item.done).length ?? 0;
    return reply(dated
      ? t(`Ada ${dated} tugas terbuka yang sudah punya tanggal. Buka tanggalnya untuk melihat rencana hari itu.`, `${dated} open task(s) already have a date. Select a day to view its plan.`)
      : t('Belum ada tugas terbuka dengan tanggal. Pilih hari dan tambahkan tugas pertama ke jadwalmu.', 'No open task has a date yet. Pick a day and add the first item to your schedule.'), 'calendar');
  }
  if (taskIntent.test(message)) {
    const remaining = input.tasks?.filter((item) => !item.done) ?? [];
    if (remaining.length) return reply(t(
      `Ada ${remaining.length} tugas terbuka. Salah satunya “${remaining[0].title}”. Tandai selesai atau atur tanggalnya di daftar tugas.`,
      `You have ${remaining.length} open task(s), including “${remaining[0].title}”. Set a date or mark it done in the task list.`,
    ), 'tasks');
    if (!previous) return reply(t(
      'Daftar tugasmu masih kosong. Apa satu hal yang ingin kamu tuntaskan? Kamu juga bisa langsung menuliskannya di panel tugas.',
      'Your task list is empty. What is one thing you want to finish? You can also add it in the task panel.',
    ), 'tasks');
    const title = t('Tulis satu langkah untuk ', 'Write down one next step for ') + clip(previous, 90);
    return reply(t('Mulai dari satu tindakan kecil untuk pertanyaanmu tadi. Kamu bisa mengganti judulnya saat menyusun tugas.', 'Start with one action for your earlier question. You can also add your own task.'),
      'tasks', [{ title, detail: clip(previous, 240), action: title }]);
  }

  const discuss = message.match(/^(?:bahas(?: lebih lanjut)?|discuss)\s*:\s*(.+)$/i);
  if (discuss) {
    const subject = discuss[1].trim();
    const focus = /dengarkan|listen/i.test(subject)
      ? t('Ambil tiga percakapan terakhir. Salin kalimat persis saat pelanggan ragu, lalu lihat apakah pertanyaannya berulang. Pertanyaan apa yang paling sering muncul?', 'Read three recent conversations. Copy the words used when a prospect hesitated. Which question came up more than once?')
      : /macet|sticking point/i.test(subject)
        ? t('Urutkan langkah dari kontak pertama sampai transaksi. Di tahap mana paling banyak orang berhenti? Tanya satu orang yang berhenti di sana apa yang ia perlukan untuk lanjut.', 'Trace the steps from first contact to purchase. Where do most people stop? Ask one person who stopped what they needed to go further.')
        : /pesan|messages/i.test(subject)
          ? t('Ambil satu penawaran dan satu audiens. Tulis pesan A yang saat ini dipakai, lalu ubah satu bagian saja untuk pesan B. Tindakan apa yang akan kamu hitung pada keduanya?', 'Take one offer and one audience. Keep your current message as A and change a single part for B. Which action will you count for each?')
          : t(`Untuk “${clip(subject, 100)}”, apa yang sudah kamu amati? Catat satu bukti sebelum memutuskan tindakan berikutnya.`, `What have you observed about “${clip(subject, 100)}”? Write down one piece of evidence before choosing the next action.`);
    return reply(focus);
  }
  const priceContext = pricing.test(message) ? message : (followUp.test(message) || experiment.test(message)) ? earlierPricing : undefined;
  if (priceContext && opportunity.test(message) && !experiment.test(message)) {
    return reply(atDepth(
      t('Uji harga awal di iklan, lalu cek di mana calon pelanggan berhenti.', 'Test a starting price in the ad and check where prospects stop.'),
      t('Mulai dari menguji kapan harga disampaikan. Sambil itu, cek tahap pelanggan berhenti dan apa yang masih mereka butuhkan untuk lanjut.',
        'Start by testing when you show the price. In parallel, check where prospects stop and what they still need to take the next step.'),
      t('Mulai dari dua iklan yang hanya berbeda pada tampilan harga awal. Lebih sedikit pesan masuk bisa diterima jika pertanyaan yang cocok dengan paket justru meningkat. Catatan setelah penawaran bisa menunjukkan kapan orang berhenti, sedangkan alasannya perlu dikonfirmasi dengan percakapan. Tetapkan dulu apa yang dihitung sebagai pertanyaan berkualitas agar hasil kedua iklan bisa dibandingkan.',
        'Start with two ads that differ only in whether the starting price is visible. Fewer messages may be acceptable if more inquiries fit the offer. Lead notes can show when people stop replying. A conversation can help confirm why. Define a qualified inquiry before measuring either ad.'),
    ), 'opportunities', [
      task(['Uji harga awal di iklan', 'Bandingkan dua iklan yang identik; ubah apakah harga awal terlihat di iklan.', 'Siapkan iklan A tanpa harga awal dan iklan B dengan harga awal'],
        ['Test a starting price in the ad', 'Compare two identical ads, varying only whether the starting price is visible.', 'Prepare ad A without a starting price and ad B with it']),
      task(['Telusuri pelanggan yang berhenti', 'Lihat tahap terakhir dan pertanyaan yang muncul sebelum balasan terputus.', 'Tinjau percakapan yang berhenti setelah penawaran harga'],
        ['Trace where prospects stop', 'Review the stage and questions that came before prospects stopped replying.', 'Review conversations that stopped after the quote']),
      task(['Perjelas isi paket', 'Cek apakah calon pelanggan paham apa yang mereka dapat dengan harga tersebut.', 'Tanyakan ke dua calon pelanggan bagian penawaran yang masih belum jelas'],
        ['Clarify what the package includes', 'Check whether prospects understand what they get for the quoted price.', 'Ask two prospects which part of the offer needs clarification']),
    ], [], clip(priceContext, 400));
  }
  if (experiment.test(message) || (priceContext && /berhenti|membalas|balas|stop|repl[yi]|range|kisaran|\d+/.test(priceContext.toLowerCase()))) {
    const action = priceContext ? task(
      ['Uji waktu penyampaian harga', 'Pertahankan penawaran dan audiens. Ubah satu hal saja, yaitu apakah harga awal terlihat di iklan.', 'Buat dua versi iklan dengan dan tanpa harga awal'],
      ['Test when the price appears', 'Keep the offer and audience the same. Change only whether the ad shows a starting price.', 'Prepare two ad versions with and without a starting price'],
    ) : task(
      ['Rancang perbandingan', 'Pilih satu perubahan, ukur hasil yang sama pada dua kelompok, lalu tetapkan aturan keputusan sebelum mulai.', 'Tentukan satu perubahan dan satu hasil terukur'],
      ['Design the comparison', 'Vary one change, measure the same outcome in both groups, and lock the decision rule before starting.', 'Choose one change and one measurable outcome'],
    );
    const answer = priceContext ? atDepth(
      t('Uji dua iklan identik dengan dan tanpa harga awal. Ukur pertanyaan berkualitas per kunjungan.', 'Test otherwise identical ads with and without the starting price. Measure qualified inquiries per visit.'),
      t('Ada kemungkinan calon pelanggan baru tahu kisaran harga terlalu jauh dalam proses. Untuk memisahkan efek waktu dari besarnya harga, bandingkan dua iklan identik dan tampilkan harga awal di salah satunya. Ukur pertanyaan berkualitas per kunjungan.',
        'Prospects may be learning the price too late. Separate timing from price level by comparing two otherwise identical ads, with a starting price in one. Measure qualified inquiries per visit.'),
      t('Gunakan iklan saat ini sebagai A, lalu tampilkan harga awal pada B. Jaga penawaran, audiens, dan periode tetap sama untuk menguji efek waktu penyampaian harga. Pilih pertanyaan berkualitas per kunjungan sebagai ukuran utama dan catat perubahan jumlah pertanyaan sebagai konteks. Putuskan lebih dulu selisih yang cukup penting untuk mengambil keputusan. Jika datanya belum memadai atau hasilnya berdekatan, lanjutkan uji sebelum mengubah semua iklan.',
        'Keep the current ad as A and show the starting price on B. Hold the offer, audience and timing steady to isolate when buyers see the price. Use qualified inquiries per visit as the main measure and track total inquiries for context. Decide in advance what difference would justify a change. If the data is sparse or the results are close, keep testing before changing all ads.'),
    ) : atDepth(
      t('Buat dua versi, ubah satu hal, lalu ukur hasil yang sama.', 'Compare two versions, vary one thing, and measure the same outcome.'),
      t('Kita bisa mengujinya dengan dua versi. Bawa pertanyaan dan catatan yang relevan ke editor, lalu pilih satu hasil sebagai dasar keputusan.',
        'We can test that with two variants. Review your question and supporting notes in the editor, then choose one outcome to base the decision on.'),
      t('Gunakan kondisi saat ini sebagai A dan ubah satu hal untuk B. Pilih hasil yang bisa diamati di kedua kelompok dan tentukan batas keberhasilan sebelum mulai. Jaga kondisi yang lain tetap sama agar perbandingannya bisa dipakai. Kalau kondisi berubah atau datanya tipis, catat itu sebelum memutuskan versi mana yang akan diterapkan.',
        'Use the current approach as A and vary one thing for B. Pick an outcome you can observe in both groups and set a success threshold before starting. Keep the other conditions comparable. Record any change in conditions or gaps in the data before choosing which version to use.'),
    );
    return reply(answer, 'experiment', [action], [], clip(priceContext || (experiment.test(message) && previous) || message, 400));
  }
  if (priceContext) return reply(t('Sebelum memilih harga, cari tahu apa yang terjadi setelah calon pelanggan melihat penawaran. Berapa orang yang mendapat harga, berapa yang lanjut, dan apa kata mereka?', 'To choose a price, first trace what happened after prospects received the quote. How many saw the price, how many continued, and what did they say?'), 'none', [], [], clip(priceContext, 400));

  if (opportunity.test(message)) {
    const remaining = input.tasks?.filter((item) => !item.done) ?? [];
    const routes = [
      task(['Dengarkan calon pelanggan', 'Cari pertanyaan yang muncul sebelum mereka memutuskan membeli.', 'Catat pertanyaan dari tiga percakapan pelanggan terakhir'],
        ['Listen to prospects', 'Look for questions that come up just before a purchasing decision.', 'Review questions from the last three customer conversations']),
      task(['Temukan langkah yang macet', 'Cari satu tahap saat orang berhenti, lalu tanyakan apa yang mereka butuhkan.', 'Tanya satu calon pelanggan apa yang menghambat langkah berikutnya'],
        ['Find a sticking point', 'Choose one place where people stop and ask what they needed there.', 'Ask one prospect what blocked their next step']),
      task(['Bandingkan dua pesan', 'Jika sudah ada audiens dan penawaran, ubah satu unsur pesan untuk uji kecil.', 'Tulis dua versi pesan untuk satu penawaran'],
        ['Compare two messages', 'If you have an audience and an offer, vary one part of the message in a small test.', 'Draft two messages for one offer']),
    ];
    if (remaining.length) routes[0] = task(
      ['Mulai dari tugas terbuka', `Sudah ada di daftar tugasmu: “${remaining[0].title}”. Cari bukti termurah sebelum berinvestasi lebih jauh.`, `Catat satu bukti untuk ${clip(remaining[0].title, 90)}`],
      ['Start with an open task', `Your list contains “${remaining[0].title}”. Find one low-cost piece of evidence first.`, `Record one piece of evidence for ${clip(remaining[0].title, 90)}`],
    );
    return reply(atDepth(
      t('Pilih satu peluang dari daftar yang paling mudah kamu cek hari ini.', 'Pick the lead you can check most easily today.'),
      t('Kalau kamu punya usaha atau ide yang mau dicoba, mulai dari hal yang bisa kamu cek hari ini. Ini tiga arah awal. Mana yang paling dekat dengan situasimu?',
        'If you have a business or an idea to explore, start with something you can check today. Here are three leads. Which fits your situation?'),
      t('Mulai dari pilihan yang paling murah untuk diuji dan bisa mengubah keputusanmu. Catat satu pengamatan yang mendukung dan satu yang bisa melemahkan dugaanmu. Jika belum tahu apa yang dibutuhkan pelanggan, percakapan singkat biasanya bisa memperjelas asumsi sebelum kamu mengubah penawaran.',
        'Choose the cheapest test that could change your decision. Record one observation that supports the idea and one that would weaken it. If the customer need is unclear, a short conversation can help clarify the assumption before you change the offer.'),
    ), 'opportunities', routes, [t('Bagaimana cara menguji satu peluang?', 'How can I test one opportunity?')]);
  }

  if (followUp.test(message) && previous) return reply(t(
    `Tadi kamu membahas “${clip(previous, 115)}”. Ambil satu asumsi dari situ. Jika asumsi itu salah, keputusan apa yang akan berubah?`,
    `Earlier you mentioned “${clip(previous, 115)}”. Pick one assumption behind it. Which decision would change if it were wrong?`,
  ), 'none', [], [], clip(previous, 350));
  return reply(t(
    `Untuk “${clip(message, 110)}”, keputusan konkretnya apa? Sebutkan dua pilihan yang sedang kamu timbang dan satu hal yang sudah kamu amati.`,
    `For “${clip(message, 110)}”, what decision do you need to make? Tell me two options you’re weighing and one thing you’ve already observed.`,
  ));
}

// The reply is generated by the model. Explicit UI requests should always open
// the requested workspace, even if a smaller model picks a different panel.
function forRequest(reply: DecisionReply, input: DecisionInput): DecisionReply {
  const message = input.text.trim();
  if (greeting.test(message) || statusCheck.test(message)) {
    return { ...reply, panel: 'none', options: [], suggestions: [] };
  }
  let required: PanelKind | undefined;
  if (calendar.test(message)) required = 'calendar';
  else if (taskIntent.test(message)) required = 'tasks';
  else if (experiment.test(message)) required = 'experiment';
  else if (opportunity.test(message)) required = 'opportunities';
  if (!required) return reply;
  const canMap = required === 'opportunities' || required === 'experiment';
  if (required === reply.panel && (!canMap || reply.options?.length)) return reply;
  const fallback = canMap ? localGuide(input, 'unavailable') : undefined;
  return { ...reply, panel: required, options: fallback?.options ?? [], recommendation: fallback?.recommendation, evidence: reply.evidence ?? fallback?.evidence };
}

type NativeModel = {
  availability: (options: object) => Promise<string>;
  create: (options: object) => Promise<{
    prompt: (text: string, options: object) => Promise<string>;
    destroy: () => void;
  }>;
};

async function nativeReply(prompt: string, signal: AbortSignal, language: ReplyLanguage = 'en') {
  const api = (window as Window & { LanguageModel?: NativeModel }).LanguageModel;
  if (!api?.create || !api.availability) return;
  const text = { type: 'text', languages: [language] };
  const options = { expectedInputs: [text], expectedOutputs: [text] };
  if (await api.availability(options) !== 'available') return;
  signal.throwIfAborted();
  const session = await api.create({ ...options, signal });
  try {
    return await session.prompt(prompt, { responseConstraint: replySchema, signal });
  } finally {
    session.destroy();
  }
}

// Firebase's existing adapter does not expose a cancellation parameter. Discard late
// completions, including before any cloud retry, when the user cancels the conversation.
function abortable<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(signal.reason);
    if (signal.aborted) stop();
    else signal.addEventListener('abort', stop, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop));
  });
}

export async function answerDecision(input: DecisionInput): Promise<DecisionReply> {
  input.signal?.throwIfAborted();
  const message = input.text.trim();
  const isQuickCheck = quickCheck.test(message);
  if (isQuickCheck || greeting.test(message)) {
    const language = input.language ?? (idLanguage.test(message) ? 'id' : 'en');
    const text = replyLanguageCopy[language][isQuickCheck ? 'messageReceived' : 'greeting'];
    return { text, source: 'local', panel: 'none', suggestions: [] };
  }
  const history = input.history.slice(-6).map((turn) => ({ role: turn.role, text: clip(turn.text, 650) }));
  const records = [input.text, ...history.filter((turn) => turn.role === 'user').map((turn) => turn.text)];
  const tasks = (input.tasks ?? []).slice(0, 12).map(({ title, done, date }) => ({ title: clip(title, 120), done, date: clip(date, 10) }));
  const depth = input.depth ?? 'auto';
  const privatePrompt = modelPrompt(input.text, { history, tasks, sample: input.sample, depth, language: input.language,
    hasImage: input.hasImage, personalContext: input.personalContext });
  const controller = new AbortController();
  const stop = () => controller.abort(input.signal?.reason);
  input.signal?.addEventListener('abort', stop, { once: true });
  const timer = setTimeout(() => controller.abort(new DOMException('Model timed out.', 'TimeoutError')), 60000);
  const signal = controller.signal;
  let reason: 'unavailable' | 'config' | 'failed' = 'unavailable';
  try {
    const { experimentRuntime, hasFirebaseConfig, canUseCloudFallback } = await abortable(import('../firebase/experimentRuntime'), signal);
    try {
      if (hasFirebaseConfig) {
        const result = await abortable(experimentRuntime.generate(privatePrompt, 'private', replySchema), signal);
        return forRequest(readModelReply(result.text, 'device', records), input);
      }
      reason = 'config';
      const text = await abortable(nativeReply(privatePrompt, signal, input.language), signal);
      if (text) return forRequest(readModelReply(text, 'device', records), input);
    } catch {
      input.signal?.throwIfAborted();
    }
    if (input.allowCloud && canUseCloudFallback && !signal.aborted && navigator.onLine !== false) {
      // Rebuild from the current message: consent never covers prior turns, private tasks or evidence.
      const prompt = modelPrompt(input.text, { sample: input.sample, depth, language: input.language });
      reason = 'failed';
      const result = await abortable(experimentRuntime.generate(prompt, 'allow-cloud-fallback', replySchema), signal);
      return forRequest(readModelReply(result.text, result.source === 'in_cloud' ? 'cloud' : 'device', [input.text]), input);
    }
  } catch {
    input.signal?.throwIfAborted();
  } finally {
    clearTimeout(timer);
    input.signal?.removeEventListener('abort', stop);
  }
  return localGuide(input, reason);
}
