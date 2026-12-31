// Aturan murni Laporan Kalender kepala sekolah (opsi A, Kalender semester). Tanpa React dan axios. Semua angka, status hari, dan
// "hari ini" berasal dari server (kalender-harian, pekan-efektif, realisasi-mengajar, kehadiran-semester); berkas ini hanya
// memetakan, memberi label, dan menata. Kontrak: kontrak-laporan.md bagian 2 dan "Penyesuaian akhir".
//
// Catatan kontrak yang dipegang di sini:
// - `sebagian_kelas_masuk` hanya benar pada baris LIBUR yang sebagian kelasnya masuk; pada tingkat yang seluruh kelasnya dibuka,
//   baris tetap LIBUR dengan penanda salah, jadi kotak lapisan angka memakai angka bila ada, bukan status saja.
// - `agenda_mendatang` paling jauh 399 hari ke depan; `hari_lagi` dari server dipakai apa adanya.
// - Mesin kalender tidak membaca jam perangkat.

import { NAMA_BULAN } from '../agenda-akademik/aturanAgenda.js';
import {
  hadirTepatWaktu, kalimatPeringatan, keteranganTanpaPemindaian, labelSemester,
} from '../agenda-akademik/aturanLaporanKalender.js';

export { PESAN_CAKUPAN_SEKOLAH } from '../agenda-akademik/aturanLaporanKalender.js';

const adalahObjek = (n) => n !== null && typeof n === 'object' && !Array.isArray(n);
const angka = (n) => (typeof n === 'number' && Number.isFinite(n) ? n : null);
const teks = (n) => (typeof n === 'string' && n.trim() ? n : null);
const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;

export const LAPISAN = Object.freeze([
  Object.freeze({ id: 'efektif', label: 'Hari efektif' }),
  Object.freeze({ id: 'hadir', label: 'Kehadiran murid' }),
  Object.freeze({ id: 'meng', label: 'Realisasi mengajar' }),
]);
export const TAMPILAN = Object.freeze([
  Object.freeze({ id: 'kal', label: 'Kalender' }),
  Object.freeze({ id: 'pola', label: 'Pola per hari' }),
]);
export const RINCIAN = Object.freeze([
  Object.freeze({ id: 'bulan', label: 'Ringkasan per bulan' }),
  Object.freeze({ id: 'pekan', label: 'Daftar pekan' }),
  Object.freeze({ id: 'meng', label: 'Realisasi per guru' }),
  Object.freeze({ id: 'kelas', label: 'Kehadiran per kelas' }),
  Object.freeze({ id: 'murid', label: 'Kehadiran per murid' }),
]);
export const rincianBawaan = (lapisan) => ({ hadir: 'kelas', meng: 'meng' }[lapisan] ?? 'bulan');

export const NAMA_HARI = Object.freeze(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']);
export const NAMA_HARI_SINGKAT = Object.freeze(['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']);
const NAMA_HARI_MINGGU = ['Minggu', ...NAMA_HARI];

export const LEGENDA_SKALA = Object.freeze([
  'Rendah, di bawah 89%', '89 sampai 91%', '91 sampai 93%', '93 sampai 95%', 'Tinggi, 95% ke atas',
]);
export const AMBANG_RENDAH = 80;

// ---------------------------------------------------------------------------------------------
// Angka dan tanggal
// ---------------------------------------------------------------------------------------------

/** Skala warna lima tingkat; batas dari rancangan. null bila tanpa angka. */
export function bucketPersen(persen) {
  if (angka(persen) === null) return null;
  if (persen >= 95) return 'b5';
  if (persen >= 93) return 'b4';
  if (persen >= 91) return 'b3';
  if (persen >= 89) return 'b2';
  return 'b1';
}

/** "93,4" atau "93" (tanpa tanda persen); angka di bawah 100 tidak pernah dibulatkan menjadi 100; null menjadi "-". */
export function persenKal(persen) {
  if (angka(persen) === null) return '-';
  let bulat = Math.round(persen * 10) / 10;
  if (persen < 100 && bulat >= 100) bulat = 99.9;
  return Number.isInteger(bulat) ? String(bulat) : bulat.toFixed(1).replace('.', ',');
}

export const angkaTampil = (n) => (angka(n) === null ? '-' : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));

const pecah = (ymd) => {
  const m = YMD.exec(String(ymd ?? ''));
  return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
};
const keDate = (ymd) => {
  const p = pecah(ymd);
  return p ? new Date(Date.UTC(p.y, p.m - 1, p.d)) : null;
};
const keYmd = (date) => date.toISOString().slice(0, 10);
const geserHari = (ymd, n) => {
  const d = keDate(ymd);
  if (!d) return null;
  d.setUTCDate(d.getUTCDate() + n);
  return keYmd(d);
};

/** "30 Nov 2026" */
export function tanggalSingkat(ymd) {
  const p = pecah(ymd);
  return p ? `${p.d} ${NAMA_BULAN[p.m - 1].slice(0, 3)} ${p.y}` : '-';
}
/** "30 Nov" */
export function tanggalTanpaTahun(ymd) {
  const p = pecah(ymd);
  return p ? `${p.d} ${NAMA_BULAN[p.m - 1].slice(0, 3)}` : '-';
}
/** "13 Jul 2026 sampai 19 Des 2026" */
export const rentangTanggal = (a, z) => `${tanggalSingkat(a)} sampai ${tanggalSingkat(z)}`;
/** "13 Jul sampai 19 Des 2026": keterangan tombol semester. */
export const rentangSemesterSingkat = (a, z) => `${tanggalTanpaTahun(a)} sampai ${tanggalSingkat(z)}`;
/** "Senin, 30 November 2026" */
export function tanggalHariPanjang(ymd) {
  const d = keDate(ymd);
  const p = pecah(ymd);
  return d ? `${NAMA_HARI_MINGGU[d.getUTCDay()]}, ${p.d} ${NAMA_BULAN[p.m - 1]} ${p.y}` : '-';
}

// ---------------------------------------------------------------------------------------------
// Jawaban kalender-harian
// ---------------------------------------------------------------------------------------------

const STATUS_HARI = Object.freeze(['TATAP_MUKA', 'KEPERLUAN_LAIN', 'LIBUR']);

const susunKehadiran = (k) => (adalahObjek(k) ? { hariWajib: angka(k.hari_wajib), hadir: angka(k.hadir), persen: angka(k.persen) } : null);
const susunRealisasi = (r) => (adalahObjek(r)
  ? { jpJatuhTempo: angka(r.jp_jatuh_tempo), jpTerealisasi: angka(r.jp_terealisasi), persen: angka(r.persen) }
  : null);

function susunHari(h) {
  if (!adalahObjek(h) || !pecah(h.tanggal) || !STATUS_HARI.includes(h.status)) return null;
  return {
    tanggal: h.tanggal,
    hariKe: angka(h.hari_ke),
    pekanKe: angka(h.pekan_ke),
    status: h.status,
    agenda: (Array.isArray(h.agenda) ? h.agenda : [])
      .filter((a) => adalahObjek(a) && teks(a.nama))
      .map((a) => ({ nama: a.nama, jenis: a.jenis ?? null, lingkup: a.lingkup ?? null })),
    kehadiran: susunKehadiran(h.kehadiran),
    realisasi: susunRealisasi(h.realisasi),
    // Kunci baru: server lama tidak mengirimnya, dan itu berarti tidak ada kelas yang masuk sebagian.
    sebagianKelasMasuk: h.sebagian_kelas_masuk === true,
  };
}

// Server lama saja (tanpa kunci `hari_ini_menunggu`): hari ini sebelum ada yang hadir dikirim 0%, padahal belum ada yang
// tercatat (dasbor menulis '-'). Kalender hanya membawa `hadir` dan `hari_wajib`, jadi dikenali dari hari ini dengan hadir 0.
// Server baru mengirim `kehadiran` null selagi menunggu, jadi 0%-nya sah. `pola_hari` (hitungan server) tidak diubah.
const tanpaPersenHariIni = (h, hariIni) => (
  h.tanggal === hariIni && h.kehadiran?.hadir === 0 ? { ...h, kehadiran: { ...h.kehadiran, persen: null } } : h
);

const susunPolaHari = (p) => ({
  hariKe: angka(p.hari_ke), nama: teks(p.nama), jumlahHari: angka(p.jumlah_hari), kehadiran: susunKehadiran(p.kehadiran), realisasi: susunRealisasi(p.realisasi),
});

/** Jawaban GET kalender-harian menjadi bentuk layar; null bila bentuknya tidak dikenali. */
export function susunKalender(badan) {
  if (!adalahObjek(badan) || !Array.isArray(badan.hari)) return null;
  const s = adalahObjek(badan.semester) ? badan.semester : {};
  const terendah = adalahObjek(badan.hari_terendah) ? badan.hari_terendah : {};
  return {
    semester: {
      id: teks(s.id), nama: teks(s.semester), tahunAjaran: teks(s.tahun_ajaran), mulai: teks(s.tanggal_mulai), selesai: teks(s.tanggal_selesai), aktif: s.aktif === true,
    },
    arsip: badan.arsip === true,
    belumMulai: badan.belum_mulai === true,
    hariIni: teks(badan.hari_ini),
    // Jam pulang belum lewat: `kehadiran` hari ini dikirim null. Server lama tidak mengirim kuncinya.
    hariIniMenunggu: badan.hari_ini_menunggu === true,
    dari: teks(badan.dari),
    sampai: teks(badan.sampai),
    peringatan: (Array.isArray(badan.peringatan) ? badan.peringatan : []).filter((k) => typeof k === 'string'),
    hari: badan.hari.map(susunHari).filter(Boolean)
      .map((h) => (badan.hari_ini_menunggu === undefined ? tanpaPersenHariIni(h, teks(badan.hari_ini)) : h)),
    pola: (Array.isArray(badan.pola_hari) ? badan.pola_hari : []).filter((p) => adalahObjek(p) && Number.isInteger(p.hari_ke)).map(susunPolaHari),
    hariTerendah: { kehadiran: angka(terendah.kehadiran), realisasi: angka(terendah.realisasi) },
    agendaMendatang: (Array.isArray(badan.agenda_mendatang) ? badan.agenda_mendatang : [])
      .filter((a) => adalahObjek(a) && teks(a.nama))
      .map((a) => ({
        mulai: teks(a.mulai), selesai: teks(a.selesai), nama: a.nama, jenis: a.jenis ?? null, lingkup: a.lingkup ?? null, hariLagi: angka(a.hari_lagi),
      })),
  };
}

export const adalahKalenderBelumDiatur = (info) => info?.jenis === 'kalender_belum_diatur';

export const teksAgendaMendatang = (a) => (a.hariLagi === 0 ? 'Sedang berlangsung' : `${angkaTampil(a.hariLagi)} hari lagi`);

/** Kalimat peringatan server tanpa ganda; kode asing diabaikan. */
export const catatanPeringatan = (kode, opsi) => kalimatPeringatan(kode, opsi);

// ---------------------------------------------------------------------------------------------
// Kolom pekan dan kotak hari (kalender)
// ---------------------------------------------------------------------------------------------

function kelasPekan(p) {
  if (p.efektif !== true) return 'tidak';
  return p.penggunaan === 'TATAP_MUKA' ? 'tatap' : 'lain';
}

/**
 * Satu kolom satu pekan dari pekan-efektif, enam kotak Senin sampai Sabtu dari kalender-harian (dicocokkan lewat tanggal).
 * Tanggal tanpa baris dari server berada di luar semester.
 */
export function susunKolomPekan(pekanEfektif, kalender) {
  const daftar = Array.isArray(pekanEfektif?.pekan) ? pekanEfektif.pekan : [];
  const menurutTanggal = new Map((kalender?.hari ?? []).map((h) => [h.tanggal, h]));
  return daftar.filter((p) => adalahObjek(p) && pecah(p.mulai)).map((p, i) => ({
    n: i + 1,
    mulai: p.mulai,
    selesai: p.selesai,
    dari: p.dari ?? p.mulai,
    sampai: p.sampai ?? p.selesai,
    bulan: teks(p.bulan),
    efektif: p.efektif === true,
    nomorEfektif: angka(p.nomor_pekan_efektif),
    hariEfektif: angka(p.hari_efektif),
    hariKbm: angka(p.hari_kbm),
    penggunaan: p.penggunaan ?? null,
    kelas: kelasPekan(p),
    status: ['LEWAT', 'BERJALAN', 'BELUM'].includes(p.status) ? p.status : null,
    keterangan: (Array.isArray(p.keterangan) ? p.keterangan : []).filter((k) => typeof k === 'string' && k.trim()),
    terpotong: (p.dari ?? p.mulai) !== p.mulai || (p.sampai ?? p.selesai) !== p.selesai,
    hari: NAMA_HARI.map((_n, wd) => {
      const tanggal = geserHari(p.mulai, wd);
      const baris = menurutTanggal.get(tanggal);
      return baris ? { ...baris, wd, luar: false } : { tanggal, wd, luar: true };
    }),
  }));
}

/** Kelas CSS satu kotak hari menurut lapisan. */
export function kelasKotak(kotak, lapisan) {
  if (kotak.luar) return 'luar';
  if (lapisan === 'efektif') {
    if (kotak.status === 'LIBUR') return 'tidak';
    if (kotak.status === 'KEPERLUAN_LAIN') return 'lain';
    return kotak.agenda.some((a) => a.jenis !== 'LIBUR') ? 'tatap info' : 'tatap';
  }
  // Lapisan angka: angka dari server dipakai bila ada (juga pada libur yang sebagian kelasnya masuk atau tingkat yang dibuka).
  const persen = lapisan === 'hadir' ? kotak.kehadiran?.persen : kotak.realisasi?.persen;
  if (angka(persen) !== null) return bucketPersen(persen);
  if (kotak.status === 'LIBUR') return 'tidak';
  if (kotak.status === 'KEPERLUAN_LAIN' && lapisan === 'meng') return 'lain';
  return 'belum';
}

const TAG_STATUS = Object.freeze({
  libur: { jenis: 'nn', teks: 'Libur', ikon: 'off' },
  lain: { jenis: 'w', teks: 'Hari penilaian atau ujian', ikon: 'pen' },
  agenda: { jenis: 'i', teks: 'Hari belajar, ada agenda', ikon: 'okc' },
  biasa: { jenis: 'i', teks: 'Hari belajar biasa', ikon: 'okc' },
  luar: { jenis: 'nn', teks: 'Di luar semester', ikon: 'off' },
});

/** Isi panel rincian satu hari. */
export function detailHari(kotak, kolom, sebutanMurid = 'murid') {
  let kunci = 'biasa';
  if (kotak.luar) kunci = 'luar';
  else if (kotak.status === 'LIBUR') kunci = 'libur';
  else if (kotak.status === 'KEPERLUAN_LAIN') kunci = 'lain';
  else if (kotak.agenda.some((a) => a.jenis !== 'LIBUR')) kunci = 'agenda';
  const k = kotak.kehadiran;
  const r = kotak.realisasi;
  return {
    judul: tanggalHariPanjang(kotak.tanggal),
    pekan: `Pekan ${kolom.n}`,
    tag: TAG_STATUS[kunci],
    sebagianKelasMasuk: kotak.sebagianKelasMasuk === true,
    hadir: k && k.hadir !== null && k.hariWajib !== null ? `Hadir ${angkaTampil(k.hadir)} dari ${angkaTampil(k.hariWajib)} ${sebutanMurid} (${k.persen === null ? '-' : `${persenKal(k.persen)}%`})` : null,
    realisasi: r && r.jpTerealisasi !== null && r.jpJatuhTempo !== null
      ? `Terlaksana ${angkaTampil(r.jpTerealisasi)} dari ${angkaTampil(r.jpJatuhTempo)} JP (${persenKal(r.persen)}%)` : null,
    agenda: [...new Set((kotak.agenda ?? []).map((a) => a.nama))],
  };
}

// ---------------------------------------------------------------------------------------------
// Tile per lapisan
// ---------------------------------------------------------------------------------------------

const tile = (label, nilai, bantu, satuan) => ({
  label, nilai, bantu, ...(satuan && nilai !== '-' ? { satuan } : {}),
});

/** Empat tile di atas kalender. Larik kosong bila angkanya belum ada. */
export function susunTileLapisan(lapisan, { pekan, kehadiran, realisasi } = {}) {
  if (lapisan === 'efektif') {
    const t = pekan?.total;
    if (!adalahObjek(t)) return [];
    const lain = angka(t.pekan_efektif) !== null && angka(t.pekan_tatap_muka) !== null ? t.pekan_efektif - t.pekan_tatap_muka : null;
    return [
      tile('Pekan efektif', angkaTampil(t.pekan_efektif), `dari ${angkaTampil(t.pekan)} pekan`),
      tile('Pekan tatap muka', angkaTampil(t.pekan_tatap_muka), 'pekan untuk pelajaran biasa'),
      tile('Pekan keperluan lain', angkaTampil(lain), 'dipakai ujian atau penilaian'),
      tile('Hari efektif', angkaTampil(t.hari_efektif), 'hari belajar menurut kalender'),
    ];
  }
  if (lapisan === 'hadir') {
    const t = kehadiran?.total;
    if (!adalahObjek(t)) return [];
    return [
      tile('Murid', angkaTampil(t.jumlah_siswa), 'murid pada tingkat terpilih'),
      tile('Hari wajib', angkaTampil(kehadiran.hari_sekolah), `hari belajar sampai hari ini${keteranganTanpaPemindaian(kehadiran)}`),
      tile('Alpa', angkaTampil(t.alpa), 'jumlah hari, seluruh murid'),
      tile('Persen hadir', persenKal(t.persen_hadir), `${angkaTampil(t.hadir)} dari ${angkaTampil(t.hari_wajib)} hari wajib`, '%'),
    ];
  }
  const t = realisasi?.total;
  if (!adalahObjek(t)) return [];
  return [
    tile('JP terjadwal', angkaTampil(t.jp_terjadwal), 'seluruh rentang'),
    tile('JP jatuh tempo', angkaTampil(t.jp_jatuh_tempo), 'waktunya sudah lewat'),
    tile('JP terlaksana', angkaTampil(t.jp_terealisasi), 'tercatat hadir atau terlambat'),
    tile('Terlaksana', persenKal(t.persen_terealisasi), 'terlaksana dibanding jatuh tempo', '%'),
  ];
}

// ---------------------------------------------------------------------------------------------
// Pola per hari
// ---------------------------------------------------------------------------------------------

/** Nilai enam hari (Senin sampai Sabtu), indeks hari terendah dan tertinggi, dan keterangan di bawah batang. */
export function susunPola(kalender, lapisan) {
  if (lapisan === 'efektif') {
    const nilai = NAMA_HARI.map((_n, i) => kalender.hari.filter((h) => h.hariKe === i + 1 && h.status !== 'LIBUR').length);
    return {
      nilai, rendah: null, tinggi: null, kosong: kalender.hari.length === 0, satuan: 'hari',
      keterangan: 'Jumlah hari efektif pada tiap hari dalam seminggu selama semester.',
    };
  }
  const kunci = lapisan === 'hadir' ? 'kehadiran' : 'realisasi';
  const nilai = NAMA_HARI.map((_n, i) => kalender.pola.find((p) => p.hariKe === i + 1)?.[kunci]?.persen ?? null);
  const ada = nilai.filter((v) => v !== null);
  if (!ada.length) return { nilai, rendah: null, tinggi: null, kosong: true, satuan: '%', keterangan: '' };
  const rendahServer = kalender.hariTerendah[kunci];
  const rendah = Number.isInteger(rendahServer) && nilai[rendahServer - 1] != null ? rendahServer - 1 : null;
  const tinggi = nilai.indexOf(Math.max(...ada));
  const tambahan = rendah !== null
    ? ` Hari terendah: ${NAMA_HARI[rendah]} (${persenKal(nilai[rendah])}%), tertinggi: ${NAMA_HARI[tinggi]} (${persenKal(nilai[tinggi])}%).` : '';
  return {
    nilai, rendah, tinggi, kosong: false, satuan: '%', keterangan: `Rata-rata semua hari berdata.${tambahan}`,
  };
}

// ---------------------------------------------------------------------------------------------
// Semester
// ---------------------------------------------------------------------------------------------

/** Kelompok tahun ajaran untuk dialog; urutan server dipertahankan. Tanpa id dibuang. */
export function susunPilihanSemesterKartu(daftar) {
  const kelompok = [];
  (Array.isArray(daftar) ? daftar : []).filter((s) => adalahObjek(s) && typeof s.id === 'string' && s.id).forEach((s) => {
    const nama = teks(s.tahun_ajaran?.nama) ?? 'Tahun ajaran lain';
    let g = kelompok.find((x) => x.tahunAjaran === nama);
    if (!g) {
      g = { tahunAjaran: nama, semester: [] };
      kelompok.push(g);
    }
    g.semester.push({
      id: s.id, label: labelSemester(s), aktif: s.is_aktif === true, mulai: teks(s.tanggal_mulai), selesai: teks(s.tanggal_selesai),
    });
  });
  return kelompok;
}

/** 'aktif', 'belum' (belum dimulai menurut hari ini dari server), atau 'selesai'. */
export function statusSemester(s, hariIni) {
  if (s.aktif) return 'aktif';
  if (s.mulai && hariIni && s.mulai > hariIni) return 'belum';
  return 'selesai';
}
export const TEKS_STATUS_SEMESTER = Object.freeze({ aktif: 'Aktif', belum: 'Belum mulai', selesai: 'Selesai' });

// ---------------------------------------------------------------------------------------------
// Rincian
// ---------------------------------------------------------------------------------------------

export const susunBarisBulan = (bulan) => (Array.isArray(bulan) ? bulan : [])
  .filter((b) => adalahObjek(b) && /^\d{4}-\d{2}$/.test(b.bulan ?? ''))
  .map((b) => {
    const [tahun, nomor] = b.bulan.split('-').map(Number);
    return {
      kunci: b.bulan,
      label: `${NAMA_BULAN[nomor - 1]} ${tahun}`,
      jumlahPekan: angka(b.jumlah_pekan),
      pekanEfektif: angka(b.pekan_efektif),
      tidakEfektif: angka(b.pekan_tidak_efektif),
      tatapMuka: angka(b.pekan_tatap_muka),
      hariEfektif: angka(b.hari_efektif),
    };
  });

const TAG_PENGGUNAAN = Object.freeze({
  tatap: { jenis: 'i', teks: 'Tatap muka', ikon: 'okc' },
  lain: { jenis: 'w', teks: 'Keperluan lain', ikon: 'pen' },
  tidak: { jenis: 'nn', teks: 'Tidak efektif', ikon: 'off' },
  belum: { jenis: 'b', teks: 'Belum berjalan', ikon: 'clock' },
});

/** Tag penggunaan pekan; pekan yang belum berjalan diberi tanda tersendiri. */
export const tagPekan = (kolom) => (kolom.status === 'BELUM' ? TAG_PENGGUNAAN.belum : TAG_PENGGUNAAN[kolom.kelas]);

export const susunBarisPekan = (kolom) => kolom.map((k) => ({
  n: k.n,
  rentang: rentangTanggal(k.mulai, k.selesai),
  nomorEfektif: k.efektif ? k.nomorEfektif : null,
  hariEfektif: k.hariEfektif,
  penggunaan: tagPekan(k),
  keterangan: k.keterangan.length ? k.keterangan.join(', ') : '-',
  terpotong: k.terpotong,
}));

export const susunBarisGuru = (data) => (Array.isArray(data) ? data : []).filter(adalahObjek).map((b, i) => ({
  kunci: `${i}`,
  guru: b.nama_guru || 'Guru tidak aktif',
  mapel: b.nama_mapel || '-',
  kelas: b.nama_kelas || 'Tanpa kelas',
  jpTerjadwal: angka(b.jp_terjadwal),
  jpJatuhTempo: angka(b.jp_jatuh_tempo),
  jpTerealisasi: angka(b.jp_terealisasi),
  persen: angka(b.persen_terealisasi),
}));

const norm = (t) => String(t ?? '').toLowerCase();

/** Saringan cari (guru, mata pelajaran, kelas) dan "Di bawah 80%". */
// tanpaGuru dipakai bila kolom guru tidak ditampilkan, agar nama yang tersembunyi tidak ikut dicocokkan.
export const saringBarisGuru = (baris, { q, rendah, tanpaGuru = false }) => {
  const kata = norm(q).trim();
  const teks = (b) => (tanpaGuru ? `${b.mapel} ${b.kelas}` : `${b.guru} ${b.mapel} ${b.kelas}`);
  return baris.filter((b) => (!kata || norm(teks(b)).includes(kata)) && (!rendah || (b.persen !== null && b.persen < AMBANG_RENDAH)));
};
export const jumlahBarisRendah = (baris) => baris.filter((b) => b.persen !== null && b.persen < AMBANG_RENDAH).length;

export const susunBarisKelas = (kelas) => (Array.isArray(kelas) ? kelas : []).filter(adalahObjek).map((k) => {
  const terlambat = angka(k.terlambat) ?? 0;
  return {
    id: angka(k.kelas_id),
    kelas: k.nama_kelas || 'Tanpa kelas',
    murid: angka(k.jumlah_siswa),
    hariWajib: angka(k.hari_wajib),
    hadir: angka(k.hadir),
    hadirTepatWaktu: hadirTepatWaktu(k),
    terlambat: angka(k.terlambat),
    izin: angka(k.izin),
    sakit: angka(k.sakit),
    alpa: angka(k.alpa),
    persen: angka(k.persen_hadir),
    tumpuk: {
      hadir: hadirTepatWaktu(k) ?? 0, terlambat, izin: angka(k.izin) ?? 0, sakit: angka(k.sakit) ?? 0, alpa: angka(k.alpa) ?? 0,
    },
  };
});

export const susunBarisMurid = (data) => (Array.isArray(data) ? data : []).filter(adalahObjek).map((m, i) => ({
  id: teks(m.siswa_id) ?? `m${i}`,
  nama: m.nama || '-',
  kelas: m.nama_kelas || 'Tanpa kelas',
  hariWajib: angka(m.hari_wajib),
  hadir: angka(m.hadir),
  hadirTepatWaktu: hadirTepatWaktu(m),
  terlambat: angka(m.terlambat),
  izin: angka(m.izin),
  sakit: angka(m.sakit),
  alpa: angka(m.alpa),
  persen: angka(m.persen_hadir),
}));
