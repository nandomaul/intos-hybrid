import type {
  DecisionRecord,
  QuestBoard,
  QuestItem,
  QuestLabState,
  QuestPlatform,
  QuestSource,
} from './types';

const now = new Date().toISOString();

export const QUEST_PLATFORMS: Array<{
  id: QuestPlatform;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  { id: 'youtube', label: 'YouTube', shortLabel: 'YT', description: 'Video panjang, Shorts, search intent, dan retention.' },
  { id: 'instagram', label: 'Instagram', shortLabel: 'IG', description: 'Reels, carousel, post, save, dan share.' },
  { id: 'tiktok', label: 'TikTok', shortLabel: 'TT', description: 'Short video, completion, rewatch, dan search.' },
  { id: 'facebook', label: 'Facebook', shortLabel: 'FB', description: 'Feed, Groups, video, local reach, dan click.' },
  { id: 'linkedin', label: 'LinkedIn', shortLabel: 'IN', description: 'Professional feed, document post, dan qualified reply.' },
  { id: 'x', label: 'X', shortLabel: 'X', description: 'Realtime conversation, thread, repost, dan reply.' },
  { id: 'threads', label: 'Threads', shortLabel: 'TH', description: 'Conversation graph, reply depth, dan recurring topic.' },
  { id: 'pinterest', label: 'Pinterest', shortLabel: 'PI', description: 'Visual search, save intent, dan evergreen discovery.' },
];

const formatByPlatform: Record<QuestPlatform, string[]> = {
  youtube: ['Video 6–8 menit', 'Shorts 35–50 detik', 'Video studi kasus', 'Live audit', 'Series tiga episode'],
  instagram: ['Reels 30–45 detik', 'Carousel 7 slide', 'Before–after post', 'Story sequence', 'Collab post'],
  tiktok: ['Video 25–40 detik', 'Reply-to-comment', 'Series 3 part', 'Screen-record tutorial', 'Stitch insight'],
  facebook: ['Video feed 60–90 detik', 'Post edukasi', 'Group discussion', 'Local lead post', 'Case-study album'],
  linkedin: ['Document post', 'Text insight', 'Mini case study', 'Founder video', 'Poll + follow-up'],
  x: ['Thread 7 post', 'Single insight', 'Quote analysis', 'Poll', 'Live commentary'],
  threads: ['Conversation prompt', 'Mini thread', 'Reply chain', 'Daily observation', 'Contrarian take'],
  pinterest: ['Idea Pin', 'Infographic pin', 'Checklist pin', 'Before–after board', 'Evergreen guide'],
};

const signalByPlatform: Record<QuestPlatform, string[][]> = {
  youtube: [
    ['Search intent', 'Average view duration', 'Return viewers'],
    ['Hook retention', 'Completion', 'Qualified comment'],
    ['Watch time', 'Chapter replay', 'CTA click'],
    ['Concurrent viewers', 'Question depth', 'Replay'],
    ['Episode return', 'Playlist continuation', 'Subscriber conversion'],
  ],
  instagram: [
    ['3-second hold', 'Completion', 'Share'],
    ['Save rate', 'Swipe completion', 'Profile visit'],
    ['Share', 'Comment quality', 'DM intent'],
    ['Story completion', 'Sticker response', 'DM reply'],
    ['Audience overlap', 'Qualified follower', 'Collab share'],
  ],
  tiktok: [
    ['2-second hold', 'Completion', 'Rewatch'],
    ['Comment intent', 'Reply completion', 'Profile click'],
    ['Part-to-part continuation', 'Follow', 'Search lift'],
    ['Watch completion', 'Save', 'Qualified question'],
    ['Stitch engagement', 'Comment depth', 'Profile visit'],
  ],
  facebook: [
    ['Local completion', 'Share', 'Link click'],
    ['Meaningful interaction', 'Save', 'Comment depth'],
    ['Group reply', 'DM inquiry', 'Member action'],
    ['Lead click', 'Form completion', 'Qualified message'],
    ['Album completion', 'Share', 'Local inquiry'],
  ],
  linkedin: [
    ['Dwell time', 'Save', 'Qualified comment'],
    ['Comment seniority', 'Profile visit', 'DM'],
    ['Document completion', 'Save', 'Lead reply'],
    ['Video completion', 'Connection request', 'DM'],
    ['Poll response', 'Follow-up comment', 'Meeting intent'],
  ],
  x: [
    ['Thread completion', 'Bookmark', 'Qualified reply'],
    ['Reply velocity', 'Bookmark', 'Profile visit'],
    ['Quote quality', 'Conversation depth', 'Follow'],
    ['Vote quality', 'Reply explanation', 'DM'],
    ['Realtime reply', 'List add', 'Profile click'],
  ],
  threads: [
    ['Reply depth', 'Follow', 'Profile visit'],
    ['Conversation continuation', 'Repost', 'Qualified reply'],
    ['Unique participants', 'Reply depth', 'DM'],
    ['Recurring responder', 'Follow', 'Save'],
    ['Counter-argument quality', 'Share', 'Profile visit'],
  ],
  pinterest: [
    ['Save intent', 'Outbound click', 'Long-tail discovery'],
    ['Close-up', 'Save', 'Click'],
    ['Checklist save', 'Board add', 'Outbound click'],
    ['Before–after save', 'Search impression', 'Click'],
    ['Evergreen impression', 'Save', 'Qualified site visit'],
  ],
};

const platformAudience: Record<QuestPlatform, string> = {
  youtube: 'Pemilik bisnis yang mencari penjelasan dan studi kasus',
  instagram: 'Owner dan marketer yang merespons visual singkat',
  tiktok: 'Pengguna yang menemukan masalah melalui short video dan search',
  facebook: 'Pemilik bisnis lokal, komunitas, dan group-based audience',
  linkedin: 'Founder, manager, dan decision maker profesional',
  x: 'Builder, operator, dan pengguna yang mengikuti percakapan real-time',
  threads: 'Audience percakapan ringan yang merespons opini dan pengalaman',
  pinterest: 'Pengguna dengan visual-search dan save intent jangka panjang',
};

const titles = [
  'Lead recovery untuk agen properti lokal',
  'Audit konten yang kehilangan qualified response',
  'Decision Memory untuk tim kecil yang memakai AI',
  'Peta peluang lokal dari sinyal publik',
  'Workflow follow-up yang dapat dijual sebagai layanan ringan',
];

const summaries = [
  'Validasi problem lead hilang sebelum membangun CRM penuh.',
  'Pisahkan reach dari respons yang menunjukkan kebutuhan nyata.',
  'Uji apakah alasan, dissent, dan outcome mengurangi keputusan berulang.',
  'Hubungkan area, perubahan perilaku, dan peluang yang dapat diuji.',
  'Uji willingness-to-pay melalui layanan manual sebelum automation penuh.',
];

function buildQuest(platform: QuestPlatform, rank: number): QuestItem {
  const index = rank - 1;
  const primary = rank === 1;
  const evidenceScore = [84, 77, 72, 68, 63][index] - (platform === 'threads' || platform === 'pinterest' ? 3 : 0);
  const state = rank <= 2 ? 'VALIDATE_ONLY' : rank === 3 ? 'RESEARCH_MORE' : 'COLLECT_EVIDENCE';
  const confidence = rank === 1 ? 'MEDIUM_HIGH' : rank <= 3 ? 'MEDIUM' : 'LOW';
  const format = formatByPlatform[platform][index];
  const signals = signalByPlatform[platform][index];

  return {
    id: `quest-${platform}-${rank}`,
    candidateId: `candidate-${rank}`,
    rank,
    title: titles[index],
    summary: summaries[index],
    platform,
    formatLabel: format,
    algorithmSignals: signals,
    actionState: state,
    confidenceBand: confidence,
    confidenceLabel: rank === 1 ? 'Sedang–tinggi' : rank <= 3 ? 'Sedang' : 'Rendah',
    confidenceReasons: [
      `Format ${format.toLowerCase()} sesuai dengan pola distribusi ${platform}.`,
      `Sinyal utama dapat diukur melalui ${signals.slice(0, 2).join(' dan ').toLowerCase()}.`,
    ],
    evidenceScore,
    evidence: [
      'Masalah terlihat berulang pada observasi internal dan sumber publik.',
      `Platform memungkinkan pengukuran ${signals.join(', ').toLowerCase()}.`,
      'Eksperimen dapat dijalankan tanpa membangun produk penuh.',
    ],
    counterEvidence: [
      'Analytics native akun belum tersambung; ranking masih memakai sinyal demo dan sumber terbuka.',
      rank > 3 ? 'Behavioral evidence belum cukup untuk biaya implementasi yang lebih besar.' : 'Willingness-to-pay belum terkonfirmasi pada target nyata.',
    ],
    assumptions: [
      `${platformAudience[platform]} melihat masalah ini sebagai cukup penting untuk mengambil tindakan.`,
    ],
    missingData: [
      'Baseline analytics akun asli.',
      'Qualified response dari target user.',
      'Perbandingan dua format dengan audience yang setara.',
    ],
    invalidationTriggers: [
      'Dua eksperimen sebanding tidak menghasilkan tindakan berkualitas.',
      'Biaya dan waktu validasi lebih besar daripada nilai masalah.',
    ],
    experiment: {
      hypothesis: `${format} tentang “${titles[index]}” menghasilkan tindakan berkualitas, bukan hanya impresi atau engagement ringan.`,
      experimentType: platform === 'linkedin' || platform === 'x' || platform === 'threads' ? 'STORYBOARD' : 'SHORT_VIDEO',
      format,
      targetAudience: platformAudience[platform],
      plannedCost: [1250000, 750000, 500000, 900000, 1500000][index],
      plannedHours: [12, 8, 10, 14, 18][index],
      minimumExposures: [500, 400, 250, 350, 500][index],
      materials: ['Satu hook utama', 'Satu bukti konkret', 'CTA tindakan yang dapat diukur'],
      behavioralMetrics: [signals[2] ?? signals[1], 'Qualified reply atau inquiry', 'Willingness to continue'],
      vanityMetrics: ['Impression', 'Like', 'Follower growth'],
      successCriteria: ['Minimal 5 tindakan berkualitas', 'Ada minimal satu willingness-to-pay atau komitmen uji'],
      nextStep: 'Naikkan ke prototype hanya bila behavioral evidence memenuhi kriteria yang dibekukan.',
    },
    isPrimary: primary,
  };
}

function buildBoard(platform: QuestPlatform): QuestBoard {
  return {
    platform,
    generatedAt: now,
    methodVersion: 'algorithm-quest-stage5-demo-v2',
    boardStatus: 'READY',
    disclosure: 'Peringkat menunjukkan kekuatan relatif bukti demo dan kecocokan format. Bukan prediksi viral, jaminan reach, atau pembacaan algoritma internal platform.',
    items: [1, 2, 3, 4, 5].map((rank) => buildQuest(platform, rank)),
  };
}

export const defaultSources: QuestSource[] = [
  {
    id: 'source-open-signals',
    name: 'Public platform signals',
    type: 'PUBLIC',
    records: 2480,
    status: 'DEMO',
    lastUpdated: now,
    allowedForAnalysis: true,
    coverage: QUEST_PLATFORMS.map((item) => item.id),
  },
  {
    id: 'source-internal-observation',
    name: 'Internal content observations',
    type: 'INTERNAL',
    records: 348,
    status: 'CONNECTED',
    lastUpdated: now,
    allowedForAnalysis: true,
    coverage: ['youtube', 'instagram', 'tiktok', 'facebook'],
  },
  {
    id: 'source-search-trends',
    name: 'Search & topic trend demo',
    type: 'API',
    records: 912,
    status: 'DEMO',
    lastUpdated: now,
    allowedForAnalysis: true,
    coverage: ['youtube', 'tiktok', 'pinterest'],
  },
  {
    id: 'source-native-analytics',
    name: 'Native account analytics',
    type: 'API',
    records: 0,
    status: 'NEEDS_REVIEW',
    lastUpdated: now,
    allowedForAnalysis: false,
    coverage: QUEST_PLATFORMS.map((item) => item.id),
  },
  {
    id: 'source-team-notes',
    name: 'Team field notes',
    type: 'OBSERVATION',
    records: 64,
    status: 'CONNECTED',
    lastUpdated: now,
    allowedForAnalysis: true,
    coverage: QUEST_PLATFORMS.map((item) => item.id),
  },
];

const boards = Object.fromEntries(
  QUEST_PLATFORMS.map(({ id }) => [id, buildBoard(id)]),
) as Record<QuestPlatform, QuestBoard>;

export const emptyDecision: DecisionRecord[] = [];

export const defaultQuestLabState: QuestLabState = {
  boards,
  selectedPlatform: 'youtube',
  selectedQuestId: boards.youtube.items[0].id,
  drafts: [],
  experiments: [],
  abExperiments: [],
  results: [],
  decisions: emptyDecision,
  memory: [],
  sources: defaultSources,
};
