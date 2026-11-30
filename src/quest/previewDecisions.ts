import type { AppLanguage } from '../types';

export function previewDecisions(language: AppLanguage) {
  const copy = (en: string, id: string) => language === 'id' ? id : en;
  return [
    {
      id: 'preview-cafe-menu-photos',
      title: copy('Lead with a before-and-after menu photo', 'Awali penawaran dengan foto menu sebelum dan sesudah'),
      test: copy('Menu photography for cafés in Taman Kencana', 'Jasa foto menu untuk kafe di Taman Kencana'),
      detail: copy('Of 100 café owners in each group, 14 requested a quote after seeing the photos, compared with 8 who saw a text offer. The 6-point gain met the 5-point target.',
        'Dari 100 pemilik kafe per kelompok, 14 meminta penawaran setelah melihat foto, dibandingkan 8 yang melihat penawaran teks. Kenaikan 6 poin melewati target 5 poin.'),
      next: copy('Offer the same package to five interested cafés and count paid bookings.', 'Tawarkan paket yang sama ke lima kafe yang tertarik, lalu catat pemesanan berbayar.'),
    },
    {
      id: 'preview-breakfast-pickup',
      title: copy('Keep breakfast pickup at one location', 'Pertahankan satu titik pengambilan sarapan'),
      test: copy('Breakfast preorders in Baranangsiang', 'Prapesan sarapan di Baranangsiang'),
      detail: copy('Only 8 of 30 people at the proposed second stop prepaid. The minimum was 15 orders to cover the extra delivery.',
        'Hanya 8 dari 30 orang di calon titik kedua yang membayar di muka. Biaya pengantaran tambahan memerlukan minimal 15 pesanan.'),
      next: copy('Try a later pickup window at the existing stop before adding another route.', 'Uji jam pengambilan yang lebih siang di titik awal sebelum menambah rute.'),
    },
  ];
}
