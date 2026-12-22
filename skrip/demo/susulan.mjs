// Permintaan susulan di luar wajib.mjs, dibentuk dari data yang sudah terekam: saringan dan rincian riwayat jurnal,
// perangkat ajar semua guru, dan anak wali lainnya. Bentuk query mengikuti panggilan aplikasi.
// Murni: hasilnya daftar alamat relatif untuk diambil dengan GET.

import { fiturDari } from './format.mjs';
import { daftarTanggal } from './varian.mjs';

const GURU = '/api/v1/guru';
const WAKA = '/api/v1/waka-kurikulum';
const ABSENSI = `${GURU}/absensi-mapel`;
const JURNAL = `${GURU}/jurnal-harian`;
export const MAKS_SUSULAN = { riwayat: 15, berkas: 40 };

const larik = (v) => (Array.isArray(v) ? v : []);
const ada = (v) => v !== undefined && v !== null && v !== '';
const q = (params) => new URLSearchParams(params).toString();
const s = encodeURIComponent;

/** Jawaban 200 yang jalurnya cocok dengan pola. */
const cocok = (jawaban, pola) => jawaban.filter((j) => j.status === 200 && j.data && pola.test(j.jalur));

const perJam = (jam, tanggal) => [
  `${ABSENSI}/roster?${q({ jadwal_pelajaran_id: jam, tanggal })}`,
  `${ABSENSI}/id-list?${q({ jadwal_pelajaran_id: jam, tanggal })}`,
];

function mengajar(jawaban, tanggal) {
  const riwayat = cocok(jawaban, new RegExp(`^${JURNAL}/history$`));
  if (!riwayat.length && !cocok(jawaban, new RegExp(`^${GURU}/jadwal-hari-ini$`)).length) return [];
  const hasil = [];

  // Saringan riwayat yang ditawarkan layar.
  for (const highlight of ['today', 'this_week', 'this_month']) hasil.push(`${JURNAL}/history?${q({ highlight })}`);
  for (const month of [12, 11]) hasil.push(`${JURNAL}/history?${q({ month, year: 2026 })}`);
  for (const semester of [1, 2]) hasil.push(`${JURNAL}/history?${q({ semester })}`);
  for (const date of tanggal) hasil.push(`${JURNAL}/history?${q({ date })}`);

  const butir = riwayat.filter((j) => !j.query).flatMap((j) => larik(j.data.data)).slice(0, MAKS_SUSULAN.riwayat);
  for (const id of butir.flatMap((b) => larik(b.jurnal_ids))) {
    hasil.push(`${JURNAL}/${s(id)}`, `${JURNAL}/pilihan?${q({ jurnal_id: id })}`);
  }
  for (const { data } of cocok(jawaban, new RegExp(`^${JURNAL}/[^/]+$`))) {
    const { jadwal_pelajaran_id: jam, tanggal: hari } = data.data ?? {};
    if (ada(jam) && ada(hari)) hasil.push(...perJam(jam, hari));
  }
  return hasil;
}

const semesterAktif = (jawaban, akar) => cocok(jawaban, new RegExp(`^${akar}/referensi/semester$`))
  .flatMap((j) => larik(j.data.data)).find((x) => x?.is_aktif)?.id;

const dokumenDari = (jawaban, pola) => cocok(jawaban, pola)
  .flatMap((j) => larik(j.data.data?.penugasan)).flatMap((p) => larik(p.dokumen)).filter((d) => ada(d?.id));

function perangkatWaka(jawaban) {
  const semester = semesterAktif(jawaban, WAKA);
  const guru = [
    ...cocok(jawaban, new RegExp(`^${WAKA}/perangkat-ajar/guru$`)).flatMap((j) => larik(j.data.data)),
    ...cocok(jawaban, new RegExp(`^${WAKA}/perangkat-ajar/ringkasan$`)).flatMap((j) => larik(j.data.data?.antrean_terbaru)),
  ].map((g) => g?.guru_id).filter(ada);
  const hasil = ada(semester)
    ? [...new Set(guru)].map((id) => `${WAKA}/perangkat-ajar/guru/${s(id)}?${q({ semester_ajaran_id: semester })}`) : [];
  const dokumen = dokumenDari(jawaban, new RegExp(`^${WAKA}/perangkat-ajar/guru/[^/]+$`)).filter((d) => d.versi_terakhir);
  for (const d of dokumen.slice(0, MAKS_SUSULAN.berkas)) {
    const dasar = `${WAKA}/perangkat-ajar/dokumen/${s(d.id)}`;
    hasil.push(`${dasar}/riwayat`, `${dasar}/file`);
  }
  return hasil;
}

/**
 * Laporan kehadiran semester (kepala sekolah, admin, waka). Layar pertama kali bertanya tanpa semester; sesudah semester
 * dipilih, dengan semester. Untuk keduanya diambil: rekap kelas dan daftar murid, seluruhnya dan per tingkat, serta daftar
 * murid per kelas (tanpa tingkat, karena server menolak keduanya sekaligus).
 */
function laporanKelas(jawaban) {
  const perJalur = new Map();
  for (const j of cocok(jawaban, /\/laporan\/kehadiran-semester$/)) {
    if (!j.jalur.startsWith(`${GURU}/`)) perJalur.set(j.jalur, [...(perJalur.get(j.jalur) || []), j.data]);
  }
  return [...perJalur].flatMap(([jalur, isi]) => {
    const akar = jalur.slice(0, jalur.indexOf('/laporan/'));
    const unik = (v) => [...new Set(v.filter(ada))];
    const semester = unik(isi.filter((d) => d.semester?.aktif !== false).map((d) => d.semester?.id));
    const kelas = unik(isi.flatMap((d) => larik(d.kelas)).map((k) => k?.kelas_id));
    // Admin memakai daftar tingkatnya sendiri; peran lain daftar referensi.
    const tingkat = unik(cocok(jawaban, new RegExp(`^${akar}/(referensi/)?tingkat$`)).flatMap((r) => larik(r.data.data))
      .map((t) => t?.id));
    const murid = { rincian: 'murid', halaman: 1, per_halaman: 25 };
    const pilihan = [
      ...[{}, ...tingkat.map((id) => ({ tingkat_id: id }))].flatMap((t) => [{ rincian: 'kelas', ...t }, { ...murid, ...t }]),
      ...kelas.map((id) => ({ ...murid, kelas_id: id })),
    ];
    return [undefined, ...semester].flatMap((sem) => pilihan.map((p) => `${jalur}?${q(ada(sem) ? { semester_id: sem, ...p } : p)}`));
  });
}

/** Beranda orang tua: satu jawaban untuk semua anak, diambil walaupun layarnya belum memanggilnya. */
const beranda = (jawaban) => (
  jawaban.some((j) => /^\/api\/v1\/(wali|mobile\/wali-siswa)\//.test(j.jalur)) ? ['/api/v1/wali/beranda'] : []);

/** Wali dengan beberapa anak: permintaan yang menyebut satu anak (query atau jalur) diulang untuk anak lainnya. */
function anakLain(jawaban) {
  const anak = [...new Set(cocok(jawaban, /\/nama-anak$/).flatMap((j) => larik(j.data.data)).map((a) => a?.siswa_id).filter(ada).map(String))];
  if (anak.length < 2) return [];
  return jawaban.flatMap((j) => {
    const params = [...new URLSearchParams(j.query)];
    const bagian = j.jalur.split('/');
    const disebut = anak.filter((id) => bagian.includes(id) || params.some(([, v]) => v === id));
    if (disebut.length !== 1) return [];
    const [asal] = disebut;
    // Sesudah id anak ada id milik anak itu (mis. satu izin): menukarnya hanya menghasilkan "tidak ditemukan".
    const posisi = bagian.indexOf(asal);
    if (posisi >= 0 && bagian.slice(posisi + 1).some((b) => /\d|^[0-9a-f-]{36}$/i.test(b))) return [];
    return anak.filter((id) => id !== asal).map((id) => {
      const baru = q(params.map(([k, v]) => [k, v === asal ? id : v]));
      const jalur = bagian.map((b) => (b === asal ? s(id) : b)).join('/');
      return baru ? `${jalur}?${baru}` : jalur;
    });
  });
}

/** Tajuk permintaan layar yang jalurnya paling mirip (tajuk fitur berbeda per modul). `tajuk`: Map alamat → tajuk. */
export function tajukUntuk(tajuk, alamat) {
  const bagian = new URL(alamat).pathname.split('/');
  let terbaik = {};
  // Tanpa modul yang sama (hanya "/api/v1"), tajuk lain tidak dipakai: token mobile tidak berlaku di rute web.
  let skor = 3;
  for (const [lain, isi] of tajuk) {
    // Header "pilih anak" hanya milik Beranda: permintaan rincian lain tidak boleh meminjamnya.
    if (fiturDari(isi)) continue;
    const b = new URL(lain).pathname.split('/');
    let sama = 0;
    while (sama < bagian.length && b[sama] === bagian[sama]) sama += 1;
    if (sama > skor) [terbaik, skor] = [isi, sama];
  }
  return terbaik;
}

/** @param {{ jalur: string, query: string, status: number, data?: object }[]} jawaban jawaban GET satu peran */
export function susulan(jawaban, { tanggal = daftarTanggal() } = {}) {
  return [...new Set([
    ...mengajar(jawaban, tanggal), ...perangkatWaka(jawaban),
    ...beranda(jawaban), ...anakLain(jawaban), ...laporanKelas(jawaban),
  ])];
}
