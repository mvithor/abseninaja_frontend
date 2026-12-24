// Fungsi murni panel "Nilai dari aplikasi" dan sel terkunci (operasional.MD bagian 45). Diuji dengan `node --test`.
import { labelTp } from '../label.js';
import { tanggalRingkas } from '../kehadiran/kehadiran.js';

/** Panel hanya untuk kelas otomatis, dan hanya bila server memasang sumber nilai aplikasi. */
export const bolehNilaiAplikasi = (kelas, kemampuan) => Boolean(
  kelas?.sumber === 'ABSENIN' && kemampuan?.includes('nilai_aplikasi'),
);

export const kelasLepas = (kelas) => Boolean(kelas?.sambungan?.lepas_pada);

/** Himpunan kosong yang identitasnya tetap, supaya pembanding "data server berubah" tidak terpicu tiap render. */
export const TANPA_KUNCI = Object.freeze(new Set());

/**
 * `sel_terkunci` server menjadi himpunan kunci `siswaId:targetId`, sama dengan kunci isian di grid.
 * @param {'tp'|'proyek'} jenis
 */
export function petaTerkunci(selTerkunci, jenis) {
  const daftar = selTerkunci?.[jenis] ?? [];
  if (daftar.length === 0) return TANPA_KUNCI;
  const hasil = new Set();
  daftar.forEach((x) => (x.siswa_ids ?? []).forEach((siswaId) => hasil.add(`${siswaId}:${x[`${jenis}_id`]}`)));
  return hasil;
}

/** Buang isian pada sel terkunci. `jumlah` 0 berarti `edit` dikembalikan apa adanya. */
export function pisahTerkunci(edit, terkunci) {
  const buang = Object.keys(edit).filter((k) => terkunci.has(k));
  if (buang.length === 0) return { bebas: edit, jumlah: 0 };
  return { bebas: Object.fromEntries(Object.entries(edit).filter(([k]) => !terkunci.has(k))), jumlah: buang.length };
}

/** Kunci sel dari galat 409 TERKUNCI_ABSENIN; indeksnya menunjuk ke potongan permintaan yang ditolak. */
export function kunciDariGalat(error, kolomTarget) {
  return (error?.response?.data?.galat ?? [])
    .map((g) => (typeof g.indeks === 'number' ? error.potonganGagal?.[g.indeks] : null))
    .filter(Boolean)
    .map((s) => `${s.siswa_id}:${s[kolomTarget]}`);
}

export const terkunciAbsenin = (error) => (
  error?.response?.status === 409 && error.response.data?.kode === 'TERKUNCI_ABSENIN'
);

/** `sebagian`: potongan sebelumnya (kiriman lebih dari 1500 sel) sudah tersimpan. */
export const teksDitolakTerkunci = (jumlah, sebagian = false, adaSisa = true) => (
  `${jumlah > 0 ? `${jumlah} sel` : 'Sebagian sel'} berasal dari aplikasi dan terkunci, `
  + `jadi ${sebagian ? 'sisa kiriman belum tersimpan' : 'tidak ada yang tersimpan'}. `
  + `Isian pada sel terkunci tidak dipakai${adaSisa ? '; isian sel lain masih ada di layar. Simpan sekali lagi.' : '.'}`
);

/** Keterangan hasil tempel: berapa masuk, berapa dilewati karena terkunci, berapa di luar tabel. */
export function pesanTempel({ ditempel, dilewati, terpotong }) {
  const teks = [
    `${ditempel} sel ditempel.`,
    dilewati > 0 && `${dilewati} sel dari aplikasi dilewati.`,
    terpotong > 0 && `${terpotong} sel di luar tabel diabaikan.`,
    terpotong === 0 && ditempel > 0 && 'Periksa lalu klik Simpan.',
  ].filter(Boolean).join(' ');
  return { jenis: terpotong > 0 || dilewati > 0 ? 'warning' : 'info', teks };
}

export const teksIsianDibuang = (jumlah) => (
  `${jumlah} isian tidak dipakai karena selnya sekarang diisi dari aplikasi. Isian sel lain tidak berubah.`
);

const JENIS_DITAUTKAN = {
  TP_DITAUTKAN: 'TP ini masih ditautkan',
  LM_DITAUTKAN: 'Lingkup materi ini punya TP yang masih ditautkan',
  PROYEK_DITAUTKAN: 'Proyek ini masih ditautkan',
};

/** Pesan untuk 409 saat menghapus TP, lingkup materi, atau proyek yang masih bertautan; null bila bukan galat itu. */
export function pesanDitautkan(data) {
  const awal = JENIS_DITAUTKAN[data?.kode];
  if (!awal) return null;
  const judul = (data.tautan ?? []).map((t) => (t.judul ? `"${t.judul}"` : 'tanpa judul')).join(', ');
  return `${awal} ke penilaian dari aplikasi${judul ? `: ${judul}` : ''}. `
    + 'Lepaskan dulu tautannya lewat "Atur tautan" di tab Nilai TP, lalu hapus lagi.';
}

export const TEKS_ASAL = Object.freeze({ TUGAS_MAPEL: 'Tugas', PENILAIAN_LANGSUNG: 'Penilaian' });

const TEKS_KATEGORI = Object.freeze({
  HARIAN: 'Harian', PRAKTIK: 'Praktik', TES_LISAN: 'Tes lisan', TES_TERTULIS: 'Tes tertulis', PTS: 'PTS', PAS: 'PAS',
});

export const kunciPenilaian = (p) => `${p.asal}:${p.asal_ref}`;

/** "Tugas · Harian · 21 Des 2026 · 26 murid dinilai" */
export function ringkasPenilaian(p) {
  return [
    TEKS_ASAL[p.asal] ?? p.asal,
    TEKS_KATEGORI[p.kategori] ?? p.kategori,
    p.tanggal ? tanggalRingkas(p.tanggal) : null,
    `${p.jumlah_dinilai ?? 0} murid dinilai`,
  ].filter(Boolean).join(' · ');
}

/** Keterangan tautan satu penilaian. `lm` dan `proyek` dari data kelas, untuk nama TP dan proyek. */
export function teksTautan(tautan, { lm = [], proyek = [] } = {}) {
  if (!tautan) return 'Belum ditautkan';
  const tpPerId = new Map(lm.flatMap((m) => m.tp).map((t) => [t.id, t]));
  const nama = (tautan.tp ?? []).map((x) => (tpPerId.has(x.tp_id) ? labelTp(tpPerId.get(x.tp_id)) : 'TP lain')).join(', ');
  switch (tautan.peran) {
    case 'SUMATIF_TP':
      return `Masuk nilai ${nama}`;
    case 'FORMATIF': {
      if (!tautan.proyek_id) return 'Latihan, tidak masuk nilai TP';
      const p = proyek.find((x) => x.id === tautan.proyek_id);
      return `Latihan, tidak masuk nilai TP; angkanya masuk ke proyek ${p?.nama ? `"${p.nama}"` : 'kelas ini'}`;
    }
    case 'TIDAK_DIHITUNG':
      return 'Nilai TP diisi sendiri di tabel';
    case 'SAS':
      return 'Penilaian akhir semester, dicatat; nilai rapor belum dihitung';
    default:
      return 'Ditautkan';
  }
}

const jumlahkan = (salin, kunci) => kunci.reduce((n, k) => n + (salin?.[k] ?? 0), 0);

const TEKS_DILEWATI = {
  MAKS_NOL: 'skor tidak disalin karena nilai maksimal tugasnya 0',
  MELEBIHI_MAKS: 'skor tidak disalin karena melebihi nilai maksimal',
  DI_LUAR_100: 'skor tidak disalin karena di luar 0 sampai 100',
};
const TEKS_PERINGATAN = {
  SEL_MANUAL_DILEWATI: 'sel berisi isian sendiri dan tidak diganti',
  REMEDIAL_MENAHAN_KOSONG: 'sel punya catatan remedial, jadi tidak dikosongkan',
  SUMBER_DIHAPUS: 'sel dari penilaian yang sudah dihapus tetap berisi dan sekarang bisa diubah',
};

/**
 * Ringkasan hasil penyalinan (`salin` pada jawaban PUT, DELETE, dan segarkan).
 * `berubah`: ada sel yang berubah, jadi data kelas perlu dimuat ulang. `penting`: layak diberitahukan walau tidak diminta.
 */
export function ringkasSalin(salin) {
  const diisi = jumlahkan(salin, ['tp_disimpan', 'proyek_disimpan', 'sas_disimpan']);
  const dikosongkan = jumlahkan(salin, ['tp_dikosongkan', 'proyek_dikosongkan', 'sas_dikosongkan']);
  const dilepas = jumlahkan(salin, ['tp_dilepas', 'proyek_dilepas', 'sas_dilepas']);
  const bagian = [];
  if (diisi) bagian.push(`${diisi} sel diisi dari aplikasi`);
  if (dikosongkan) bagian.push(`${dikosongkan} sel dikosongkan`);
  if (dilepas) bagian.push(`${dilepas} sel tetap berisi dan sekarang bisa diubah`);
  (salin?.dilewati ?? []).forEach((d) => bagian.push(`${d.jumlah} ${TEKS_DILEWATI[d.kode] ?? 'skor tidak disalin'}`));
  (salin?.peringatan ?? []).forEach((p) => {
    if (TEKS_PERINGATAN[p.kode]) bagian.push(`${p.jumlah} ${TEKS_PERINGATAN[p.kode]}`);
  });
  const berubah = diisi + dikosongkan + dilepas + (salin?.remedial_disinkronkan ?? 0) > 0;
  const penting = berubah || (salin?.dilewati?.length ?? 0) > 0
    || (salin?.peringatan ?? []).some((p) => p.kode === 'SUMBER_DIHAPUS');
  return { teks: bagian.length ? `${bagian.join('; ')}.` : 'Tidak ada sel yang berubah.', berubah, penting };
}
