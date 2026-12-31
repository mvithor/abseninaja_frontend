// Aturan tampilan Kehadiran Pegawai menurut rancangan, dari rekap harian yang sudah dimuat (tanpa panggilan tambahan).
import {
  LABEL_TANPA_KETERANGAN, LABEL_TANPA_PULANG, adalahTanpaPulang, barisTampilan, jumlahPositif, labelStatus, labelStatusBaris,
} from '../../presensi-pegawai/aturanPresensi.js';
import { barisCsv } from '../ringkasan/aturanRingkasan.js';

/** `kelas`: petak; `nada`: warna token; `ikon`: nama ikon rancangan. */
export const RUPA_STATUS = Object.freeze({
  HADIR: { kelas: 'hadir', nada: 'hadir', ikon: 'okc' },
  TERLAMBAT: { kelas: 'terlambat', nada: 'terlambat', ikon: 'clock' },
  IZIN: { kelas: 'izin', nada: 'izin', ikon: 'dok' },
  SAKIT: { kelas: 'sakit', nada: 'sakit', ikon: 'plus' },
  BELUM_PRESENSI: { kelas: 'belum', nada: 'alpa', ikon: 'tanya' },
  LIBUR: { kelas: 'libur', nada: 'libur', ikon: 'cal' },
});

const PERINGKAT = ['BELUM_PRESENSI', 'TERLAMBAT', 'IZIN', 'SAKIT', 'HADIR', 'LIBUR'];
const PERINGKAT_PETAK = ['HADIR', 'TERLAMBAT', 'IZIN', 'SAKIT', 'BELUM_PRESENSI', 'LIBUR'];
const KATEGORI = ['Guru', 'Tata Usaha', 'Staf'];
const menit = (b) => (Number.isFinite(b?.terlambat_menit) ? b.terlambat_menit : 0);
const posisi = (daftar, nilai) => { const i = daftar.indexOf(nilai); return i < 0 ? daftar.length : i; };

export const urutPegawai = (daftar) => [...daftar].sort((a, b) => posisi(PERINGKAT, a.status) - posisi(PERINGKAT, b.status) || menit(b) - menit(a));

export function susunPetak(daftar) {
  const nama = [...new Set(daftar.map((b) => b.kategori || 'Lainnya'))].sort((a, b) => posisi(KATEGORI, a) - posisi(KATEGORI, b));
  return nama.map((kategori) => ({
    kategori,
    anggota: daftar.filter((b) => (b.kategori || 'Lainnya') === kategori)
      .sort((a, b) => posisi(PERINGKAT_PETAK, a.status) - posisi(PERINGKAT_PETAK, b.status)),
  }));
}

/** Legenda petak; "Libur" ikut bila ada petaknya, dan menjadi satu-satunya pada hari libur penuh. */
export function hitungPegawai(daftar) {
  const banyak = (kunci) => daftar.filter((b) => b.status === kunci).length;
  const libur = daftar.length > 0 && banyak('LIBUR') === daftar.length;
  const kunciTampil = libur ? ['LIBUR'] : [...PERINGKAT_PETAK.slice(0, 5), ...(banyak('LIBUR') > 0 ? ['LIBUR'] : [])];
  return kunciTampil.map((kunci) => {
    const jumlah = banyak(kunci);
    return { kunci, label: labelStatus(kunci), jumlah, persen: daftar.length ? Math.round((jumlah / daftar.length) * 100) : 0 };
  });
}

/** Terlambat sebanyak ini atau lebih dalam jendela server dihitung "terlambat berulang" (angka rancangan). */
export const AMBANG_TERLAMBAT_BERULANG = 3;
const JENDELA_TERLAMBAT_BAWAAN = 14;
const urutNama = (a, b) => String(a.nama).localeCompare(String(b.nama), 'id');

/** "2 kali tanpa keterangan" dan "1 kali tidak presensi pulang" dari satu butir daftar terlambat; hanya yang lebih dari nol. */
const hitunganTanpa = (p) => [
  [p?.kali_tanpa_keterangan, LABEL_TANPA_KETERANGAN], [p?.kali_tanpa_pulang, LABEL_TANPA_PULANG],
].filter(([kali]) => jumlahPositif(kali)).map(([kali, label]) => `${kali} kali ${label.toLowerCase()}`);

/** Jawaban GET /kehadiran-pegawai/terlambat: pegawai yang terlambat berulang, terbanyak dulu. Bentuk asing: daftar kosong. */
export function susunTerlambat(jawaban) {
  const daftar = Array.isArray(jawaban?.daftar) ? jawaban.daftar : [];
  const hari = Number.isFinite(jawaban?.hari) ? jawaban.hari : JENDELA_TERLAMBAT_BAWAAN;
  return daftar
    .filter((p) => p && Number.isFinite(p.kali_terlambat) && p.kali_terlambat >= AMBANG_TERLAMBAT_BERULANG)
    .map((p) => ({
      pegawai_id: p.pegawai_id, nama: p.nama, jabatan: p.jabatan ?? null, kali: p.kali_terlambat,
      teks: [`Terlambat ${p.kali_terlambat} kali dalam ${hari} hari`, ...hitunganTanpa(p)].join(', '),
    }))
    .sort((a, b) => b.kali - a.kali || urutNama(a, b));
}

/**
 * Baris "Perlu perhatian": belum presensi (urut nama), lalu terlambat berulang. `baris` = yang dibutuhkan untuk membuka riwayat
 * pegawai itu: baris rekap tanggal ini bila ada, selain itu `{ pegawai_id, nama, jabatan }` dari jawaban terlambat.
 * `jawaban` (utuh) hanya menambah hitungan tanpa keterangan dan tidak presensi pulang pada baris belum presensi; siapa yang
 * masuk daftar tidak berubah.
 */
export function susunPerhatian(rekap, terlambat, jawaban) {
  const hari = Number.isFinite(jawaban?.hari) ? jawaban.hari : JENDELA_TERLAMBAT_BAWAAN;
  const rincian = new Map((Array.isArray(jawaban?.daftar) ? jawaban.daftar : []).map((p) => [p?.pegawai_id, p]));
  const teksBelum = (b) => {
    const tambahan = hitunganTanpa(rincian.get(b.pegawai_id));
    return tambahan.length ? `${[labelStatusBaris(b), ...tambahan].join(', ')} dalam ${hari} hari` : labelStatusBaris(b);
  };
  const belum = (Array.isArray(rekap) ? rekap : []).filter((b) => b.status === 'BELUM_PRESENSI').sort(urutNama)
    .map((b) => ({ pegawai_id: b.pegawai_id, nama: b.nama, jenis: 'belum', teks: teksBelum(b), baris: b }));
  const peta = new Map((Array.isArray(rekap) ? rekap : []).map((b) => [b.pegawai_id, b]));
  const lambat = (Array.isArray(terlambat) ? terlambat : [])
    .map((t) => ({ pegawai_id: t.pegawai_id, nama: t.nama, jenis: 'terlambat', teks: t.teks, baris: peta.get(t.pegawai_id) ?? { pegawai_id: t.pegawai_id, nama: t.nama, jabatan: t.jabatan ?? null } }));
  return [...belum, ...lambat];
}

export const menitTerlambat = (baris) => (menit(baris) > 0 ? `${menit(baris)} mnt` : '-');

/** Isi "Unduh": baris yang sedang tampil pada daftar, dengan saringannya. */
export function csvPegawai(daftar, tanggal, zona) {
  const isi = [
    barisCsv('Tanggal', tanggal), '',
    barisCsv('Nama', 'Kategori', 'Status', 'Masuk', 'Pulang', 'Terlambat', 'Lokasi dan tanda'),
    ...daftar.map((b) => {
      const t = barisTampilan(b, zona);
      const status = `${labelStatusBaris(b) ?? '-'}${adalahTanpaPulang(b) ? ` (${LABEL_TANPA_PULANG})` : ''}`;
      return barisCsv(b.nama, b.kategori, status, t.masuk, t.pulang, menitTerlambat(b), [t.lokasi, ...t.tanda].filter(Boolean).join(', ') || null);
    }),
  ];
  return `${isi.join('\r\n')}\r\n`;
}
