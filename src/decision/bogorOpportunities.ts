import type { AppLanguage } from '../types';
import type { DecisionReply } from './chatRuntime';

export const bogorAreas = [
  { name: 'Suryakencana', lat: -6.6070, lon: 106.8000 },
  { name: 'Taman Kencana', lat: -6.5916, lon: 106.8034 },
  { name: 'Baranangsiang', lat: -6.6045, lon: 106.8064 },
  { name: 'Stasiun Bogor', lat: -6.5945, lon: 106.7903 },
] as const;

export const bogorHypotheses = {
  id: [
    ['Paket konten untuk warung', 'Tawarkan foto menu dan satu video singkat. Penjual bisa melihat contoh hasilnya sebelum memesan.', 'Hubungi 10 penjual dan tawarkan satu paket berbayar.', 'Penjual sudah puas dengan foto sendiri atau harga paket terlalu tinggi.', 'Lanjut jika minimal 3 dari 10 bersedia membayar (30%). Jika kurang, ubah penawaran sebelum menambah modal.', 'Kerjakan satu pesanan dan ukur waktu produksi serta biaya.'],
    ['Jasa foto menu untuk kafe', 'Jual sesi foto satu jam untuk kafe yang sering mengganti menu.', 'Tunjukkan portofolio singkat ke 5 pengelola kafe.', 'Menu jarang berganti sehingga kebutuhan berulang bisa rendah.', 'Lanjut jika minimal 2 dari 5 memesan sesi uji coba.', 'Uji paket berlangganan setelah sesi pertama.'],
    ['Sarapan dengan prapesan', 'Tawarkan pengambilan cepat untuk pelanggan yang berangkat pagi.', 'Buka prapesan untuk satu menu selama dua pagi.', 'Permintaan bisa tidak stabil dan makanan tersisa menambah biaya.', 'Lanjut jika 8 dari 10 porsi yang tersedia terjual pada kedua hari.', 'Hitung margin per porsi sebelum menambah menu.'],
    ['Paket hadiah ambil di stasiun', 'Uji paket camilan siap ambil untuk orang yang ingin membawa oleh-oleh.', 'Tanya 10 calon pembeli tentang minat dan titik pengambilan.', 'Lokasi pengambilan bisa kurang nyaman bagi pengguna.', 'Lanjut jika minimal 3 orang bersedia memesan dengan waktu ambil yang jelas.', 'Coba satu jadwal pengambilan dengan mitra setempat.'],
  ],
  en: [
    ['Content packages for food stalls', 'Offer menu photos and one short video. Sellers can see an example before ordering.', 'Contact 10 sellers and offer one paid package.', 'Sellers may be happy with their own photos or find the package too expensive.', 'Continue if at least 3 of 10 agree to pay (30%). Revise the offer before spending more if fewer agree.', 'Fulfil one order and track production time and cost.'],
    ['Menu photography for cafés', 'Offer a one-hour shoot to cafés that often change their menu.', 'Show a short portfolio to 5 café managers.', 'Infrequent menu changes could limit repeat demand.', 'Continue if at least 2 of the 5 book a trial.', 'Test a recurring package after the first shoot.'],
    ['Breakfast preorders', 'Offer quick pickup for people heading out in the morning.', 'Take preorders for one item on two mornings.', 'Demand could vary and unsold food adds cost.', 'Continue if 8 of 10 available portions sell on both days.', 'Check the margin per portion before expanding the menu.'],
    ['Station pickup gift packs', 'Test ready-to-pick-up snack packs for people buying a gift.', 'Ask 10 prospective buyers about the bundle and pickup point.', 'The pickup point may be inconvenient for customers.', 'Continue if at least 3 people are willing to order for a specific pickup time.', 'Trial one pickup slot with a local partner.'],
  ],
};

export function bogorReply(language: AppLanguage): Pick<DecisionReply, 'panel' | 'text' | 'options' | 'recommendation'> {
  return {
    panel: 'opportunities',
    recommendation: 0,
    text: language === 'id'
      ? 'Mulai dari paket konten untuk warung di Suryakencana. Kamu bisa menguji kemauan bayar ke 10 penjual sebelum keluar modal produksi. Empat opsi ini adalah hipotesis. Ambang 30% adalah aturan uji coba. Peluang gagal baru bisa dinilai setelah ada hasil.'
      : 'Start with content packages for food stalls in Suryakencana. You can test willingness to pay with 10 sellers before spending on production. The four options are hypotheses. The 30% threshold is a test rule. Failure odds remain unknown until you collect evidence.',
    options: bogorHypotheses[language].map(([title, detail, action, risk, testRule, followup], index) => ({
      title, detail, action, risk, testRule, followup, location: bogorAreas[index].name,
    })),
  };
}
