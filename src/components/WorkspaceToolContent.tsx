import { useEffect, useState, type ReactNode } from 'react';
import { Bot, FolderKanban, MessageSquareMore, Settings2 } from 'lucide-react';
import { getToolGroup } from '../data/toolCatalog';
import { useOfflineReadiness } from '../decision/offlineReadiness';
import { isDemoSession } from '../decision/workspaceStorage';
import type { AppLanguage, IntelligenceState, Project, ToolId } from '../types';
import './workspaceToolContent.css';

interface WorkspaceToolContentProps {
  toolId: ToolId;
  language: AppLanguage;
  project?: Project;
  workspace?: Pick<IntelligenceState, 'projects' | 'conversations'>;
  onSettings?: () => void;
}

type LocalizedText = (indonesian: string, english: string) => string;
type Items = ReadonlyArray<readonly [string, string]>;

function ToolPanel({ title, description, sample, children }: {
  title: string;
  description: string;
  sample?: string;
  children?: ReactNode;
}) {
  return (
    <section className="workspace-tool-content">
      <header className="workspace-tool-intro">
        {sample && <span className="workspace-tool-sample">{sample}</span>}
        <h3>{title}</h3>
        <p>{description}</p>
      </header>
      {children}
    </section>
  );
}

function ToolRows({ items }: { items: Items }) {
  return <dl className="workspace-tool-rows">{items.map(([label, text]) => (
    <div key={label}><dt>{label}</dt><dd>{text}</dd></div>
  ))}</dl>;
}

function DevelopmentContent({ toolId, tx }: { toolId: ToolId; tx: LocalizedText }) {
  const sample = tx('Contoh alur', 'Example workflow');
  switch (toolId) {
    case 'training-progress':
      return <ToolPanel sample={sample} title={tx('Tahapan uji asisten', 'Assistant testing stages')}
        description={tx('Contoh urutan yang dipakai sebelum asisten dipertimbangkan untuk rilis.', 'An example of the checks an assistant goes through before release.')}>
        <ol className="workspace-tool-steps">
          <li>{tx('Siapkan tugas dan sumber yang boleh digunakan.', 'Define the task and allowed sources.')}</li>
          <li>{tx('Uji dengan data contoh dan pertanyaan yang informasinya kurang.', 'Test with sample data and questions missing key details.')}</li>
          <li>{tx('Tinjau jawaban, biaya, dan cara asisten menjelaskan ketidakpastian.', 'Review answers, costs, and how the assistant explains uncertainty.')}</li>
        </ol>
      </ToolPanel>;
    case 'findings':
      return <ToolPanel sample={sample} title={tx('Temuan yang perlu ditindaklanjuti', 'Findings to follow up')}
        description={tx('Cara mencatat pengamatan dan langkah uji berikutnya.', 'How to record an observation and the next test.')}>
        <ToolRows items={[
          [tx('Pengamatan', 'Observation'), tx('Dalam simulasi Bogor, 3 dari 10 penjual menyatakan minat setelah melihat harga.', 'In the Bogor simulation, 3 of 10 vendors expressed interest after seeing the price.')],
          [tx('Tindak lanjut', 'Follow-up'), tx('Tawarkan paket yang sama ke kelompok kedua dan catat berapa yang benar-benar memesan.', 'Offer the same package to a second group and count confirmed orders.')],
        ]} />
      </ToolPanel>;
    case 'evaluation':
      return <ToolPanel sample={sample} title={tx('Kriteria penilaian jawaban', 'Answer evaluation criteria')}
        description={tx('Gunakan kriteria ini saat meninjau hasil uji asisten.', 'Use these criteria when reviewing an assistant test.')}>
        <ToolRows items={[
          [tx('Bukti', 'Evidence'), tx('Dasar rekomendasi bisa ditelusuri.', 'The recommendation can be traced to its evidence.')],
          [tx('Hitungan', 'Calculations'), tx('Pendapatan dan biaya menggunakan asumsi yang jelas.', 'Revenue and expenses use explicit assumptions.')],
          [tx('Tindak lanjut', 'Next step'), tx('Ada tindakan yang bisa dilakukan dan diukur.', 'The answer offers an actionable, measurable next step.')],
        ]} />
      </ToolPanel>;
    case 'versions':
      return <ToolPanel sample={sample} title={tx('Catatan versi asisten', 'Assistant version notes')}
        description={tx('Contoh perubahan yang bisa dicatat saat membandingkan hasil uji.', 'Example changes worth recording when comparing test runs.')}>
        <ToolRows items={[
          ['v0.1', tx('Membuat daftar ide dan pertanyaan validasi.', 'Generate a list of ideas and validation questions.')],
          ['v0.2', tx('Menambahkan asumsi biaya dan kriteria untuk memilih langkah selanjutnya.', 'Add cost assumptions and criteria for choosing the next step.')],
        ]} />
      </ToolPanel>;
    case 'promotion-gate':
      return <ToolPanel sample={sample} title={tx('Pemeriksaan sebelum rilis', 'Pre-release checks')}
        description={tx('Peninjau bisa memakai daftar ini saat memberi persetujuan.', 'Reviewers can use this checklist when approving a release.')}>
        <ul className="workspace-tool-steps">
          <li>{tx('Penggunaan sumber dan batas akses telah diperiksa.', 'Sources and access boundaries have been reviewed.')}</li>
          <li>{tx('Hasil uji dan masalah yang masih terbuka sudah terdokumentasi.', 'Test outcomes and unresolved issues are documented.')}</li>
          <li>{tx('Penanggung jawab menyetujui perubahan dan langkah pemulihan.', 'An owner approves the changes and the rollback plan.')}</li>
        </ul>
      </ToolPanel>;
    default:
      return <ToolPanel sample={sample} title={tx('Peran asisten dalam satu peluang', 'Assistant roles on one opportunity')}
        description={tx('Lab menjelaskan pembagian peran sebelum hasil tiap asisten ditinjau pada tab berikutnya.', 'The lab explains how responsibilities are divided before individual outputs are reviewed in the other tabs.')}>
        <div className="workspace-tool-cards">
          <article><Bot size={18} aria-hidden="true" /><strong>{tx('Asisten riset', 'Research assistant')}</strong><p>{tx('Merangkum kebutuhan penjual dan memilih kelompok yang akan diwawancarai.', 'Summarizes what vendors need and selects a group to interview.')}</p></article>
          <article><Bot size={18} aria-hidden="true" /><strong>{tx('Asisten keuangan', 'Finance assistant')}</strong><p>{tx('Menghitung biaya uji dan membandingkan margin dari beberapa skenario.', 'Calculates test costs and compares margins across scenarios.')}</p></article>
        </div>
      </ToolPanel>;
  }
}

function ProjectContent({ toolId, project, workspace, tx }: WorkspaceToolContentProps & { tx: LocalizedText }) {
  const projects = workspace?.projects ?? (project ? [project] : []);
  const related = (workspace?.conversations ?? []).filter(chat => !chat.archived && !!chat.projectId);
  const projectChats = project ? related.filter(chat => chat.projectId === project.id) : related;
  switch (toolId) {
    case 'sub-chats':
      return <ToolPanel sample={projectChats.length ? undefined : tx('Contoh fiktif', 'Fictional example')} title={tx('Percakapan proyek', 'Project conversations')}
        description={projectChats.length ? (project?.name ?? tx('Chat yang ditautkan ke proyek dari riwayat.', 'Chats linked to projects from your history.')) : tx('Contoh percakapan untuk uji layanan foto menu kafe.', 'Example conversations for a café menu photography pilot.')}>
        {projectChats.length ? <ul className="workspace-tool-list">{projectChats.map(chat => (
          <li key={chat.id}><MessageSquareMore size={16} aria-hidden="true" /><span>{chat.title}</span></li>
        ))}</ul> : <ToolRows items={[
          [tx('Riset', 'Research'), tx('Foto menu mana yang paling dibutuhkan pemilik kafe?', 'Which menu photos do café owners need most?')],
          [tx('Penawaran', 'Offer'), tx('Bandingkan paket tiga foto dengan sesi satu jam.', 'Compare a three-photo package with a one-hour session.')],
        ]} />}
      </ToolPanel>;
    case 'decision-room':
      return <ToolPanel sample={project ? undefined : tx('Contoh fiktif', 'Fictional example')} title={tx('Arah proyek', 'Project direction')}
        description={project?.name ?? tx('Uji layanan foto menu kafe', 'Café menu photography pilot')}>
        <ToolRows items={[
          [tx('Keputusan terakhir', 'Last decision'), project?.memory.lastDecision ?? tx('Gunakan foto sebelum dan sesudah pada penawaran.', 'Use before-and-after photos in the offer.')],
          [tx('Langkah berikutnya', 'Next step'), project?.memory.nextAction ?? tx('Tawarkan paket yang sama ke lima kafe dan catat pesanan berbayar.', 'Offer the same package to five cafés and count paid bookings.')],
        ]} />
      </ToolPanel>;
    case 'shared-memory':
      return <ToolPanel sample={project ? undefined : tx('Contoh fiktif', 'Fictional example')} title={tx('Konteks proyek', 'Project context')}
        description={project?.name ?? tx('Uji layanan foto menu kafe', 'Café menu photography pilot')}>
        <ToolRows items={[
          [tx('Tujuan', 'Goal'), project?.memory.goal ?? tx('Cari tahu apakah kafe akan membayar untuk foto menu baru.', 'Find out whether cafés will pay for new menu photos.')],
          [tx('Fokus', 'Focus'), project?.memory.currentFocus ?? tx('Bandingkan jumlah permintaan penawaran saat contoh foto disertakan.', 'Compare quote requests with and without sample photos in the offer.')],
        ]} />
      </ToolPanel>;
    default:
      return <ToolPanel title={tx('Proyek di perangkat ini', 'Projects on this device')}
        description={tx('Proyek mengelompokkan percakapan dengan satu tujuan.', 'Projects group conversations around an objective.')}>
        {projects.length ? <ul className="workspace-tool-list">{projects.map(item => (
          <li key={item.id}><FolderKanban size={17} aria-hidden="true" /><span>{item.name}</span><small>{workspace
            ? (related.filter(chat => chat.projectId === item.id).length)
            : item.conversationIds.length} {tx('chat', 'chats')}</small></li>
        ))}</ul> : <ToolRows items={[
          [tx('Contoh fiktif', 'Fictional example'), tx('Uji layanan foto menu kafe', 'Café menu photography pilot')],
        ]} />}
      </ToolPanel>;
  }
}

function SystemContent({ toolId, workspace, onSettings, tx }: WorkspaceToolContentProps & { tx: LocalizedText }) {
  const ready = useOfflineReadiness();
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const chats = workspace?.conversations.filter(chat => chat.messages.some(message => !message.sample)) ?? [];

  switch (toolId) {
    case 'api-ai':
      return <ToolPanel title={tx('Pemrosesan jawaban', 'Answer processing')}
        description={tx('Detail pada setiap jawaban menunjukkan sumber yang digunakan.', 'The details on each answer show which source was used.')}>
        <ToolRows items={[
          [tx('Jaringan', 'Network'), online ? tx('Online', 'Online') : tx('Offline', 'Offline')],
          [tx('Mode sesi', 'Session mode'), isDemoSession ? tx('Labs lokal', 'Local Labs') : tx('Ruang kerja biasa', 'Standard workspace')],
          [tx('Sumber jawaban', 'Reply sources'), tx('Model di perangkat, panduan lokal, atau cloud jika tersedia dan diizinkan.', 'On-device model, local guide, or cloud when available and permitted.')],
        ]} />
      </ToolPanel>;
    case 'integrations':
      return <ToolPanel title={tx('Layanan yang dipakai', 'Services used')}
        description={tx('Layanan web tersedia saat perangkat tersambung.', 'Web services are available when the device is connected.')}>
        <ToolRows items={[
          ['OpenStreetMap', tx('Peta dasar pada tampilan Peta.', 'Basemap for the Maps view.')],
          ['Google Maps', tx('Tautan membuka koordinat terpilih di Google Maps.', 'A link opens the selected coordinates in Google Maps.')],
        ]} />
      </ToolPanel>;
    case 'usage':
      return <ToolPanel title={tx('Aktivitas tersimpan', 'Saved activity')}
        description={tx('Jumlah percakapan dan pesan yang tercatat di sesi ini.', 'Number of conversations and messages recorded in this session.')}>
        <ToolRows items={[
          [tx('Percakapan aktif', 'Active conversations'), String(chats.filter(chat => !chat.archived).length)],
          [tx('Pesan tersimpan', 'Saved messages'), String(chats.reduce((total, chat) => total + chat.messages.filter(message => !message.sample).length, 0))],
        ]} />
      </ToolPanel>;
    case 'settings':
      return <ToolPanel title={tx('Preferensi INTOS', 'INTOS preferences')}
        description={tx('Atur akun, bahasa, tampilan, dan penyimpanan dari pengaturan aplikasi.', 'Manage your account, language, appearance, and storage in app settings.')}>
        {onSettings && <button className="workspace-tool-action" type="button" onClick={onSettings}><Settings2 size={16} aria-hidden="true" />{tx('Buka pengaturan', 'Open settings')}</button>}
      </ToolPanel>;
    case 'trash': {
      const archived = chats.filter(chat => chat.archived);
      return <ToolPanel title={tx('Percakapan diarsipkan', 'Archived conversations')}
        description={tx('Daftar chat yang disembunyikan dari riwayat aktif.', 'Chats hidden from active history.')}>
        {archived.length ? <ul className="workspace-tool-list">{archived.map(chat => <li key={chat.id}>
          <MessageSquareMore size={16} aria-hidden="true" /><span>{chat.title}</span>
        </li>)}</ul> : <ToolRows items={[
          [tx('Contoh arsip fiktif', 'Fictional archive example'), tx('Riset awal harga foto menu · selesai ditinjau', 'Initial menu photography price research · reviewed')],
        ]} />}
      </ToolPanel>;
    }
    default:
      return <ToolPanel title={tx('Data di perangkat', 'Data on this device')}
        description={tx('INTOS memakai percakapan, konteks proyek, dan informasi yang kamu tambahkan.', 'INTOS uses conversation history, project context, and information you add.')}>
        <ToolRows items={[
          [tx('Penyimpanan sesi', 'Session storage'), isDemoSession ? tx('Sementara dalam tab ini', 'Temporary to this tab') : tx('Lokal di browser', 'Local to this browser')],
          [tx('Membuka aplikasi offline', 'Reopen app offline'), ready ? tx('Siap di browser ini', 'Ready in this browser') : tx('Belum siap di browser ini', 'Not ready in this browser yet')],
        ]} />
      </ToolPanel>;
  }
}

export function WorkspaceToolContent(props: WorkspaceToolContentProps) {
  const tx: LocalizedText = (indonesian, english) => props.language === 'id' ? indonesian : english;
  const group = getToolGroup(props.toolId).id;
  if (group === 'development') return <DevelopmentContent toolId={props.toolId} tx={tx} />;
  if (group === 'workspace') return <ProjectContent {...props} tx={tx} />;
  if (group === 'system') return <SystemContent {...props} tx={tx} />;
  return null;
}
