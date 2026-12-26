// Aturan murni Murid Perlu Perhatian portal Guru BK: parameter permintaan, penyusunan jawaban, dan teks. Tanpa React.
// Kontrak: GET /api/v1/guru-bk/perlu-perhatian dan /perlu-perhatian/:siswa_id. Urutan dan `teks` alasan dari server dipakai
// apa adanya; tidak ada skor, peringkat, atau warna risiko di web.
import { validate as isUUID } from 'uuid';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';

export const URL_PERHATIAN_BK = '/dashboard/guru-bk/perlu-perhatian';
export const BATAS_HALAMAN = 20;
// Batas validasi server: nilai di luarnya dijawab 422, jadi tidak dikirim.
export const PANJANG_CARI_MAKS = 100;
const HALAMAN_MAKS = 1000;
const ID_KELAS_MAKS = 2147483647;

/** Alasan yang dapat disaring, dengan kunci hitungannya di `ringkasan`. */
export const ALASAN_PERHATIAN = Object.freeze([
  { kode: 'TANPA_KETERANGAN', ringkasan: 'tanpa_keterangan', label: 'Tanpa keterangan' },
  { kode: 'TERLAMBAT', ringkasan: 'terlambat', label: 'Terlambat' },
  { kode: 'TUGAS', ringkasan: 'tugas', label: 'Tugas belum dikumpulkan' },
  { kode: 'NILAI', ringkasan: 'nilai', label: 'Nilai di bawah KKTP' },
]);

export const idMuridSah = (nilai) => (typeof nilai === 'string' && isUUID(nilai) ? nilai : null);

/** Saringan dari alamat halaman. Lingkup `semua` hanya untuk koordinator; nilai yang tidak dikenal diabaikan. */
export function bacaSaringan(params, koordinator) {
  const alasan = params.get('alasan') ?? '';
  const halaman = Number(params.get('halaman'));
  const kelas = params.get('kelas') ?? '';
  return {
    lingkup: koordinator && params.get('lingkup') === 'semua' ? 'semua' : 'saya',
    kelas: /^\d+$/.test(kelas) && Number(kelas) <= ID_KELAS_MAKS ? kelas : '',
    alasan: ALASAN_PERHATIAN.some((a) => a.kode === alasan) ? alasan : '',
    halaman: Number.isInteger(halaman) && halaman > 1 && halaman <= HALAMAN_MAKS ? halaman : 1,
  };
}

export const paramDaftar = ({ lingkup, kelas, alasan, halaman }, cari) => ({
  lingkup,
  ...(kelas && { kelas_id: kelas }),
  ...(alasan && { alasan }),
  ...(cari && { q: cari }),
  page: halaman,
  limit: BATAS_HALAMAN,
});

const angka = (n) => (Number.isFinite(n) ? n : null);
const teks = (t) => (typeof t === 'string' ? t.trim() : '');
const larik = (l) => (Array.isArray(l) ? l : []);

const susunAlasan = (daftar) => larik(daftar)
  .map((a, urut) => ({
    // Kode yang belum dikenal tetap tampil lewat `teks`.
    kunci: `${teks(a?.kode)}-${urut}`,
    kode: teks(a?.kode),
    teks: teks(a?.teks),
    tanggal: larik(a?.tanggal).filter((t) => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t)),
    mapel: larik(a?.mapel)
      .filter((m) => teks(m?.nama) !== '')
      .map((m) => ({ nama: teks(m.nama), jumlah: angka(m.jumlah), nilai: angka(m.nilai), kktp: angka(m.kktp) })),
  }))
  .filter((a) => a.teks !== '');

/** Catatan kepala sekolah tidak ikut dibawa: hanya bidang daftar putih ini yang sampai ke layar. */
const susunMurid = (m) => ({
  id: m.siswa_id,
  nama: teks(m.nama) || 'Nama belum diisi',
  kelas: teks(m.kelas?.nama_kelas) || teks(m.kelas?.nama),
  alasan: susunAlasan(m.alasan),
  izinMenunggu: angka(m.izin_menunggu) ?? 0,
});

const JENIS_CAKUPAN = Object.freeze([['kehadiran', 'kehadiran'], ['tugas', 'tugas'], ['nilai', 'nilai']]);

/** `cakupan` (bentuk kontrak wali kelas) bila server mengirimnya: jenis data yang belum cukup. */
export function susunCakupan(cakupan) {
  const ada = JENIS_CAKUPAN.filter(([kunci]) => typeof cakupan?.[kunci]?.cukup === 'boolean');
  const kurang = ada.filter(([kunci]) => !cakupan[kunci].cukup).map(([, label]) => label);
  return { kurang, semuaKurang: ada.length > 0 && kurang.length === ada.length };
}

/** Jawaban daftar. Bentuk yang tidak dikenal menjadi galat, bukan dianggap kosong. */
export function susunDaftar(badan) {
  const data = badan?.data;
  if (!Array.isArray(data?.murid)) throw new Error('Jawaban daftar murid tidak dikenali.');
  const meta = badan.meta ?? {};
  const r = data.ringkasan ?? {};
  const limit = angka(meta.limit) > 0 ? meta.limit : BATAS_HALAMAN;
  const total = angka(meta.total) ?? data.murid.length;
  return {
    dari: teks(data.dari) || null,
    sampai: teks(data.sampai) || null,
    hariIniMenunggu: data.hari_ini_menunggu === true,
    ringkasan: {
      total: angka(r.total),
      tanpa_keterangan: angka(r.tanpa_keterangan),
      terlambat: angka(r.terlambat),
      tugas: angka(r.tugas),
      nilai: angka(r.nilai),
    },
    cakupan: susunCakupan(data.cakupan),
    murid: data.murid.filter((m) => idMuridSah(m?.siswa_id)).map(susunMurid),
    total,
    jumlahHalaman: Math.min(HALAMAN_MAKS, Math.max(1, Math.ceil(total / limit))),
  };
}

export function susunRincian(badan) {
  const data = badan?.data;
  if (!data || !Array.isArray(data.alasan)) throw new Error('Jawaban rincian murid tidak dikenali.');
  return susunMurid(data);
}

export const tanggalTampil = (ymd) => (ymd ? formatTanggal(ymd, { denganHari: false }) : null);

export const teksIzinMenunggu = (jumlah) => (jumlah > 0 ? `${jumlah} hari izin menunggu` : null);

export function teksMapel(kode, { jumlah, nilai, kktp }) {
  if (nilai !== null) return kktp === null ? `Nilai ${nilai}` : `Nilai ${nilai}, KKTP ${kktp}`;
  if (jumlah === null) return '';
  return kode === 'TUGAS' ? `${jumlah} tugas` : String(jumlah);
}
