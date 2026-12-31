// Guru & Staf portal orang tua: menggabungkan empat daftar direktori sekolah menjadi satu baris per orang, lalu menyaringnya.
// Bentuk respons: /api/v1/mobile/wali-siswa/guru-staff/{guru,wali-kelas,staff,struktural} dan jadwal-mapel-anak.
import { jamTitik } from '../dasbor/dataBeranda.js';

const daftar = (v) => (Array.isArray(v) ? v : []);
const teks = (v) => (typeof v === 'string' && v.trim() && v.trim() !== '-' ? v.trim() : '');

/** Nama tanpa sapaan di depan dan gelar di belakang, untuk urutan dan inisial. */
export const namaInti = (nama) => String(nama || '').replace(/^(Bu|Pak|Ibu|Bapak|Drs\.|Dra\.)\s+/i, '').split(',')[0].trim();

export const inisialOrang = (nama) => namaInti(nama).split(/\s+/).filter(Boolean).slice(0, 2).map((k) => k[0]).join('').toUpperCase() || '?';

/** Warna hanya pembeda orang, tidak membawa arti; tetap untuk orang yang sama di semua saringan. */
export const nada = (id) => ['m', 'h', 'a', 'c'][[...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % 4];

/** Satu baris per orang: `wk` kelas yang diwalikan, `ajar` pasangan mapel dan kelas, `pim` dan `staf` jabatan. */
export const susunOrang = ({ guru, waliKelas, staff, struktural }) => {
  const peta = new Map();
  const ambil = (kunci, isi) => {
    if (!peta.has(kunci)) peta.set(kunci, { id: kunci, nama: teks(isi.nama) || '-', url: isi.url_profil || null, wk: [], ajar: [], pim: '', staf: '' });
    const o = peta.get(kunci);
    o.url = o.url || isi.url_profil || null;
    return o;
  };
  const kunci = (x, cadangan) => String(x.pegawai_id ?? cadangan);
  daftar(waliKelas?.groups).forEach((g) => daftar(g.items).forEach((x) => {
    const o = ambil(kunci(x, `wk-${x.wali_kelas_id}`), x);
    if (teks(x.kelas) && !o.wk.includes(x.kelas)) o.wk.push(x.kelas);
  }));
  daftar(guru?.groups).forEach((g) => daftar(g.items).forEach((x) => {
    const o = ambil(kunci(x, `gmp-${x.guru_mata_pelajaran_id}`), x);
    if (teks(x.mapel) && !o.ajar.some(([m, k]) => m === x.mapel && k === x.kelas)) o.ajar.push([x.mapel, x.kelas]);
  }));
  const pimpinan = [struktural?.kepala_sekolah, ...daftar(struktural?.waka)].filter((x) => x && teks(x.nama));
  pimpinan.forEach((x, i) => { ambil(kunci(x, `pim-${i}`), x).pim = teks(x.jabatan) || 'Pimpinan sekolah'; });
  daftar(staff?.items).forEach((x, i) => { ambil(kunci(x, `staf-${i}`), x).staf = teks(x.jabatan) || 'Staf'; });
  return [...peta.values()];
};

const unik = (a) => [...new Set(a)];
export const mapelSemua = (o) => unik(o.ajar.map(([m]) => m));
export const mapelDiKelas = (o, kelas) => unik(o.ajar.filter(([, k]) => k === kelas).map(([m]) => m));

export const peran = (o) => [o.pim, o.staf, ...o.wk.map((k) => `Wali kelas ${k}`), mapelSemua(o).join(', ')].filter(Boolean);

const cocok = (o, q) => !q || `${o.nama} ${peran(o).join(' ')} ${o.ajar.map(([, k]) => k).join(' ')}`.toLowerCase().includes(q);
const urutNama = (a, b) => namaInti(a.nama).localeCompare(namaInti(b.nama), 'id');

export const waliKelasAnak = (orang, kelas) => (kelas ? orang.find((o) => o.wk.includes(kelas)) || null : null);

/** Saringan `anak` (guru di kelas anak), `guru`, `wali-kelas`, `staff`, `struktural`. */
export const saringOrang = (orang, saring, { kelas, q = '' } = {}) => {
  const hasil = orang.filter((o) => cocok(o, q.trim().toLowerCase()));
  if (saring === 'guru') return hasil.filter((o) => o.ajar.length || o.wk.length).sort(urutNama);
  if (saring === 'wali-kelas') return hasil.filter((o) => o.wk.length).sort((a, b) => a.wk[0].localeCompare(b.wk[0], 'id', { numeric: true }));
  if (saring === 'staff') return hasil.filter((o) => o.staf);
  if (saring === 'struktural') return hasil.filter((o) => o.pim);
  return hasil
    .filter((o) => kelas && (o.wk.includes(kelas) || o.ajar.some(([, k]) => k === kelas)))
    .sort((a, b) => b.wk.includes(kelas) - a.wk.includes(kelas) || urutNama(a, b));
};

/** Jam pelajaran anak hari ini bersama orang ini (dari jadwal-mapel-anak). Slot yang gurunya sedang izin tidak dihitung. */
export const jamHariIni = (jadwalAnak, orang) => daftar(jadwalAnak?.jadwal)
  .filter((j) => String(j.kategori).toUpperCase() === 'KBM' && !j.blocked_by_perizinan && String(j.guru_pegawai_id) === orang.id)
  .map((j) => ({ mulai: jamTitik(j.jam_mulai), selesai: jamTitik(j.jam_selesai), mapel: teks(j.mata_pelajaran) }))
  .filter((j) => j.mulai)
  .sort((a, b) => a.mulai.localeCompare(b.mulai));

/**
 * Jam mengajar seminggu orang ini di kelas anak, dari jadwal-lengkap/all-jadwal per hari. Jawaban milik anak lain (server
 * lama mengabaikan `siswa_id`) tidak dipakai.
 */
export const jamMingguan = (jawaban, anakId, orang) => daftar(jawaban)
  .filter((r) => r?.siswa?.id === anakId)
  .map((r) => ({
    hari: teks(r.meta?.selected_hari),
    jam: daftar(r.data)
      .filter((j) => !j.blocked_by_perizinan && String(j.guru_pegawai_id) === orang.id)
      .map((j) => ({ mulai: jamTitik(j.jam_mulai), selesai: jamTitik(j.jam_selesai), mapel: teks(j.nama_mapel) }))
      .filter((j) => j.mulai)
      .sort((a, b) => a.mulai.localeCompare(b.mulai)),
  }))
  .filter((h) => h.hari && h.jam.length);
