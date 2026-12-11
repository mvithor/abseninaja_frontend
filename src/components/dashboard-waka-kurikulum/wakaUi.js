import { campurPutih } from 'src/components/pemetaan-siswa/pemetaanConfig';

// Warna status dokumen untuk grafik dashboard Waka Kurikulum. Semua ≥ 3:1 terhadap putih (elemen grafik);
// mode gelap dicampur putih 28%. Warna bukan satu-satunya penanda: tiap segmen punya label & angka.
export const SEGMEN_STATUS = [
  { kode: 'disetujui', label: 'Disetujui', dasar: '#2F9E44' },
  { kode: 'menunggu_validasi', label: 'Menunggu validasi', dasar: '#DC7000' },
  { kode: 'perlu_revisi', label: 'Perlu revisi', dasar: '#C2255C' },
  { kode: 'belum_unggah', label: 'Belum diunggah', dasar: '#7B889C' },
];

export const warnaStatus = (dasar, mode = 'light') => (mode === 'dark' ? campurPutih(dasar, 0.28) : dasar);

export const persen = (bagian, total) => (total ? Math.round((bagian / total) * 100) : 0);

/** Dokumen yang sudah diunggah (apa pun statusnya) = total − belum diunggah. Sama dengan definisi kelengkapan server. */
export const terunggah = (r) => (r?.total || 0) - (r?.belum_unggah || 0);

