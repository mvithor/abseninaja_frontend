// Aturan dan kalimat daftar sesi (kepala, kartu, spanduk, saringan, keadaan). Tanpa React.
import { formatAngka } from '../../dasbor/sumber/muat.js';
import { OPSI_STATUS, hitungStatus, judulTanggal, opsiGuru, opsiKelas, opsiMapel, tanggalRingkas } from '../aturan.js';

export const BATAS_PER_KELOMPOK = 8;

export const KARTU = Object.freeze([
  Object.freeze({ status: 'berlangsung', label: 'Berlangsung', keterangan: 'sesi sedang berjalan' }),
  Object.freeze({ status: 'belum_diisi', label: 'Belum diisi', keterangan: 'sesi lewat tanpa absensi' }),
  Object.freeze({ status: 'sudah_diisi', label: 'Sudah diisi', keterangan: 'absensi sudah masuk' }),
  Object.freeze({ status: 'belum_mulai', label: 'Belum mulai', keterangan: 'sesi menyusul hari ini' }),
]);

export const keteranganKartu = (status, hariIni) => (
  status === 'belum_mulai' && !hariIni ? 'sesi belum dimulai' : KARTU.find((k) => k.status === status).keterangan
);

/** Mengetuk kartu yang sedang menyaring mengembalikan saringan status ke bawaan. */
export const pilihKartu = (statusKini, status) => (statusKini === status ? 'butuh' : status);

const SEBAB_PENGGANTI = [['nonaktif', 'guru nonaktif'], ['berhalangan', 'guru izin atau sakit']];

/**
 * `{ judul, teks }` dari hasil `ringkasPengganti`; null bila tidak ada sesi yang menunggu pengganti. Tanpa nama guru.
 * Bila server tidak menyebut gurunya, sebabnya disebut tanpa angka.
 */
export function kalimatPengganti(ringkas) {
  if (!ringkas.jumlah) return null;
  const sebab = SEBAB_PENGGANTI
    .filter(([kunci]) => ringkas[kunci].sesi > 0)
    .map(([kunci, sebutan]) => (ringkas[kunci].guru ? `${formatAngka(ringkas[kunci].guru)} ${sebutan}` : sebutan))
    .join(', ');
  return {
    judul: `${formatAngka(ringkas.jumlah)} sesi menunggu pengganti.`,
    teks: ringkas.sebabTidakDiketahui ? 'Sebagian jam masih menunggu pengganti.' : `${sebab.charAt(0).toUpperCase()}${sebab.slice(1)}. Pengingat tidak dikirim.`,
  };
}

/**
 * Mengapa daftar kosong: 'semuaDiisi' | 'belumMulai' | 'takCocok'; null bila ada baris. `lingkup` = sesi sesudah saringan
 * kelas, guru, dan mapel.
 */
export function jenisKosong(lingkup, status, jumlahBaris) {
  if (jumlahBaris) return null;
  if (status !== 'butuh' || !lingkup.length) return 'takCocok';
  const hitung = hitungStatus(lingkup);
  // Status di luar kontrak tidak boleh diaku "sudah diisi".
  if (hitung.sudah_diisi + hitung.belum_mulai !== hitung.total) return 'takCocok';
  return hitung.sudah_diisi ? 'semuaDiisi' : 'belumMulai';
}

/** `{ judul, teks, aksi }` untuk blok kosong di dalam kartu daftar. */
export function teksKosong(jenis, { lingkup, tanggal }) {
  if (jenis === 'takCocok') {
    const pada = tanggalRingkas(tanggal);
    return {
      judul: 'Tidak ada sesi yang cocok',
      teks: `Tidak ada sesi dengan saringan ini${pada && ` pada ${pada}`}. Longgarkan atau atur ulang saringan.`,
      aksi: 'Atur ulang saringan',
    };
  }
  const belumMulai = hitungStatus(lingkup).belum_mulai;
  const aksi = `Lihat semua sesi (${lingkup.length})`;
  if (jenis === 'belumMulai') {
    return { judul: 'Belum ada sesi yang mulai', teks: `${belumMulai} sesi belum mulai, jadi belum ada yang perlu diisi.`, aksi };
  }
  return {
    judul: 'Semua sesi yang sudah berlangsung sudah diisi',
    teks: [
      'Tidak ada sesi yang belum diisi dan tidak ada sesi yang sedang berlangsung.',
      belumMulai > 0 && `${belumMulai} sesi lain belum mulai.`,
    ].filter(Boolean).join(' '),
    aksi,
  };
}

/** Batas 8 baris per kelompok jam hanya berlaku pada "Semua status" yang belum dibuka. */
export function batasiKelompok(baris, status, terbuka) {
  const tampil = status === 'semua' && !terbuka ? baris.slice(0, BATAS_PER_KELOMPOK) : baris;
  return { tampil, sisa: baris.length - tampil.length };
}

const pilihanKosong = (teks) => Object.freeze({ nilai: '', teks });

/** Pilihan saringan beserta namanya, supaya tetap terbaca di tanggal yang tidak memuatnya. */
export const PILIHAN_AWAL = Object.freeze({
  kelas: pilihanKosong('Semua kelas'),
  guru: pilihanKosong('Semua guru'),
  mapel: pilihanKosong('Semua mata pelajaran'),
  status: 'butuh',
});

export const saringanDari = (pilihan) => ({
  kelasId: pilihan.kelas.nilai, guruId: pilihan.guru.nilai, mapelId: pilihan.mapel.nilai, status: pilihan.status,
});

function lengkapi(awal, opsi, terpilih) {
  const semua = [awal, ...opsi];
  if (!semua.some((o) => o.nilai === terpilih.nilai)) semua.push(terpilih);
  return semua.map((o) => (o.jenis === 'judul' ? o : { ...o, dipilih: o.nilai === terpilih.nilai }));
}

export function susunOpsiKelas(daftar, terpilih) {
  const kelas = opsiKelas(daftar);
  const berjurusan = kelas.some((k) => k.jurusan);
  const baris = [];
  let judul = null;
  kelas.forEach(({ nilai, teks, jurusan }) => {
    const kepala = jurusan ? `Program ${jurusan}` : 'Lainnya';
    if (berjurusan && kepala !== judul) {
      judul = kepala;
      baris.push({ nilai: `judul:${kepala}`, teks: kepala, jenis: 'judul' });
    }
    baris.push({ nilai, teks });
  });
  return lengkapi(PILIHAN_AWAL.kelas, baris, terpilih);
}

export const susunOpsiGuru = (daftar, terpilih) => lengkapi(PILIHAN_AWAL.guru, opsiGuru(daftar), terpilih);
export const susunOpsiMapel = (daftar, terpilih) => lengkapi(PILIHAN_AWAL.mapel, opsiMapel(daftar), terpilih);
export const susunOpsiStatus = (status) => OPSI_STATUS.map((o) => ({ ...o, dipilih: o.nilai === status }));

/** `meta.keteranganLibur` berasal dari server dan tampil sebagai teks biasa. */
export const teksLibur = (meta, tanggal) => [
  `${judulTanggal(tanggal)} tercatat sebagai hari libur${meta.keteranganLibur ? ` (${meta.keteranganLibur})` : ''}.`,
  'Sesi tidak dibuat dan tidak ada yang perlu diisi guru.',
].join(' ');

// Server juga menjawab `tanpa_sesi` untuk tanggal di luar semester aktif, jadi teksnya tidak mengaku jadwalnya ada.
export const teksTanpaSesi = (tanggal) => (
  `Sesi harian dibuat otomatis dari jadwal pelajaran semester aktif. Tidak ada sesi untuk ${judulTanggal(tanggal)}. `
  + 'Tanggal di luar semester aktif juga tidak punya sesi.'
);

/** Langkah penyiapan 4 (kelas) dan 7 (mata pelajaran dan guru pengampu); null bila server tidak menyatakannya. */
const bahanJadwalAda = (penyiapan) => (
  penyiapan?.langkah instanceof Set ? penyiapan.langkah.has(4) && penyiapan.langkah.has(7) : null
);

/**
 * Tiga langkah keadaan "belum ada jadwal". `keadaan`: 'selesai' | 'kini' | 'biasa' | 'terkunci'. "Selesai" hanya bila
 * benar diketahui dari sumber penyiapan.
 */
export function langkahJadwal(penyiapan) {
  const ada = bahanJadwalAda(penyiapan);
  const langkah = (judul, teks, keadaan, lain) => ({
    judul, teks, keadaan, tanda: { selesai: 'Selesai', kini: 'Langkah berikut' }[keadaan] ?? null, ...lain,
  });
  return [
    langkah(
      'Tambah kelas dan mata pelajaran',
      ada
        ? 'Kelas dan mata pelajaran sudah ada. Lewati bila sudah dikerjakan.'
        : 'Kelas, mata pelajaran, dan guru pengampu menjadi bahan jadwal. Lewati bila sudah dikerjakan.',
      ada ? 'selesai' : ada === false ? 'kini' : 'biasa',
    ),
    langkah(
      'Susun jadwal pelajaran',
      'Tentukan guru, kelas, hari, dan jam untuk tiap mata pelajaran.',
      ada === false ? 'biasa' : 'kini',
      { aksiJadwal: true },
    ),
    langkah(
      'Sesi harian dibuat otomatis',
      'Setelah jadwal ada, sesi tiap hari muncul di halaman ini tanpa perlu dibuat satu per satu.',
      'terkunci',
    ),
  ];
}
