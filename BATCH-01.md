# Batch 01 · Salinan INTOS dan uji Firebase

Batch ini memakai source INTOS 2.6 dari ZIP. Folder, local Git, origin dev, dan key penyimpanan dibuat khusus untuk edisi lomba. Halaman **Firebase runtime check** terpisah dari Home dan hanya aktif di Vite development pada loopback. Semua tombol inference memakai contoh fiktif yang sama.

## 1. Jalankan project

Extract ZIP dan buka folder `INTOS-Hybrid-B01` di VS Code. Dari Terminal di folder tersebut:

```bash
node --version
npm ci
npm run typecheck
npm run dev
```

SDK Firebase yang dipin di batch ini membutuhkan Node.js **24.12 atau lebih baru**. Buka [Home INTOS](http://127.0.0.1:5179/) untuk cek composer. Dari **Explore → Algorithm Quest → Experiment & Decision**, refresh halaman dan pastikan tabnya terbuka lagi. Buka [Firebase runtime check](http://127.0.0.1:5179/firebase-probe.html) untuk cek ketersediaan Nano. Saat konfigurasi belum diisi, halaman akan menunjukkan nama variabel yang masih kosong.

Kalau ZIP dibuka sebagai repo baru, jalankan dari folder hasil extract:

```bash
git init -b main
git add .
git commit -m "INTOS Hybrid Batch 01"
```

Gunakan repository khusus edisi lomba saat nanti menyetel remote. Workflow Pages memerlukan pemicu manual. Konfigurasi Quest API lama bersifat opt-in di edisi ini melalui `INTOS_HYBRID_QUEST_PROXY_TARGET`.

## 2. Setup manual di Firebase Console

1. Buka [Firebase Console](https://console.firebase.google.com/). Pilih project khusus INTOS edisi lomba kalau sudah ada. Kalau belum, buat project baru, lewati Analytics, dan pastikan plan-nya **Spark**.
2. Di **AI Services → AI Logic → Get started**, pilih **Gemini Developer API**. Selesaikan guided setup pada project itu. Spark memakai kuota gratis yang tersedia untuk project. Jika Console meminta upgrade ke Blaze atau penautan billing, berhenti di layar tersebut.
3. Di **Project settings → General → Your apps**, pilih Web App INTOS atau daftarkan aplikasi **Web** (`</>`) jika belum ada. Ambil tiga nilai dari objek `firebaseConfig`. Firebase Hosting bisa disiapkan pada tahap rilis.
4. Di Terminal, buat file lokal jika belum ada:

```bash
test -f .env.local || cp .env.example .env.local
```

Isi tiga baris berikut di `.env.local` memakai konfigurasi Web App yang sama:

```dotenv
VITE_FIREBASE_API_KEY=<firebaseConfig.apiKey>
VITE_FIREBASE_PROJECT_ID=<firebaseConfig.projectId>
VITE_FIREBASE_APP_ID=<firebaseConfig.appId>
```

Pakai Web API key dari `firebaseConfig`. API key tersendiri dari Google AI Studio, service account, dan App Check debug token memiliki fungsi berbeda. Simpan konfigurasi lokal di file yang diabaikan Git.

## 3. App Check localhost

1. Stop Vite dengan **Ctrl+C**, jalankan `npm run dev`, lalu buka [halaman uji](http://127.0.0.1:5179/firebase-probe.html).
2. Buka DevTools **Console**, lalu klik **Check App Check**. SDK menghasilkan debug token untuk browser itu. Sampai token didaftarkan, permintaan attestation dapat gagal.
3. Di Firebase Console buka **Security → App Check → Apps**, cari Web App tadi, klik menu **⋮ → Manage debug tokens**, lalu daftarkan token langsung di Console. Token ini memberikan akses debug, jadi tangani hanya di browser dan Firebase Console.
4. Klik **Check App Check** lagi. Harapannya **App Check OK**. Di **App Check → APIs**, cek status **Firebase AI Logic** adalah **Enforced** pada project lomba. Kalau token ditolak lagi, cocokkan `appId` dengan aplikasi tempat token didaftarkan dan catat kode error yang tampil.

Untuk browser atau profil kedua, ulangi pendaftaran jika SDK menghasilkan token baru. Halaman uji memakai debug provider yang diaktifkan hanya di dev loopback. Rilis publik akan memakai provider App Check untuk domain rilis.

## 4. Uji inference sebenarnya

| Uji | Cara | Hasil yang diharapkan |
| --- | --- | --- |
| Lokal | Gunakan Chrome desktop terbaru yang mendukung Gemini Nano. Klik **Run on-device only**. Saat status `downloadable` atau `downloading`, beri waktu model selesai mengunduh dan refresh status. | `SDK source: ON_DEVICE` diikuti teks dari SDK. |
| Privat tanpa Nano | Ulangi **Run on-device only** pada browser yang menunjukkan Nano tidak tersedia. | Pesan gagal yang jelas. App berhenti sebelum inisialisasi SDK. |
| Fallback | Pakai browser atau profil tanpa Nano. Setelah App Check lolos, centang izin untuk contoh fiktif dan klik **Run with cloud fallback**. | `SDK source: IN_CLOUD` diikuti teks dari SDK. Jika sumbernya `ON_DEVICE`, perangkat tersebut tadi memakai jalur lokal. |

Ketersediaan Nano bergantung pada Chrome, sistem operasi, ruang disk, dan hardware. Cek status di probe sebelum menyetel ulang sesuatu. Tiga hasil yang perlu dicatat adalah **App Check OK**, **ON_DEVICE**, dan **IN_CLOUD**. Bagikan teks status atau kode error tanpa menyertakan token.

Jalur privat memeriksa ketersediaan Nano sebelum menjalankan SDK dan memblokir endpoint cloud sebagai pengaman tambahan. Tombol **Check App Check** melakukan pertukaran token tersendiri, tanpa mengirim prompt.

## 5. Pemeriksaan dan rollback

```bash
npm run typecheck
npm run build
```

Keduanya harus selesai dengan exit code 0. Build menghasilkan `dist/index.html` dan `dist/404.html`. File uji Firebase tidak disertakan dalam `dist`.

ZIP sudah berisi patch yang diterapkan. Direktori `patches/` berisi dua patch jika kamu ingin memasangnya di salinan bersih v2.6. Jalankan `git apply --check` sebelum menerapkan masing-masing patch.

| Patch | Titik perubahan |
| --- | --- |
| `01-isolation.patch` | `vite.config.ts` pada `defineConfig`, script build/deploy di `package.json`, `STORAGE_KEY` di chat dan Quest Lab, serta key scroll di `ChatSurface.tsx`. |
| `02-firebase-probe.patch` | `.env.example`, dependensi `firebase`, file `firebase-probe.html`, `createHybridRuntime` di `src/firebase/hybrid.ts`, dan event handler di `src/firebase/probe.ts`. |

Setelah menyalin folder `patches/` ke salinan bersih v2.6, jalankan dari root salinan tersebut:

```bash
git apply --check patches/01-isolation.patch
git apply patches/01-isolation.patch
git apply --check patches/02-firebase-probe.patch
git apply patches/02-firebase-probe.patch
npm ci
npm run dev
```

Untuk melepas integrasi uji Firebase dari salinan ini dan tetap memakai isolasi Batch 01:

```bash
git apply --reverse --check patches/02-firebase-probe.patch
git apply --reverse patches/02-firebase-probe.patch
npm ci
npm run dev
```

Jika file sudah kamu edit sesudah extract, simpan perubahan itu sebelum rollback. Verifikasi bahwa Home masih terbaca di port 5179. Hapus debug token dari **Manage debug tokens** bila selesai memakainya. Pengaturan project asal berada di luar salinan ini.

## Rujukan Firebase

- [Web hybrid inference](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)
- [Mode inferensi dan metadata sumber](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options)
- [App Check debug provider untuk web](https://firebase.google.com/docs/app-check/web/debug-provider)
- [Firebase AI Logic pricing](https://firebase.google.com/docs/ai-logic/pricing)
- [Chrome Prompt API dan persyaratan perangkat](https://developer.chrome.com/docs/ai/prompt-api)
