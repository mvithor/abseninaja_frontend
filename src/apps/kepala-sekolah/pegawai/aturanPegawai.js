// Aturan tampilan Kehadiran Pegawai menurut rancangan, dari rekap harian yang sudah dimuat (tanpa panggilan tambahan).
import { barisTampilan, labelStatus } from '../../presensi-pegawai/aturanPresensi.js';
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

export const menitTerlambat = (baris) => (menit(baris) > 0 ? `${menit(baris)} mnt` : '-');

/** Isi "Unduh": baris yang sedang tampil pada daftar, dengan saringannya. */
export function csvPegawai(daftar, tanggal, zona) {
  const isi = [
    barisCsv('Tanggal', tanggal), '',
    barisCsv('Nama', 'Kategori', 'Status', 'Masuk', 'Pulang', 'Terlambat', 'Lokasi dan tanda'),
    ...daftar.map((b) => {
      const t = barisTampilan(b, zona);
      return barisCsv(b.nama, b.kategori, labelStatus(b.status), t.masuk, t.pulang, menitTerlambat(b), [t.lokasi, ...t.tanda].filter(Boolean).join(', ') || null);
    }),
  ];
  return `${isi.join('\r\n')}\r\n`;
}
