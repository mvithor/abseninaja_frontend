// Aturan murni daftar menu Penilaian: tiga tab, urutan dan saringan kartu (di peramban, sesudah semua halaman dimuat).
import { tanggalTampil } from './aturanSesi.js';
import { RUTE_NILAI, RUTE_PENILAIAN, RUTE_PENILAIAN_BUAT, RUTE_TUGAS } from '../../../theme/admin/rute.js';

export const TAB = Object.freeze({ HARIAN: 'harian', MID: 'mid', TUGAS: 'tugas' });
const MID = ['PTS', 'PAS'];
const MAKS_HALAMAN = 20;

/** `tab=langsung&jenis=...` adalah alamat sebelum redesain. */
export function bacaTab(params) {
  const tab = params.get('tab');
  if (tab === TAB.MID || tab === TAB.TUGAS) return tab;
  if (tab === 'langsung' && MID.includes(params.get('jenis'))) return TAB.MID;
  return TAB.HARIAN;
}

/** Alamat daftar yang dituju tombol kembali di lembar nilai. */
export function asalIsi({ tugas, jenis }) {
  if (tugas) return `${RUTE_PENILAIAN}?tab=${TAB.TUGAS}`;
  return MID.includes(jenis) ? `${RUTE_PENILAIAN}?tab=${TAB.MID}` : RUTE_PENILAIAN;
}

/**
 * Halaman sebelum lembar nilai menurut riwayat aplikasi: lembar dibuka dari Penilaian, Nilai, atau Tugas. `null` bila
 * lembar dibuka langsung (tidak ada yang bisa dituju dengan kembali); 'Kembali' bila peramban tidak memberi tahu alamatnya.
 */
export function asalLembar(jendela) {
  if (!(jendela?.history?.state?.idx > 0)) return null;
  const nav = jendela.navigation;
  const url = nav?.entries?.()[(nav.currentEntry?.index ?? 0) - 1]?.url;
  if (!url) return 'Kembali';
  const jalur = new URL(url).pathname;
  const halaman = [[RUTE_PENILAIAN, 'Penilaian'], [RUTE_NILAI, 'Nilai'], [RUTE_TUGAS, 'Tugas']].find(([rute]) => jalur.startsWith(rute));
  return halaman ? halaman[1] : 'Kembali';
}

export function alamatBuat({ jenis, offeringId } = {}) {
  const p = new URLSearchParams();
  if (jenis) p.set('jenis', jenis);
  if (offeringId) p.set('kelas', offeringId);
  return p.size ? `${RUTE_PENILAIAN_BUAT}?${p}` : RUTE_PENILAIAN_BUAT;
}

export function kartuSesi(s) {
  const dinilai = s.metrics?.sudah_dinilai ?? 0;
  const total = s.metrics?.total_siswa ?? 0;
  const perlu = Math.max(total - dinilai, 0);
  let status = 'Selesai';
  if (perlu > 0) status = dinilai === 0 ? 'Belum dinilai' : 'Sebagian';
  return { dinilai, total, perlu, status };
}

export const urutSesi = (daftar) => [...daftar].sort((a, b) => (
  Number(kartuSesi(b).perlu > 0) - Number(kartuSesi(a).perlu > 0) || String(b.tanggal ?? '').localeCompare(String(a.tanggal ?? ''))
));

const cocok = (teks, cari) => String(teks ?? '').toLowerCase().includes(String(cari ?? '').trim().toLowerCase());

export const saringSesi = (daftar, { cari = '', offeringId = '', jenis = '' }) => daftar.filter((s) => (
  cocok(s.judul, cari) && (!offeringId || s.offering_id === offeringId) && (!jenis || s.jenis === jenis)
));

/** Baris daftar PTS dan PAS (satu per kelas dan mapel) menjadi satu kartu per kelas. */
export function gabungMid(pts, pas) {
  const hasil = new Map();
  [['PTS', pts], ['PAS', pas]].forEach(([jenis, baris]) => {
    (baris ?? []).forEach((r) => {
      const kartu = hasil.get(r.offering_id) ?? {
        offering_id: r.offering_id, kelas: r.kelas?.nama_kelas ?? '-', mapel: r.mata_pelajaran?.nama_mapel ?? '-',
        total: r.metrics?.total_siswa ?? 0, PTS: null, PAS: null,
      };
      hasil.set(r.offering_id, { ...kartu, [jenis]: r });
    });
  });
  return [...hasil.values()];
}

export const opsiSaringKelas = (kelas, dipilih) => [
  { nilai: '', teks: 'Semua kelas', dipilih: !dipilih },
  ...kelas.map((k) => ({ nilai: k.offering_id, teks: `${k.kelas} · ${k.mapel}`, dipilih: k.offering_id === dipilih })),
];

export const urutTugas = (daftar) => [...daftar].sort((a, b) => (
  Number(b.grading_status === 'PERLU_DINILAI') - Number(a.grading_status === 'PERLU_DINILAI')
  || String(b.due_at ?? '').localeCompare(String(a.due_at ?? ''))
));

export const saringTugas = (daftar, { cari = '', hanyaBelum = false }) => daftar.filter((t) => (
  cocok(t.judul, cari) && (!hanyaBelum || t.grading_status !== 'SELESAI')
));

/** "22 Januari" menurut zona sekolah. */
export const tanggalPendek = (nilai, zona) => tanggalTampil(nilai, zona).replace(/^[^,]*, /, '').replace(/ \d{4}$/, '');

const awalBesar = (teks) => (teks ? `${teks[0].toUpperCase()}${teks.slice(1).toLowerCase()}` : '');

export function subJudul(semester) {
  const dasar = 'Praktik, tes, mid dan ujian semester, serta tugas';
  if (!semester?.semester) return dasar;
  return `${dasar} pada semester ${awalBesar(String(semester.semester))} ${semester.tahun_ajaran ?? ''}`.trim();
}

/**
 * Semua halaman satu daftar, berurutan. Jumlah permintaan mengikuti jumlah halaman, bukan jumlah baris.
 * @param {(page:number, limit:number)=>Promise<{data:Array, meta?:{total:number}}>} ambil
 * @returns {Promise<{data:Array, total:number}>} `total` lebih besar dari `data` bila melewati batas halaman
 */
export async function muatSemua(ambil, limit, kunci) {
  const awal = await ambil(1, limit);
  const semua = [...(awal?.data ?? [])];
  const total = awal?.meta?.total ?? semua.length;
  const halaman = Math.min(Math.ceil(total / limit), MAKS_HALAMAN);
  for (let page = 2; page <= halaman; page += 1) {
    const jawab = await ambil(page, limit);
    semua.push(...(jawab?.data ?? []));
  }
  // Baris bisa bergeser antar halaman bila daftar berubah di tengah pengambilan.
  const data = [...new Map(semua.map((b) => [kunci(b), b])).values()];
  return { data, total };
}
