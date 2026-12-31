// Aturan murni Laporan Bulanan kepala sekolah: pilihan bulan, lampiran, nama berkas, dan penyusun ringkasan layar.
// Tanpa React dan tanpa axios. Semua angka dihitung server; berkas ini hanya memilih, memberi label, dan menata.
// Kontrak: operasional.MD backend bagian 50.
//
// Privasi: jawaban server memuat nama murid dan guru. Ringkasan hasil `susunRingkasan` hanya berisi angka, hitungan, dan
// peringatan, sehingga tidak ada nama yang tinggal di cache atau layar.

import { NAMA_BULAN } from '../agenda-akademik/aturanAgenda.js';

const dua = (angka) => String(angka).padStart(2, '0');

/** "2026-01" digeser -1 menjadi "2025-12". */
export function geserBulanTeks(bulan, geser) {
  const [tahun, nomor] = bulan.split('-').map(Number);
  const urut = tahun * 12 + (nomor - 1) + geser;
  return `${Math.floor(urut / 12)}-${dua((urut % 12) + 1)}`;
}

export function labelBulanPanjang(bulan) {
  const [tahun, nomor] = String(bulan).split('-').map(Number);
  const nama = NAMA_BULAN[nomor - 1];
  return nama ? `${nama} ${tahun}` : String(bulan);
}

/** "2027-01-25" menjadi "25 Januari 2027" (tanpa nama hari). Tanggal yang tidak dikenal menjadi teks kosong. */
export function tanggalPanjang(ymd) {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd ?? ''));
  const nama = cocok ? NAMA_BULAN[Number(cocok[2]) - 1] : null;
  return nama ? `${Number(cocok[3])} ${nama} ${cocok[1]}` : '';
}

/** "Desember 2026" menjadi "Des 2026" (tiga huruf pertama nama bulan, tahun tetap). */
export const labelSingkatBulan = (label) => String(label ?? '').replace(/^(\p{L}{3})\p{L}*/u, '$1');

export const LAMPIRAN = Object.freeze([
  { nomor: 1, judul: 'Lampiran 1', keterangan: 'Urutan jam datang murid yang hadir penuh' },
  { nomor: 2, judul: 'Lampiran 2', keterangan: 'Murid yang belum pernah memindai di gerbang' },
  { nomor: 3, judul: 'Lampiran 3', keterangan: 'Murid yang jarang memindai di gerbang' },
]);

export const TEKS_LAMPIRAN = (
  'Lampiran memuat nama murid, dan lampiran 2 serta 3 juga memuat nama wali kelas. Tanpa lampiran pun, isi laporan '
  + 'tetap memuat nama wali kelas dan guru. Bagikan hanya kepada yang berhak.'
);

/** Nilai parameter `lampiran`: nomor sah, unik, urut. Teks kosong berarti tanpa lampiran (bukan bawaan server). */
export const paramLampiran = (pilihan) => (
  LAMPIRAN.map((l) => l.nomor).filter((nomor) => pilihan.includes(nomor)).join(',')
);

export const namaBerkasLaporan = (bulan) => `Laporan-Bulanan-${bulan}.pdf`;

// ---------------------------------------------------------------------------------------------
// Ringkasan layar
// ---------------------------------------------------------------------------------------------

const TEKS_PERINGATAN = Object.freeze({
  KALENDER_BELUM_DIATUR: (
    'Hari sekolah belum diatur di aplikasi, jadi hitungan memakai hari Senin sampai Sabtu yang ada pemindaiannya. '
    + 'Minta admin sekolah melengkapi kalender.'
  ),
  SEMESTER_TANPA_TANGGAL: (
    'Tanggal semester belum diisi, jadi jadwal semester yang sedang aktif dipakai untuk satu bulan penuh. '
    + 'Minta admin sekolah mengisi tanggal semester.'
  ),
  BATAS_PINDAI_BELUM_DIATUR: (
    'Batas jam pindai belum diatur, jadi semua pemindaian ikut dihitung pada jam datang. Minta admin sekolah mengaturnya.'
  ),
  GERBANG_DARI_SEDIKIT_HARI: (
    'Pemindaian di gerbang hanya ada pada sedikit hari, jadi angka gerbang belum menggambarkan satu bulan penuh.'
  ),
  DATA_GANDA: 'Ada catatan kehadiran ganda. Angka memakai catatan yang terakhir diperbarui.',
});

// Peringatan yang memuat jumlah (murid, catatan kehadiran, atau jam pelajaran); jumlahnya bilangan di awal teks server.
const TEKS_PERINGATAN_BERJUMLAH = Object.freeze({
  SISWA_TANPA_HARI_WAJIB: (jumlah) => (
    `${jumlah} murid yang baru masuk atau sudah keluar tidak punya hari wajib memindai, jadi tidak masuk angka utama.`
  ),
  SISWA_HARI_WAJIB_SEDIKIT: (jumlah) => (
    `${jumlah} murid punya terlalu sedikit hari wajib memindai, jadi tidak masuk daftar jarang atau tidak pernah memindai.`
  ),
  // Jumlahnya catatan, bukan murid: hari yang ditutup agenda bagi tingkat atau kelas itu.
  CATATAN_PADA_HARI_TIDAK_WAJIB_KELAS: (jumlah) => (
    `${jumlah} catatan kehadiran ada pada hari yang tidak wajib bagi kelas muridnya menurut agenda sekolah, `
    + 'jadi tidak dihitung, baik sebagai hadir maupun sebagai hari wajib.'
  ),
  // Jumlahnya jam pelajaran terjadwal yang terisi sesudah jam pulang, bukan guru.
  CATATAN_PADA_SLOT_SESUDAH_JAM_PULANG: (jumlah) => (
    `${jumlah} jam pelajaran sesudah jam pulang pada hari pulang cepat tetap diisi absensi mata pelajaran. `
    + 'Isiannya tersimpan, tetapi jam itu tidak dihitung sebagai kewajiban guru.'
  ),
});
export const PESAN_TANPA_SEMESTER = (
  'Bulan ini tidak masuk semester mana pun, jadi jadwal pelajaran tidak dapat dihitung. Minta admin sekolah memeriksa tanggal semester.'
);
export const PESAN_PERINGATAN_UMUM = 'Ada catatan tambahan pada laporan. Lihat penjelasannya di PDF.';

const adalahObjek = (nilai) => nilai !== null && typeof nilai === 'object' && !Array.isArray(nilai);
const angka = (nilai) => (typeof nilai === 'number' && Number.isFinite(nilai) ? nilai : null);
const teksAda = (nilai) => (typeof nilai === 'string' && nilai.trim() ? nilai : null);

// Istilah lama dari server, disusun dari dua bagian agar berkas layar tidak memuat kata itu sebagai teks tampil.
const ISTILAH_LAMA = new RegExp(`\\b${'sis'}${'wa'}`, 'gi');
/** Kalimat dari server memakai istilah lama untuk murid; layar memakai "murid". Hanya kata utuh yang diganti. */
export const keMurid = (teks) => (typeof teks === 'string' ? teks : '')
  .replace(ISTILAH_LAMA, (kata) => (kata[0] === 'S' ? 'Murid' : 'murid'));

function teksPeringatan({ kode, teks }) {
  if (Object.hasOwn(TEKS_PERINGATAN, kode)) return TEKS_PERINGATAN[kode];
  if (Object.hasOwn(TEKS_PERINGATAN_BERJUMLAH, kode)) {
    return TEKS_PERINGATAN_BERJUMLAH[kode](/^\d+/.exec(String(teks))?.[0] ?? 'Beberapa');
  }
  return PESAN_PERINGATAN_UMUM;
}

// Ambang "hampir sama" sama dengan server (AMBANG_HAMPIR_SAMA): kurang dari setengah poin.
const AMBANG_HAMPIR_SAMA = 0.5;
const ARAH_SAH = Object.freeze(['NAIK', 'TURUN', 'HAMPIR_SAMA']);

/** `{ poin, arah }` dari server; arah yang tidak ada atau asing diturunkan dari tanda poin. null bila tanpa poin. */
function susunSelisih(selisih) {
  if (!adalahObjek(selisih)) return null;
  const poin = angka(selisih.poin);
  if (poin === null) return null;
  if (ARAH_SAH.includes(selisih.arah)) return { poin, arah: selisih.arah };
  if (Math.abs(poin) < AMBANG_HAMPIR_SAMA) return { poin, arah: 'HAMPIR_SAMA' };
  return { poin, arah: poin > 0 ? 'NAIK' : 'TURUN' };
}

const NAMA_BERKAS_AMAN = /^[\w.-]{1,200}\.pdf$/;
const namaBerkasAman = (nama) => (typeof nama === 'string' && NAMA_BERKAS_AMAN.test(nama) && !nama.includes('..') ? nama : null);

function susunTemuan(daftar) {
  return daftar
    .filter((t) => adalahObjek(t) && teksAda(t.kalimat))
    .map((t) => ({
      kode: String(t.kode ?? ''), tingkat: t.tingkat === 'perhatian' ? 'perhatian' : 'info', kalimat: keMurid(t.kalimat),
    }));
}

function susunPertanyaan(daftar) {
  return daftar
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => adalahObjek(p) && teksAda(p.pertanyaan))
    .map(({ p, i }) => ({
      no: Number.isInteger(p.no) ? p.no : i + 1, pertanyaan: keMurid(p.pertanyaan), pengaruh: keMurid(teksAda(p.pengaruh) ?? ''),
    }));
}

/** Daftar siap tampil dari server; tanpa `catatan[]` (backend lama) dipakai peringatan lama yang sudah diubah ke kalimat sehari-hari. */
function susunCatatan(badan, peringatan) {
  if (!Array.isArray(badan.catatan)) return peringatan.map(({ kode, teks }) => ({ kode, kalimat: teks }));
  const lihat = new Set();
  return badan.catatan
    .filter((c) => adalahObjek(c) && teksAda(c.kode) && teksAda(c.kalimat))
    .filter((c) => !lihat.has(c.kode) && lihat.add(c.kode))
    .map((c) => ({ kode: c.kode, kalimat: keMurid(c.kalimat) }));
}

export const KETERANGAN_PERSEN_CADANGAN = 'Persen hadir menghitung terlambat sebagai hadir.';

/**
 * Pemisahan Hadir (tepat waktu) dan Terlambat untuk tile Gerbang, atau null bila layar harus memakai tata letak lama:
 * server lama tanpa kuncinya, kunci bukan angka, atau `hadir` tidak ada atau bukan angka, atau jumlahnya tidak sama dengan `hadir` (hadir sudah termasuk terlambat).
 */
export function pemisahanHadir(gerbang) {
  const tepatWaktu = angka(gerbang?.hadirTepatWaktu);
  const terlambat = angka(gerbang?.terlambat);
  if (tepatWaktu === null || terlambat === null || tepatWaktu < 0 || terlambat < 0) return null;
  const hadir = angka(gerbang.hadir);
  if (hadir === null || tepatWaktu + terlambat !== hadir) return null;
  return { tepatWaktu, terlambat };
}

/** Jawaban GET /laporan-bulanan menjadi ringkasan layar; null bila bentuknya tidak dikenali. */
export function susunRingkasan(badan) {
  const {
    meta, hari, gerbang, mapel, temuan, pertanyaan,
  } = adalahObjek(badan) ? badan : {};
  if (![meta, hari, gerbang, mapel].every(adalahObjek) || !Array.isArray(temuan) || !Array.isArray(pertanyaan)) return null;

  const peringatan = (Array.isArray(meta.peringatan) ? meta.peringatan : [])
    .filter(adalahObjek)
    .map((p) => ({ kode: String(p.kode), teks: teksPeringatan(p) }));
  if (meta.semester === null) peringatan.push({ kode: 'TANPA_SEMESTER', teks: PESAN_TANPA_SEMESTER });

  const temuanTampil = susunTemuan(temuan);
  const bulan = teksAda(meta.bulan);
  return {
    bulan,
    label: teksAda(meta.label) ?? (bulan ? labelBulanPanjang(bulan) : ''),
    sementara: meta.sementara === true,
    sampaiTanggal: teksAda(meta.sampaiTanggal),
    dataSedikit: meta.dataSedikit === true,
    namaBerkas: namaBerkasAman(meta.namaBerkas),
    bulanSebelumnya: teksAda(meta.bulanSebelumnya),
    // Jam pulang hari ini belum lewat, jadi presensi gerbang hari ini belum masuk angka (server lama tanpa kunci ini).
    ...(meta.hariIniMenunggu === true ? { hariIniMenunggu: true } : {}),
    gerbang: {
      persen: angka(gerbang.persen),
      hadir: angka(gerbang.hadir),
      hadirTepatWaktu: angka(gerbang.hadirTepatWaktu),
      terlambat: angka(gerbang.terlambat),
      keteranganPersen: keMurid(teksAda(meta.definisi?.keteranganPersen) ?? KETERANGAN_PERSEN_CADANGAN),
      kesempatan: angka(gerbang.kesempatan),
      murid: angka(gerbang.populasi),
      hariWajib: angka(hari.hariWajib),
      hariSekolah: angka(hari.hariSekolahKalender),
    },
    mapel: {
      guruMengisi: angka(mapel.guruTerjadwalMengisi),
      guruTerjadwal: angka(mapel.guruTerjadwal),
      slotTerisi: angka(mapel.slotTerisi),
      slotTerjadwal: angka(mapel.slotTerjadwal),
      persen: angka(mapel.persen),
    },
    selisih: { gerbang: susunSelisih(gerbang.selisihBulanLalu), mapel: susunSelisih(mapel.selisihBulanLalu) },
    lampiran: {
      1: angka(gerbang.hadirPenuh?.jumlah),
      2: angka(gerbang.tidakPernahMemindai?.jumlah),
      3: angka(gerbang.jarangMemindai?.jumlah),
    },
    temuan: temuanTampil,
    pertanyaan: susunPertanyaan(pertanyaan),
    jumlahTemuan: temuan.length,
    jumlahPerhatian: temuanTampil.filter((t) => t.tingkat === 'perhatian').length,
    jumlahPertanyaan: pertanyaan.length,
    peringatan,
    catatan: susunCatatan(badan, peringatan),
    // Tanpa satu pun catatan: tidak ada hari gerbang, tidak ada hadir manual, dan tidak ada absensi mapel.
    kosong: gerbang.kesempatan === 0 && !gerbang.alternatifSemuaHariWajib && mapel.slotTerisi === 0,
  };
}

export const PESAN_BELUM_ADA_CATATAN = 'Belum ada catatan kehadiran pada bulan ini.';

const FORMAT_ANGKA = new Intl.NumberFormat('id-ID');
export const tulisAngka = (nilai) => (nilai === null || nilai === undefined ? '-' : FORMAT_ANGKA.format(nilai));
const FORMAT_PERSEN = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

/** Satu desimal, koma Indonesia; angka di bawah 100 tidak pernah dibulatkan menjadi 100. null menjadi "-", bukan 0. */
export function persenTampil(nilai) {
  const n = angka(nilai);
  if (n === null) return '-';
  const bulat = Math.round(n * 10) / 10;
  return FORMAT_PERSEN.format(n < 100 && bulat >= 100 ? 99.9 : bulat);
}

const KATA_ARAH = Object.freeze({ NAIK: ['up', 'Naik'], TURUN: ['dn', 'Turun'] });

/** Penanda selisih: `jenis` up, dn, atau eq, dan teksnya. null bila tidak ada pembanding. `labelLalu`: "November 2026". */
export function selisihTampil(selisih, labelLalu) {
  if (!selisih || !labelLalu) return null;
  const lalu = labelSingkatBulan(labelLalu);
  const kata = KATA_ARAH[selisih.arah];
  if (!kata) return { jenis: 'eq', teks: `Hampir sama dengan ${lalu}` };
  return { jenis: kata[0], teks: `${kata[1]} ${persenTampil(Math.abs(selisih.poin))} poin dari ${lalu}` };
}

const STATUS_KARTU = Object.freeze({
  SEMENTARA: { jenis: 'w', teks: 'Sementara' },
  DATA_SEDIKIT: { jenis: 'w', teks: 'Data sedikit' },
});
export const statusKartu = (status) => STATUS_KARTU[status] ?? { jenis: 'i', teks: 'Selesai' };

/**
 * Kode status bulan yang terbuka: dari laporannya bila sudah ada, kalau belum dari tanda `sementara` pada daftar bulan.
 * Data sedikit mengalahkan sementara, seperti status kartu pada ringkasan tahun.
 */
export function statusLaporan(ringkasan, sementaraDaftar = false) {
  if (!ringkasan) return sementaraDaftar ? 'SEMENTARA' : 'SELESAI';
  if (ringkasan.dataSedikit) return 'DATA_SEDIKIT';
  return ringkasan.sementara ? 'SEMENTARA' : 'SELESAI';
}

// ---------------------------------------------------------------------------------------------
// Daftar bulan dan ringkasan tahun (dari server)
// ---------------------------------------------------------------------------------------------

const BENTUK_BULAN = /^\d{4}-(0[1-9]|1[0-2])$/;
const bulanSah = (nilai) => typeof nilai === 'string' && BENTUK_BULAN.test(nilai);

/** GET /laporan-bulanan/bulan. Daftar kosong adalah keadaan sah ("Belum ada laporan"); bentuk asing menjadi null. */
export function susunDaftarBulan(badan) {
  if (!adalahObjek(badan) || !Array.isArray(badan.bulan)) return null;
  const bulan = badan.bulan
    .filter((b) => adalahObjek(b) && bulanSah(b.bulan))
    .map((b) => ({ bulan: b.bulan, label: teksAda(b.label) ?? labelBulanPanjang(b.bulan), sementara: b.sementara === true }));
  const tahun = (Array.isArray(badan.tahun) ? badan.tahun : [])
    .filter((t) => adalahObjek(t) && Number.isInteger(t.tahun))
    .map((t) => ({ tahun: t.tahun, jumlahBulan: angka(t.jumlah_bulan) ?? 0 }));
  return {
    terawal: bulanSah(badan.bulan_terawal) ? badan.bulan_terawal : null,
    terbaru: bulanSah(badan.bulan_terbaru) ? badan.bulan_terbaru : null,
    tahun,
    bulan,
  };
}

/** Tahun untuk tab pemilih bulan: dari server; bila tidak ada diturunkan dari daftar bulan. Terbaru dulu. */
export function tahunPilihan(daftar) {
  if (!daftar) return [];
  if (daftar.tahun.length) return daftar.tahun;
  const hitung = new Map();
  daftar.bulan.forEach((b) => hitung.set(Number(b.bulan.slice(0, 4)), (hitung.get(Number(b.bulan.slice(0, 4))) ?? 0) + 1));
  return [...hitung].map(([tahun, jumlahBulan]) => ({ tahun, jumlahBulan })).sort((a, b) => b.tahun - a.tahun);
}

/** GET /laporan-bulanan/ringkasan?tahun=: kartu tiap bulan. Persen boleh null (tanpa hari wajib), bukan 0. */
export function susunRingkasanTahun(badan) {
  if (!adalahObjek(badan) || !Array.isArray(badan.bulan)) return null;
  return {
    tahun: Number.isInteger(badan.tahun) ? badan.tahun : null,
    bulan: badan.bulan
      .filter((b) => adalahObjek(b) && bulanSah(b.bulan))
      .map((b) => ({
        bulan: b.bulan,
        label: teksAda(b.label) ?? labelBulanPanjang(b.bulan),
        status: typeof b.status === 'string' ? b.status : 'SELESAI',
        gerbangPersen: angka(b.gerbang_persen),
        mapelPersen: angka(b.mapel_persen),
        jumlahTemuan: angka(b.jumlah_temuan) ?? 0,
        jumlahPerhatian: angka(b.jumlah_perlu_perhatian) ?? 0,
        jumlahPertanyaan: angka(b.jumlah_pertanyaan) ?? 0,
      })),
  };
}
