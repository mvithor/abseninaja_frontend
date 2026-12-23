// Pembentukan data halaman Ekskul dari `/ekskul-anak` (ekskul tiap anak) dan `/ekskul-anak/list-ekskul-sekolah` (katalog).
import { formatJam, rentangJam, urai } from '../../../components/wali-mobile/mobileConfig.js';
import { label } from '../prestasi/dataPrestasi.js';

export const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

const hari = (j) => j.hari || j.nama_hari || '';

export const jamJadwal = (j) => (j.jam ? formatJam(j.jam) : rentangJam(j.jam_mulai, j.jam_selesai));

export const hariJadwal = (jadwal = []) => [...new Set(jadwal.map(hari).filter(Boolean))];

/** "Rabu dan Sabtu"; tiga hari atau lebih dipisah koma. */
export const teksHari = (jadwal) => {
  const h = hariJadwal(jadwal);
  if (!h.length) return 'Jadwal belum diatur';
  return h.length === 2 ? h.join(' dan ') : h.join(', ');
};

export const teksJadwal = (jadwal = []) =>
  jadwal.length ? jadwal.map((j) => [hari(j), jamJadwal(j)].filter(Boolean).join(', ')).join(' · ') : 'Jadwal belum diatur';

/** Teks jadwal di kartu yang diikuti: hari latihan yang jatuh hari ini disebut lebih dulu. */
export const teksLatihan = (jadwal = [], hariSekarang = '') => {
  const kini = jadwal.find((j) => hari(j) === hariSekarang);
  if (!kini) return teksJadwal(jadwal);
  const mulai = formatJam(kini.jam || kini.jam_mulai);
  return ['Latihan hari ini', mulai].filter(Boolean).join(', ');
};

export const barisJadwal = (jadwal = []) => jadwal.map((j) => ({ hari: hari(j), jam: jamJadwal(j) }));

const NADA = ['m', 'h', 'a', 'c'];

/** Warna sampul tetap per ekskul (rancangan memberi warna berbeda; server tidak menyimpannya). */
export const nadaEkskul = (id) => NADA[[...String(id || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % NADA.length];

export const saringKatalog = (daftar = [], { cari = '', hariIni = '' } = {}) => {
  const kata = cari.trim().toLowerCase();
  return daftar.filter(
    (e) =>
      (!hariIni || hariJadwal(e.jadwal).includes(hariIni)) &&
      (!kata || [e.nama_ekskul, e.deskripsi, ...(e.pembina || [])].filter(Boolean).join(' ').toLowerCase().includes(kata)),
  );
};

export const jumlahPerHari = (daftar = []) => Object.fromEntries(HARI.map((h) => [h, daftar.filter((e) => hariJadwal(e.jadwal).includes(h)).length]));

/** Prestasi per tahun, terbaru dulu. Yang tanpa tanggal dikumpulkan di akhir. */
export const prestasiPerTahun = (daftar = []) => {
  const urut = [...daftar].sort((a, b) => String(b.tanggal || '').localeCompare(String(a.tanggal || '')));
  const grup = new Map();
  urut.forEach((p) => {
    const tahun = urai(p.tanggal)?.y || 'Tanpa tanggal';
    if (!grup.has(tahun)) grup.set(tahun, []);
    grup.get(tahun).push(p);
  });
  return [...grup.entries()].sort(([a], [b]) => (a === 'Tanpa tanggal') - (b === 'Tanpa tanggal'));
};

/** Ikon dan warna menurut peringkat: piala juara 1, medali juara 2 dan 3, pita lainnya. */
export const medali = (peringkat) => {
  const teks = label(peringkat);
  const n = /^juara ([123])$/i.exec(teks)?.[1];
  if (n === '1' || /^juara umum$/i.test(teks)) return { kelas: 'm1', ikon: 'piala' };
  if (n) return { kelas: `m${n}`, ikon: 'medali' };
  return { kelas: 'm0', ikon: 'pita' };
};

/**
 * Katalog dan semester di server diambil dari sekolah anak PERTAMA. Untuk anak di sekolah lain, data ekskulnya tidak bisa
 * dipercaya dan katalognya bukan milik sekolahnya.
 */
export const bedaSekolah = (anak, daftar) => Boolean(anak && daftar[0] && anak.siswa.sekolah !== daftar[0].siswa.sekolah);
