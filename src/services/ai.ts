import type { AppLanguage, AttachmentItem, IntelligenceMode } from '../types';

interface GenerateReplyInput {
  message: string;
  mode: IntelligenceMode;
  projectName?: string;
  attachments: AttachmentItem[];
  language: AppLanguage;
  testingMode?: boolean;
}

const apiUrl = import.meta.env.VITE_AI_API_URL as string | undefined;

function attachmentContext(attachments: AttachmentItem[], language: AppLanguage): string {
  if (!attachments.length) return '';
  const names = attachments.slice(0, 4).map((item) => item.name).join(', ');
  return language === 'id'
    ? `\n\nKonteks lampiran\n• ${attachments.length} item diterima: ${names}.\n• Lampiran dipakai sebagai konteks sesi lokal dan belum dikirim ke layanan eksternal.`
    : `\n\nAttachment context\n• ${attachments.length} item received: ${names}.\n• Attachments are used as local session context and are not sent to an external service.`;
}

function projectContext(projectName: string | undefined, language: AppLanguage): string {
  if (!projectName) return language === 'id' ? 'tanpa proyek aktif' : 'without an active project';
  return language === 'id' ? `di proyek “${projectName}”` : `inside “${projectName}”`;
}

function indonesianReply(input: GenerateReplyInput): string {
  const normalized = input.message.toLowerCase();
  const project = projectContext(input.projectName, 'id');
  const attached = attachmentContext(input.attachments, 'id');

  if (/^(halo|hai|hey|pagi|siang|malam|test|tes)\b/.test(normalized)) {
    return `Mode pengujian offline aktif.

Saya siap membalas tanpa API. Percakapan ini tetap disimpan di memori lokal basis ${input.mode}.

Kamu dapat mencoba:
• “Analisis peluang bisnis di Bogor.”
• “Buat rencana eksperimen paling murah.”
• “Audit UI mobile dan susun prioritas perbaikan.”
• “Bandingkan forecast dan actual revenue.”
• “Lanjutkan dan buat keputusan berikutnya.”

Respons akan memakai skenario terstruktur agar alur chat, history, memory, attachment, dan full view bisa diuji sebelum AI live dipasang.${attached}`;
  }

  if (/quest|algorit|instagram|tiktok|youtube|threads|linkedin|konten|format/.test(normalized)) {
    return `Algorithm Quest — simulasi offline

Ringkasan
Saya membaca permintaan ini sebagai pencarian pola distribusi dan eksperimen konten ${project}. Sistem tidak mengaku membaca algoritma privat platform; semua angka tetap diperlakukan sebagai data demo sampai sumber nyata terhubung.

Lima posisi awal
1. Format pembuka masalah langsung — bukti relatif paling kuat.
2. Studi kasus sebelum/sesudah — layak diuji dengan target respons berkualitas.
3. Konten perbandingan — perlu bukti tambahan agar tidak berhenti di view.
4. Slot pengumpulan bukti — sengaja tidak diisi dengan ide karangan.
5. Slot pengumpulan bukti — menunggu sinyal perilaku baru.

Eksperimen yang disarankan
• Durasi: 7 hari.
• Output: 3 variasi konten dengan satu variabel berbeda.
• Behavioral metric: DM relevan, save berkualitas, klik menuju tindakan, atau willingness to pay.
• Vanity metric: reach, impression, dan view dicatat terpisah.
• Guardrail: kriteria sukses dikunci sebelum konten pertama tayang.

Keputusan sementara
Status: TEST_CONTENT. Belum layak BUILD. Setelah hasil dicatat, manusia memilih lanjut, rework, hold, atau archive.${attached}`;
  }

  if (/ui|ux|bug|error|mobile|desktop|css|react|typescript|coding|kode|animasi|layout|margin|deploy/.test(normalized)) {
    return `Development review — simulasi offline

Masalah yang saya tangkap
Permintaan ini menyentuh stabilitas UI ${project}. Prioritasnya bukan menambah efek, tetapi memastikan posisi elemen tidak berpindah, state tidak reset, dan desktop/mobile memakai aturan layout yang jelas.

Audit awal
• Hilangkan motion berbasis translate-Y pada navigasi, full view, menu, dan icon.
• Pertahankan hanya perubahan opacity atau warna yang sangat singkat.
• Gunakan tinggi dan lebar yang stabil agar tombol tidak “lompat”.
• Pastikan folder accordion hanya membuka satu proyek pada satu waktu.
• Uji viewport 390 px, 768 px, 1024 px, dan desktop lebar.
• Jalankan typecheck, build production, lalu cek nested route.

Urutan pengerjaan
1. Kunci layout dan breakpoint.
2. Rapikan state panel, folder, dan full view.
3. Audit menu portal dan posisi popup.
4. Uji chat panjang serta attachment.
5. Baru tambahkan polish visual.

Definition of done
Tidak ada elemen muncul dari bawah, tidak ada content shift besar, dan seluruh aksi utama tetap dapat dipakai tanpa API.${attached}`;
  }

  if (/finance|budget|cash|revenue|runway|margin|biaya|harga|uang|forecast|actual/.test(normalized)) {
    return `Finance intelligence — simulasi offline

Posisi saat ini
Saya memisahkan forecast, actual, dan asumsi ${project}. Angka demo tidak dianggap transaksi nyata.

Kerangka analisis
• Cash available: dana yang benar-benar tersedia.
• Validation budget: batas dana untuk membuktikan asumsi.
• Forecast revenue: proyeksi berdasarkan skenario.
• Actual revenue: pendapatan yang telah terjadi.
• Runway: waktu operasi sebelum dana mencapai batas minimum.

Skenario keputusan
Base case: jalankan validasi kecil dan pertahankan runway.
Upside: tambah budget hanya jika behavioral evidence meningkat.
Downside: hentikan eksperimen bila biaya per bukti melewati guardrail.

Langkah berikutnya
1. Masukkan actual cost dan actual revenue.
2. Tandai setiap angka sebagai Demo, Estimate, Forecast, atau Actual.
3. Bandingkan hasil 7D, 30D, dan 90D.
4. Simpan alasan perubahan budget ke Decision Memory.${attached}`;
  }

  if (/map|maps|lokasi|radius|bogor|restoran|tempat|wilayah|area/.test(normalized)) {
    return `Local Market Radar — simulasi offline

Area kerja
Saya membaca ini sebagai analisis lokasi ${project}. Peta saat ini hanya visual demo; koordinat, bisnis, review, dan score belum berasal dari Maps API.

Sinyal yang perlu dikumpulkan
• Kepadatan target dalam radius terpilih.
• Akses kontak publik.
• Aktivitas kompetitor dan perubahan terbaru.
• Indikasi demand yang dapat diamati.
• Risiko waktu, biaya, dan keputusan pembelian.

Rencana validasi
1. Pilih radius 5–10 km.
2. Kumpulkan maksimal 10 kandidat.
3. Rangking berdasarkan problem, demand, access, dan risk.
4. Hubungi lima kandidat teratas dengan pendekatan manual.
5. Catat respons nyata sebelum score dinaikkan.

Output sementara
Peta dapat dipakai untuk menguji UI, filter radius, ranked places, dan hubungan ke Opportunity. Integrasi data live dipasang setelah alur produk stabil.${attached}`;
  }

  if (/peluang|opportunity|bisnis|pasar|demand|validasi|produk|ide/.test(normalized)) {
    return `Opportunity analysis — simulasi offline

Thesis awal
Permintaan ini menunjukkan peluang yang perlu divalidasi ${project}. Sistem belum menganggap ide sebagai peluang hanya karena terlihat menarik.

Evidence map
• Problem signal: masalah berulang dan cukup spesifik.
• Demand evidence: ada perilaku yang menunjukkan kebutuhan.
• Access: target dapat dijangkau untuk wawancara atau eksperimen.
• Economics: ada jalur menuju nilai atau pembayaran.
• Risk: asumsi terbesar masih terlihat dan dapat diuji.

Skor sementara
Opportunity score: 72/100 — demo.
Confidence: medium.
Status: Ready to validate.

Eksperimen paling kecil
Wawancarai lima target, gunakan satu prototype sederhana, dan ukur tindakan nyata. Jangan menaikkan score hanya karena respons positif tanpa komitmen.

Next action
Bekukan target, budget, durasi, success criteria, dan kill criteria sebelum eksekusi.${attached}`;
  }

  if (/marketing|campaign|audience|iklan|lead|conversion|channel|message|offer/.test(normalized)) {
    return `Marketing intelligence — simulasi offline

Fokus
Saya mengubah permintaan ini menjadi hubungan Audience → Message → Offer → Channel → Response ${project}.

Hipotesis awal
• Audience harus dipersempit sampai problem dan konteksnya jelas.
• Message harus menggambarkan masalah yang mereka kenali sendiri.
• Offer harus punya tindakan kecil, bukan langsung meminta komitmen besar.
• Channel dipilih berdasarkan akses, bukan sekadar jangkauan.

Eksperimen
Buat tiga variasi pesan dengan offer yang sama. Ukur qualified reply, booked conversation, dan conversion ke langkah berikutnya. Reach dan impression tetap dicatat sebagai vanity metric.

Keputusan
Pertahankan pesan yang menghasilkan tindakan relevan, bukan yang hanya memperoleh engagement tinggi.${attached}`;
  }

  if (/api|supabase|database|auth|security|system|integrasi|integration|privacy|data source/.test(normalized)) {
    return `System architecture — simulasi offline

Prinsip utama
Browser tidak menyimpan secret API. UI tetap dapat berjalan lokal, sedangkan konektor live nanti berada di server, Edge Function, atau backend terproteksi.

Arsitektur yang disarankan
Chat → structured request → human approval → server connector → normalized result → local/workspace memory.

Batas keamanan
• API key tidak masuk repository atau localStorage.
• Setiap workspace memiliki scope data sendiri.
• External action memerlukan izin eksplisit.
• Source, timestamp, confidence, dan error log disimpan.
• Jika konektor gagal, UI memakai fallback tanpa mengubah angka kosong menjadi nol.

Status prototipe
Offline testing mode aktif. API live dapat ditambahkan tanpa mengganti alur chat utama.${attached}`;
  }

  if (/workspace|project|proyek|task|owner|deadline|sub-chat|sub chat/.test(normalized)) {
    return `Workspace coordination — simulasi offline

Struktur kerja ${project}
• Objective: hasil yang ingin dicapai.
• Current focus: pekerjaan aktif saat ini.
• Decision history: alasan keputusan penting.
• Owner: manusia yang bertanggung jawab.
• Next action: satu langkah berikutnya yang jelas.

Sub-chat yang disarankan
1. Main discussion.
2. Opportunity analysis.
3. Contact strategy.
4. Finance simulation.
5. Execution plan.

Aturan memory
Setiap sub-chat menyimpan konteksnya sendiri, tetapi keputusan yang disetujui dapat dipromosikan ke shared project memory. Draft dan hasil eksperimen tidak otomatis dianggap keputusan final.${attached}`;
  }

  if (/lanjut|continue|berikutnya|next|keputusan|decision|ringkas|summary/.test(normalized)) {
    return `Decision follow-up — simulasi offline

Apa yang sudah jelas
• Konteks utama sudah dipisahkan dari asumsi.
• Sistem dapat melanjutkan percakapan tanpa API.
• Hasil penting masih memerlukan human approval.

Keputusan yang belum dibuat
Pilih salah satu: lanjutkan validasi, ubah eksperimen, parkir peluang, atau simpan sebagai memory.

Rekomendasi saya
Lanjutkan dengan eksperimen terkecil yang dapat menghasilkan behavioral evidence. Tetapkan owner, deadline, budget, success criteria, dan kill criteria.

Next action konkret
Buat satu tugas yang dapat selesai dalam 24–48 jam, lalu kembali dengan hasil nyata agar analisis berikutnya tidak hanya mengulang asumsi.${attached}`;
  }

  const modeNames: Record<IntelligenceMode, string> = {
    general: 'General',
    opportunity: 'Opportunity',
    development: 'Development',
    workspace: 'Workspace',
    system: 'System',
  };

  return `Offline testing response — ${modeNames[input.mode]}

Pemahaman saya
Saya menerima pesan ini ${project}. Karena mode pengujian offline aktif, respons dibuat oleh skenario lokal yang terstruktur dan tidak memanggil API eksternal.

Cara saya memprosesnya
• Menentukan maksud utama dari pesan.
• Menghubungkannya dengan memori basis ${modeNames[input.mode]}.
• Memisahkan fakta, asumsi, risiko, dan tindakan.
• Menyusun satu langkah berikutnya yang dapat diuji.

Analisis awal
Pesan ini masih cukup terbuka. Agar hasilnya lebih tajam, tambahkan target, batas waktu, sumber daya, kondisi saat ini, dan bentuk outcome yang dianggap berhasil.

Next action
Balas dengan salah satu format berikut:
• “Target saya adalah …”
• “Masalah yang terjadi adalah …”
• “Data yang sudah ada adalah …”
• “Batas budget/waktu saya adalah …”
• “Tolong lanjutkan menjadi opportunity/strategy/finance plan.”

Status
Respons ini sepenuhnya lokal dan cocok untuk menguji chat panjang, memory, history, action button, serta scroll behavior sebelum API live dipasang.${attached}`;
}

function englishReply(input: GenerateReplyInput): string {
  const project = projectContext(input.projectName, 'en');
  const attached = attachmentContext(input.attachments, 'en');
  return `Offline testing response

Understanding
I received this request ${project}. Offline testing mode is active, so this structured response was generated locally without calling an external AI endpoint.

Working model
• Clarify the target and current constraint.
• Separate evidence, assumptions, risk, and next action.
• Keep the context inside the active ${input.mode} memory.
• Require human approval before a draft changes the system.

Recommended next step
Turn the request into one small test with an owner, deadline, budget, success criteria, and kill criteria. Return with observable results so the next response can update the decision instead of repeating assumptions.

You can test longer flows by asking for an opportunity analysis, Algorithm Quest, UI audit, finance scenario, local market scan, project plan, or system architecture.${attached}`;
}

function localReply(input: GenerateReplyInput): string {
  return input.language === 'id' ? indonesianReply(input) : englishReply(input);
}

export async function generateReply(input: GenerateReplyInput): Promise<string> {
  const useLocalEngine = input.testingMode !== false || !apiUrl;
  if (useLocalEngine) {
    await new Promise((resolve) => window.setTimeout(resolve, 560));
    return localReply(input);
  }

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!response.ok) throw new Error(`AI request failed with status ${response.status}`);
    const data = (await response.json()) as { text?: string; message?: string };
    return data.text ?? data.message ?? localReply(input);
  } catch (error) {
    console.error(error);
    const fallback = localReply(input);
    return input.language === 'id'
      ? `${fallback}\n\nCatatan: endpoint API gagal dijangkau, jadi INTOS kembali memakai mesin pengujian offline.`
      : `${fallback}\n\nNote: the API endpoint could not be reached, so INTOS fell back to the offline testing engine.`;
  }
}
