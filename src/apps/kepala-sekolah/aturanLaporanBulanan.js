// Aturan murni Laporan Bulanan kepala sekolah: pilihan bulan, lampiran, nama berkas, dan penyusun ringkasan layar.
// Tanpa React dan tanpa axios. Semua angka dihitung server; berkas ini hanya memilih, memberi label, dan menata.
// Kontrak: operasional.MD backend bagian 50.
//
// Privasi: jawaban server memuat nama murid dan guru. Ringkasan hasil `susunRingkasan` hanya berisi angka, hitungan, dan
// peringatan, sehingga tidak ada nama yang tinggal di cache atau layar.

import { NAMA_BULAN } from '../agenda-akademik/aturanAgenda.js';
import { formatPersen } from './aturanKepalaSekolah.js';

/** Banyak bulan lampau yang dapat dipilih. */
export const BULAN_LAMPAU_MAKS = 24;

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

/** Bulan lalu menurut tanggal hari ini di zona sekolah. */
export const bulanBawaan = (hariIni) => geserBulanTeks(hariIni.slice(0, 7), -1);

/** 'lampau', 'berjalan', atau 'depan' terhadap bulan hari ini. */
export function statusBulan(bulan, hariIni) {
  const bulanIni = hariIni.slice(0, 7);
  if (bulan === bulanIni) return 'berjalan';
  return bulan > bulanIni ? 'depan' : 'lampau';
}

/** Bulan depan, bulan berjalan, lalu bulan lampau dari yang terbaru. */
export function pilihanBulan(hariIni) {
  const bulanIni = hariIni.slice(0, 7);
  return Array.from({ length: BULAN_LAMPAU_MAKS + 2 }, (_v, i) => {
    const nilai = geserBulanTeks(bulanIni, 1 - i);
    return { nilai, label: labelBulanPanjang(nilai) };
  });
}

/** Peringatan untuk bulan yang datanya belum lengkap; null untuk bulan lampau. */
export function peringatanBulan(bulan, hariIni) {
  const status = statusBulan(bulan, hariIni);
  if (status === 'berjalan') {
    return `Data belum lengkap: ${labelBulanPanjang(bulan)} masih berjalan, jadi angkanya hanya sampai hari ini.`;
  }
  if (status === 'depan') {
    return `Data belum lengkap: ${labelBulanPanjang(bulan)} belum berjalan, jadi belum ada laporan yang dapat diunduh.`;
  }
  return null;
}

export const LAMPIRAN = Object.freeze([
  { nomor: 1, label: 'Lampiran 1: urutan jam datang murid yang hadir penuh' },
  { nomor: 2, label: 'Lampiran 2: murid yang belum pernah memindai di gerbang' },
  { nomor: 3, label: 'Lampiran 3: murid yang jarang memindai di gerbang' },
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

function teksPeringatan({ kode, teks }) {
  if (Object.hasOwn(TEKS_PERINGATAN, kode)) return TEKS_PERINGATAN[kode];
  if (Object.hasOwn(TEKS_PERINGATAN_BERJUMLAH, kode)) {
    return TEKS_PERINGATAN_BERJUMLAH[kode](/^\d+/.exec(String(teks))?.[0] ?? 'Beberapa');
  }
  return PESAN_PERINGATAN_UMUM;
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

  return {
    gerbang: {
      persen: angka(gerbang.persen),
      hadir: angka(gerbang.hadir),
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
    jumlahTemuan: temuan.length,
    jumlahPertanyaan: pertanyaan.length,
    peringatan,
    // Tanpa satu pun catatan: tidak ada hari gerbang, tidak ada hadir manual, dan tidak ada absensi mapel.
    kosong: gerbang.kesempatan === 0 && !gerbang.alternatifSemuaHariWajib && mapel.slotTerisi === 0,
  };
}

export const PESAN_BELUM_ADA_CATATAN = 'Belum ada catatan kehadiran pada bulan ini.';

const FORMAT_ANGKA = new Intl.NumberFormat('id-ID');
const tulisAngka = (nilai) => (nilai === null ? '-' : FORMAT_ANGKA.format(nilai));

/** Angka utama ringkasan; kalimat di bawah tiap angka menjelaskan pembaginya. */
export const susunAngkaUtama = ({
  gerbang, mapel, jumlahTemuan, jumlahPertanyaan,
}) => [
  {
    label: 'Kehadiran di gerbang',
    nilai: formatPersen(gerbang.persen),
    bantu: gerbang.persen === null
      ? 'Belum ada pemindaian di gerbang.'
      : `${tulisAngka(gerbang.hadir)} hadir dari ${tulisAngka(gerbang.kesempatan)} kesempatan, ${tulisAngka(gerbang.murid)} murid`,
  },
  {
    label: 'Hari wajib memindai',
    nilai: tulisAngka(gerbang.hariWajib),
    bantu: `Dari ${tulisAngka(gerbang.hariSekolah)} hari sekolah di kalender`,
  },
  {
    label: 'Guru yang jadwalnya terisi absensi',
    nilai: `${tulisAngka(mapel.guruMengisi)} dari ${tulisAngka(mapel.guruTerjadwal)}`,
    bantu: 'Guru yang punya jadwal mengajar bulan ini',
  },
  {
    label: 'Absensi mata pelajaran terisi',
    nilai: formatPersen(mapel.persen),
    bantu: `${tulisAngka(mapel.slotTerisi)} dari ${tulisAngka(mapel.slotTerjadwal)} jam pelajaran terjadwal`,
  },
  { label: 'Temuan', nilai: tulisAngka(jumlahTemuan), bantu: 'Dijelaskan di dalam PDF' },
  { label: 'Pertanyaan untuk dikonfirmasi', nilai: tulisAngka(jumlahPertanyaan), bantu: 'Perlu dijawab pihak sekolah' },
];
