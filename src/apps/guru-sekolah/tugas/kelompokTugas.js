// Satu tugas satu kartu: `GET /guru/tugas-mapel` memberi satu baris per kelas tanpa pengenal kelompok, jadi baris yang
// sama digabung HANYA untuk tampilan. Tiap tindakan tetap memakai id tugas kelasnya.
import { hariIniDiZona, selisihHari } from '../../agenda-akademik/aturanAgenda.js';
import { tanggalPanjang } from '../dasbor/ringkasDasbor.js';

export const LIMIT_TUGAS = 50;

/** Semua halaman daftar, berurutan (bukan serentak) supaya batas laju bersama tidak habis sekaligus. */
export async function muatSemuaTugas(api) {
  const semua = new Map();
  let total = 0;
  let page = 0;
  do {
    page += 1;
    const jawaban = await api.daftarTugas({ page, limit: LIMIT_TUGAS });
    const baris = jawaban?.data ?? [];
    baris.forEach((t) => semua.set(t.id, t));
    total = baris.length ? jawaban?.meta?.total ?? semua.size : 0;
  } while (page * LIMIT_TUGAS < total);
  return [...semua.values()];
}

/** Sudah mengumpulkan tetapi belum dinilai. Perkiraan: server ikut menghitung nilai murid yang tidak mengumpulkan. */
export const perluBaris = (t) => Math.max(0, (t.metrics?.submissions_submitted ?? 0) - (t.metrics?.submissions_graded ?? 0));

const kunciGabung = (t) => (t.target_mode === 'SELECTED' ? `satu:${t.id}` : JSON.stringify([
  t.jadwal?.mata_pelajaran_id ?? t.jadwal?.mata_pelajaran ?? '', t.judul, t.kategori_tugas ?? '', t.due_at ?? '', t.max_score ?? null,
  t.submission_mode ?? '', t.target_mode ?? 'FULL_CLASS', t.status,
]));

const namaKelas = (t) => t.jadwal?.kelas ?? '';
const jumlah = (baris, ambil) => baris.reduce((n, t) => n + ambil(t), 0);

export function gabungTugas(rows = []) {
  const peta = new Map();
  rows.forEach((t) => {
    const dasar = kunciGabung(t);
    // Dua baris untuk kelas yang sama adalah dua tugas, walau isinya sama.
    let kunci = dasar;
    for (let n = 2; peta.get(kunci)?.some((x) => x.offering_id === t.offering_id); n += 1) kunci = `${dasar}#${n}`;
    if (!peta.has(kunci)) peta.set(kunci, []);
    peta.get(kunci).push(t);
  });
  return [...peta.values()].map((baris) => {
    const urut = [...baris].sort((a, b) => namaKelas(a).localeCompare(namaKelas(b), 'id', { numeric: true }));
    const t = urut[0];
    return {
      id: t.id,
      baris: urut,
      judul: t.judul,
      mapel: t.jadwal?.mata_pelajaran ?? '',
      kategori: t.kategori_tugas,
      status: t.status,
      due_at: t.due_at ?? null,
      mode: t.submission_mode,
      sasaranMurid: t.target_mode === 'SELECTED',
      sudah: jumlah(urut, (x) => x.metrics?.submissions_submitted ?? 0),
      dinilai: jumlah(urut, (x) => x.metrics?.submissions_graded ?? 0),
      perlu: jumlah(urut, perluBaris),
    };
  });
}

/** Kelompok yang memuat satu id tugas kelas; `null` bila daftar belum ada atau tugasnya tidak di dalamnya. */
export const grupDari = (grup, id) => grup.find((g) => g.baris.some((t) => t.id === id)) ?? null;

/** Kelas yang dibuka lebih dulu: yang masih menunggu dinilai, selain itu yang pertama. */
export const barisUtama = (g) => g.baris.find((t) => perluBaris(t) > 0) ?? g.baris[0];

export const KELOMPOK = Object.freeze([['perlu', 'Perlu dinilai'], ['jalan', 'Berjalan'], ['selesai', 'Selesai'], ['draf', 'Draf dan arsip']]);

/** Selisih hari dari hari ini ke tenggat menurut zona sekolah; `null` bila tanpa tenggat. */
export const sisaHari = (dueAt, hariIni, zona) => (dueAt ? selisihHari(hariIni, hariIniDiZona(zona, new Date(dueAt))) : null);

export function kelompokDari(g, hariIni, zona) {
  if (g.status !== 'PUBLISHED') return 'draf';
  if (g.perlu > 0) return 'perlu';
  const sisa = sisaHari(g.due_at, hariIni, zona);
  return sisa === null || sisa >= 0 ? 'jalan' : 'selesai';
}

const URUT_STATUS = { PUBLISHED: 0, DRAFT: 1, ARCHIVED: 2 };

export const urutkanTugas = (grup) => [...grup].sort((a, b) => URUT_STATUS[a.status] - URUT_STATUS[b.status]
  || (b.perlu > 0) - (a.perlu > 0)
  || String(a.due_at ?? '9999').localeCompare(String(b.due_at ?? '9999')));

export const teksSisa = (n) => {
  if (n === null) return '';
  if (n > 1) return `${n} hari lagi`;
  if (n === 1) return 'Besok';
  return n === 0 ? 'Hari ini' : `Lewat ${-n} hari`;
};

/** "Senin, 25 Januari" (tanpa tahun) menurut zona sekolah. */
export const hariTanggal = (iso, zona) => (iso ? tanggalPanjang(hariIniDiZona(zona, new Date(iso))).replace(/ \d{4}$/, '') : '');
