import { TOOL_BY_ID } from './data/toolCatalog';
import type { AppLanguage, IntelligenceMode, ToolId } from './types';

const copy = {
  en: {
    workspace: 'Workspace', search: 'Search', pinned: 'Pinned', newChat: 'New chat', searchConversations: 'Search conversations',
    projects: 'Projects', recent: 'Recent', noPinned: 'No pinned chats.', noMatch: 'No matching conversation.', allConversations: 'All conversations',
    clearHistory: 'Clear history', rename: 'Rename', pin: 'Pin', unpin: 'Unpin', archive: 'Archive', delete: 'Delete', newSubchat: 'New sub-chat',
    profile: 'Profile', appearance: 'Appearance', memory: 'Memory', integrations: 'Integrations', settings: 'Settings', help: 'Help', logout: 'Log out', upgrade: 'Upgrade plan',
    account: 'Account', language: 'Language', close: 'Close', displayName: 'Display name', workspacePlan: 'Workspace plan',
    personalDetails: 'Personal details', personalLead: 'Used for greetings and local project context.', cleanDefault: 'Clean by default',
    compactSpacing: 'Compact conversation spacing', compactHelp: 'Reduce vertical space between chat messages.',
    localMemory: 'Local base memory', localMemoryLead: 'Each INTOS base keeps its own active chat, recent context, and local history.',
    projectMemory: 'Project memory', projectMemoryHelp: 'Allow chats to read the active project summary.', resetData: 'Reset local prototype data',
    chooseLanguage: 'Interface language', chooseLanguageLead: 'Stored locally on this device and applied immediately.', english: 'English', indonesian: 'Bahasa Indonesia',
    backChat: 'Back to chat', chatActive: 'Chat stays active', fullTable: 'Full table', openChat: 'Open chat',
    explore: 'Explore INTOS', exploreLead: 'Choose a base, then open the sub-file you need.', connectedViews: 'connected views', openDetail: 'Open detail',
    addContext: 'Add context', addContextLead: 'File, image, link, approved memory, or location.', uploadFile: 'Upload file', addImage: 'Add image', addLink: 'Add link', useMemory: 'Use memory', addLocation: 'Add location',
    temporaryFiles: 'Temporary files are not stored. Approved understanding may be saved to local memory.',
    thinking: 'Thinking', readingContext: 'Reading context', buildingResponse: 'Building response', stopped: 'Stopped',
    personalIntelligence: 'Personal intelligence', saveProject: 'Save as project', projectMemoryAction: 'Project memory', pinnedState: 'Pinned',
    archiveConversation: 'Archive conversation', deleteConversation: 'Delete conversation', renameConversation: 'Rename conversation',
    today: 'Today', updatesAttention: 'updates may need your attention', intelligenceUpdates: 'Intelligence updates',
    emptyLead: 'What do you want to explore, decide, or build today?', goodMorning: 'Good morning', goodAfternoon: 'Good afternoon', goodEvening: 'Good evening',
    confirmDeleteTitle: 'Delete this conversation?', confirmDeleteBody: 'This removes the local chat and its messages from this device.',
    confirmClearTitle: 'Clear local history?', confirmClearBody: 'Unpinned conversations will be removed. Pinned chats and project folders stay safe.',
    confirmResetTitle: 'Reset all local data?', confirmResetBody: 'Projects, conversations, base memory, and local preferences will return to the demo state.',
    cancel: 'Cancel', confirmDelete: 'Delete', confirmClear: 'Clear history', confirmReset: 'Reset data', save: 'Save',
    renameProject: 'Rename project folder', projectName: 'Project name', conversationName: 'Conversation name',
    baseMemory: 'Base memory', messages: 'messages', lastContext: 'Last context', noContext: 'No context saved yet.',
  },
  id: {
    workspace: 'Ruang kerja', search: 'Pencarian', pinned: 'Disematkan', newChat: 'Chat baru', searchConversations: 'Cari percakapan',
    projects: 'Proyek', recent: 'Terbaru', noPinned: 'Belum ada chat yang disematkan.', noMatch: 'Percakapan tidak ditemukan.', allConversations: 'Semua percakapan',
    clearHistory: 'Hapus riwayat', rename: 'Ubah nama', pin: 'Sematkan', unpin: 'Lepas sematan', archive: 'Arsipkan', delete: 'Hapus', newSubchat: 'Sub-chat baru',
    profile: 'Profil', appearance: 'Tampilan', memory: 'Memori', integrations: 'Integrasi', settings: 'Pengaturan', help: 'Bantuan', logout: 'Keluar', upgrade: 'Upgrade paket',
    account: 'Akun', language: 'Bahasa', close: 'Tutup', displayName: 'Nama tampilan', workspacePlan: 'Paket workspace',
    personalDetails: 'Detail pribadi', personalLead: 'Dipakai untuk sapaan dan konteks proyek lokal.', cleanDefault: 'Bersih secara default',
    compactSpacing: 'Jarak percakapan ringkas', compactHelp: 'Kurangi jarak vertikal antar pesan chat.',
    localMemory: 'Memori lokal per basis', localMemoryLead: 'Setiap basis INTOS menyimpan chat aktif, konteks terbaru, dan riwayat lokalnya sendiri.',
    projectMemory: 'Memori proyek', projectMemoryHelp: 'Izinkan chat membaca ringkasan proyek aktif.', resetData: 'Reset data prototipe lokal',
    chooseLanguage: 'Bahasa antarmuka', chooseLanguageLead: 'Tersimpan lokal di perangkat ini dan berubah langsung.', english: 'English', indonesian: 'Bahasa Indonesia',
    backChat: 'Kembali ke chat', chatActive: 'Chat tetap aktif', fullTable: 'Tabel penuh', openChat: 'Buka chat',
    explore: 'Jelajahi INTOS', exploreLead: 'Pilih basis, lalu buka sub-file yang kamu butuhkan.', connectedViews: 'tampilan terhubung', openDetail: 'Buka detail',
    addContext: 'Tambah konteks', addContextLead: 'File, gambar, tautan, memori yang disetujui, atau lokasi.', uploadFile: 'Unggah file', addImage: 'Tambah gambar', addLink: 'Tambah tautan', useMemory: 'Gunakan memori', addLocation: 'Tambah lokasi',
    temporaryFiles: 'File sementara tidak disimpan. Pemahaman yang disetujui dapat masuk ke memori lokal.',
    thinking: 'Berpikir', readingContext: 'Membaca konteks', buildingResponse: 'Menyusun respons', stopped: 'Dihentikan',
    personalIntelligence: 'Intelligence pribadi', saveProject: 'Simpan sebagai proyek', projectMemoryAction: 'Memori proyek', pinnedState: 'Disematkan',
    archiveConversation: 'Arsipkan percakapan', deleteConversation: 'Hapus percakapan', renameConversation: 'Ubah nama percakapan',
    today: 'Hari ini', updatesAttention: 'pembaruan mungkin perlu diperiksa', intelligenceUpdates: 'Pembaruan intelligence',
    emptyLead: 'Hari ini kamu mau mengeksplorasi, memutuskan, atau membangun apa?', goodMorning: 'Selamat pagi', goodAfternoon: 'Selamat siang', goodEvening: 'Selamat malam',
    confirmDeleteTitle: 'Hapus percakapan ini?', confirmDeleteBody: 'Chat lokal dan seluruh pesannya akan dihapus dari perangkat ini.',
    confirmClearTitle: 'Hapus riwayat lokal?', confirmClearBody: 'Percakapan yang tidak disematkan akan dihapus. Chat pin dan folder proyek tetap aman.',
    confirmResetTitle: 'Reset seluruh data lokal?', confirmResetBody: 'Proyek, percakapan, memori basis, dan preferensi lokal akan kembali ke data demo.',
    cancel: 'Batal', confirmDelete: 'Hapus', confirmClear: 'Hapus riwayat', confirmReset: 'Reset data', save: 'Simpan',
    renameProject: 'Ubah nama folder proyek', projectName: 'Nama proyek', conversationName: 'Nama percakapan',
    baseMemory: 'Memori basis', messages: 'pesan', lastContext: 'Konteks terakhir', noContext: 'Belum ada konteks yang disimpan.',
  },
} as const;

export type CopyKey = keyof typeof copy.en;

export function t(language: AppLanguage, key: CopyKey): string {
  return copy[language][key] ?? copy.en[key];
}

const GROUP_ID_LABELS: Partial<Record<IntelligenceMode, string>> = {
  general: 'Umum', opportunity: 'Peluang', development: 'Pengembangan', workspace: 'Ruang kerja', system: 'Sistem',
};

const TOOL_ID_LABELS: Partial<Record<ToolId, string>> = {
  'ask-anything': 'Tanya Apa Saja', 'new-analysis': 'Analisis Baru', 'daily-update': 'Pembaruan Harian', 'search-chat': 'Cari Chat', 'upload-source': 'Unggah Sumber',
  'opportunity-board': 'Papan Peluang', 'deep-analysis': 'Analisis Mendalam', 'quest-lab': 'Eksperimen', strategy: 'Strategi', finance: 'Keuangan', marketing: 'Pemasaran', calendar: 'Kalender', memory: 'Memori Keputusan', maps: 'Peta',
  'agent-lab': 'Lab Asisten', 'training-progress': 'Kemajuan Pelatihan', findings: 'Temuan', evaluation: 'Evaluasi', versions: 'Versi', 'promotion-gate': 'Persetujuan Rilis',
  projects: 'Proyek', 'sub-chats': 'Sub-chat', 'decision-room': 'Ruang Keputusan', 'shared-memory': 'Memori Bersama', tasks: 'Tugas',
  'data-sources': 'Sumber Data', 'api-ai': 'API & AI', integrations: 'Integrasi', usage: 'Penggunaan', settings: 'Pengaturan', trash: 'Sampah',
};

export function groupLabel(mode: IntelligenceMode, language: AppLanguage): string {
  if (language === 'id') return GROUP_ID_LABELS[mode] ?? mode;
  return mode === 'general' ? 'General' : mode[0].toUpperCase() + mode.slice(1);
}

export function toolLabel(toolId: ToolId, language: AppLanguage): string {
  if (language === 'id') return TOOL_ID_LABELS[toolId] ?? TOOL_BY_ID[toolId].label;
  return TOOL_BY_ID[toolId].label;
}
