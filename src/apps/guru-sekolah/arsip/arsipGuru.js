// Model satu daftar Arsip guru (rancangan guru.html, halaman Arsip): rekap kelas, rekap ekskul, dan perangkat ajar
// disatukan menjadi "unit", disaring, lalu dikelompokkan per semester. Aturan murni, tanpa impor store atau env.
// Backend rekap hanya memberi `tersedia` per jenis: ukuran dan tanggal diperbarui tidak ada, jadi tidak dimodelkan.
import { JENIS_REKAP, kunciUnduhRekap, SUMBER_MAPEL } from './arsipRekap.js';
import { JENIS_EKSKUL, SUMBER_EKSKUL_GURU } from './arsipEkskul.js';
import { uraiArsipPerangkat } from './arsipPerangkat.js';

export const PENYARING_JENIS = Object.freeze([
  ['semua', 'Semua'], ['kelas', 'Rekap kelas'], ['ekskul', 'Rekap ekskul'], ['pa', 'Perangkat ajar'],
]);
export const PENYARING_SEMESTER = Object.freeze([['semua', 'Semua semester'], ['genap', 'Genap'], ['ganjil', 'Ganjil']]);

// Urutan di dalam satu semester dan urutan semester (Genap di atas) mengikuti rancangan.
const URUTAN_JENIS = { kelas: 0, ekskul: 1, pa: 2 };
const URUTAN_SEMESTER = { genap: 0, ganjil: 1, lain: 2 };

const larik = (nilai) => (Array.isArray(nilai) ? nilai.filter((x) => x && typeof x === 'object') : []);
const labelSemester = (sm) => (sm === 'genap' ? 'Genap' : 'Ganjil');
const jenisSemester = (nilai) => {
  if (nilai === 'genap' || nilai === 'ganjil') return nilai;
  const t = String(nilai ?? '').toLowerCase();
  if (t.includes('genap')) return 'genap';
  if (t.includes('ganjil')) return 'ganjil';
  return 'lain';
};

const unitBerkas = ({ kunci, g, sm, smId, jenis, siapa, tersedia, butir }) => {
  const ok = tersedia?.[jenis.kunci] === true;
  return {
    t: 'f',
    kunci,
    g,
    c: jenis.kunci,
    sm,
    smId: smId ?? sm,
    ok,
    judul: `Rekap ${jenis.label}`,
    siapa,
    ...(ok ? {} : { alasan: `Belum ada data ${jenis.label.toLowerCase()}` }),
    butir,
  };
};

const unitRekap = (butir) => JENIS_REKAP.map((jenis) => unitBerkas({
  kunci: kunciUnduhRekap(butir.offering_id, jenis.kunci),
  g: 'kelas',
  sm: jenisSemester(butir.semester),
  smId: butir.semester_ajaran_id,
  jenis,
  siapa: [butir.nama_mapel, butir.nama_kelas].filter(Boolean).join(' '),
  tersedia: butir.tersedia,
  butir,
}));

const unitEkskul = (butir) => JENIS_EKSKUL.map((jenis) => unitBerkas({
  kunci: `ekskul:${butir.ekskul_id}:${butir.semester_ajaran_id}:${jenis.kunci}`,
  g: 'ekskul',
  sm: jenisSemester(butir.semester),
  smId: butir.semester_ajaran_id,
  jenis,
  siapa: `Ekskul ${butir.nama_ekskul}`,
  tersedia: butir.tersedia,
  butir,
}));

function paketPerangkat(dokumen) {
  const paket = new Map();
  larik(dokumen).forEach((d) => {
    const smId = d.semester?.id ?? d.semester?.label ?? null;
    const kunci = `pa:${smId}:${d.mapel}:${d.kelas}`;
    if (!paket.has(kunci)) {
      paket.set(kunci, {
        t: 'p',
        kunci,
        g: 'pa',
        sm: jenisSemester(d.semester?.label),
        smId,
        smLabel: d.semester?.label ?? null,
        ok: true,
        judul: 'Perangkat ajar',
        siapa: [d.mapel, d.kelas].filter((x) => x && x !== '-').join(' '),
        dokumen: [],
        jumlahWord: 0,
      });
    }
    const p = paket.get(kunci);
    p.dokumen.push(d);
    if (d.word) p.jumlahWord += 1;
  });
  return [...paket.values()];
}

/**
 * @param {{ rekap?: object[], ekskul?: object[], perangkat?: object[] }} masukan butir rekap, butir ekskul, dan dokumen
 *   perangkat ajar yang sudah diurai (`uraiArsipPerangkat().dokumen`)
 * @returns {object[]} unit berkas (`t: 'f'`) dan paket perangkat ajar (`t: 'p'`), urutan server dipertahankan
 */
export function susunUnit({ rekap, ekskul, perangkat } = {}) {
  return [
    ...larik(rekap).flatMap(unitRekap),
    ...larik(ekskul).flatMap(unitEkskul),
    ...paketPerangkat(perangkat),
  ];
}

/** Jumlah unit yang tersedia per penyaring jenis (angka di segmen). */
export function hitungJenis(unit) {
  const hasil = { semua: 0, kelas: 0, ekskul: 0, pa: 0 };
  unit.filter((u) => u.ok).forEach((u) => { hasil.semua += 1; hasil[u.g] += 1; });
  return hasil;
}

/** "Matematika X RPL 1 · 6 dari 8 dokumen · 3 dengan Word"; tanpa jumlah jenis: "6 dokumen". */
export const ringkasPaket = (paket, jumlahJenis) => [
  paket.siapa,
  jumlahJenis ? `${paket.dokumen.length} dari ${jumlahJenis} dokumen` : `${paket.dokumen.length} dokumen`,
  paket.jumlahWord ? `${paket.jumlahWord} dengan Word` : null,
].filter(Boolean).join(' · ');

export const cacahBelumTersedia = (unit) => unit.filter((u) => !u.ok).length;

const teksCari = (u) => (u.t === 'p'
  ? `perangkat ajar ${u.siapa} ${u.dokumen.map((d) => d.jenis).join(' ')}`
  : `${u.judul} ${u.siapa}`).toLowerCase();

export function saringUnit(unit, { f = 'semua', sm = 'semua', q = '' } = {}) {
  const kata = q.trim().toLowerCase();
  return unit.filter((u) => (f === 'semua' || u.g === f)
    && (sm === 'semua' || u.sm === sm)
    && (!kata || teksCari(u).includes(kata)));
}

/**
 * Kelompok per semester: Genap di atas, tiap kelompok berurutan rekap kelas, rekap ekskul, perangkat ajar.
 * `belum` (unit tanpa data) hanya terisi bila `tampilBelum`. Kelompok tanpa baris sama sekali dilewati.
 */
export function kelompokSemester(unit, { namaTahun, tampilBelum }) {
  const kelompok = new Map();
  unit.forEach((u) => {
    if (!kelompok.has(u.smId)) kelompok.set(u.smId, { id: u.smId, sm: u.sm, label: u.smLabel ?? null, baris: [], belum: [] });
    const k = kelompok.get(u.smId);
    if (u.smLabel && !k.label) k.label = u.smLabel;
    (u.ok ? k.baris : k.belum).push(u);
  });
  return [...kelompok.values()]
    .map((k) => ({
      id: k.id,
      sm: k.sm,
      judul: k.sm === 'lain' ? (k.label ?? 'Semester lain') : `Semester ${labelSemester(k.sm)} ${namaTahun}`,
      tersedia: k.baris.length,
      baris: k.baris.map((u, i) => [u, i]).sort(([a, i], [b, j]) => URUTAN_JENIS[a.g] - URUTAN_JENIS[b.g] || i - j).map(([u]) => u),
      belum: tampilBelum ? k.belum : [],
    }))
    .filter((k) => k.baris.length || k.belum.length)
    .sort((a, b) => URUTAN_SEMESTER[a.sm] - URUTAN_SEMESTER[b.sm]);
}

const objek = (nilai) => (nilai && typeof nilai === 'object' && !Array.isArray(nilai) ? nilai : null);
const idTeks = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

/**
 * Jawaban satu sumber (`rekap`, `ekskul`, `perangkat`) menjadi `{ tahun, dipilih, butir }`. Rekap dan ekskul memakai
 * `tahun_ajaran`, `tahun_ajaran_dipilih`, `data` di akar; perangkat ajar memakai `data.tahun_ajaran`, `data.dipilih`,
 * `data.dokumen`. `tahun` tetap mentah: bentuknya disatukan `gabungTahun`.
 */
export function uraiJawabanArsip(jenis, badan) {
  const akar = objek(badan);
  if (jenis === 'perangkat') {
    const isi = objek(akar?.data);
    const urai = uraiArsipPerangkat(badan);
    return { tahun: Array.isArray(isi?.tahun_ajaran) ? isi.tahun_ajaran : [], dipilih: urai.dipilih, butir: urai.dokumen };
  }
  return {
    tahun: Array.isArray(akar?.tahun_ajaran) ? akar.tahun_ajaran : [],
    dipilih: idTeks(akar?.tahun_ajaran_dipilih),
    butir: Array.isArray(akar?.data) ? akar.data : [],
  };
}

/**
 * Argumen `unduh` milik `useUnduhArsip` untuk satu unit rekap tersedia. `kunci` sama dengan `unit.kunci`: itu kunci
 * pembatas unduhan (satu berjalan per akun), jadi baris yang sedang mengunduh dikenali dari kunci unitnya.
 */
export function parameterUnduh(unit) {
  const sumber = unit.g === 'ekskul' ? SUMBER_EKSKUL_GURU : SUMBER_MAPEL;
  const { butir, c: jenis } = unit;
  return {
    kunci: sumber.kunciUnduh(butir, jenis),
    asal: unit.kunci,
    judul: sumber.judulUnduh(jenis, butir),
    jalur: sumber.jalurUnduh(butir, jenis),
    namaCadangan: sumber.namaCadangan(jenis, butir),
    saranHilang: sumber.saranHilang,
  };
}
