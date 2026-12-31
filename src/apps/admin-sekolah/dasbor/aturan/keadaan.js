// Keadaan halaman dasbor (sekolah baru, menunggu absensi pertama, hari libur) dan teks turunannya. Tanpa React.
// Semuanya dibaca dari jawaban yang sudah dimuat halaman; tidak ada permintaan tambahan dan tidak ada tebakan.
import { NAMA_BULAN, adalahYMD } from '../../../agenda-akademik/aturanAgenda.js';
import { formatPersen, persenHadir } from '../sumber/ringkasan.js';
import { formatAngka } from '../sumber/muat.js';
import { jamTampil, menitDariJam, namaHari, tanggalPendek } from './waktu.js';

// Dua pertanyaan yang berbeda (terlambat sudah termasuk hadir):
// - ada yang pernah memindai atau dicatat orang (hadir, sakit, izin), untuk menentukan sekolah sudah berjalan;
// - ada catatan apa pun, termasuk tanpa keterangan, untuk menentukan datanya ditampilkan.
// Penanda alpa berjalan di setiap sekolah yang jam alpanya terisi, juga yang belum pernah memindai, jadi tanpa keterangan
// bukan bukti sekolah sudah berjalan.
const adaKehadiran = (hari) => (hari?.hadir ?? 0) + (hari?.sakit ?? 0) + (hari?.izin ?? 0) > 0;
const adaCatatan = (hari) => adaKehadiran(hari) || (hari?.tanpaKeterangan ?? 0) > 0;

/** Ringkasan yang boleh dipakai: ada isinya dan bertanggal hari ini. */
const ringkasanHariIni = (ringkasan, hariIni) => (
  ringkasan?.hariIni && (!ringkasan.tanggal || ringkasan.tanggal === hariIni) ? ringkasan : null
);

/**
 * Sekolah sudah berjalan: server menyatakan pernah ada absensi, atau ada hadir, sakit, atau izin pada data tujuh hari
 * yang sudah dimuat halaman. Riwayat tanggal mana pun sah sebagai bukti.
 */
export const sudahBerjalan = (penyiapan, ringkasan) => penyiapan?.pernahAbsen === true
  || [ringkasan?.hariIni, ringkasan?.pembanding, ...(ringkasan?.seri ?? [])].some(adaKehadiran);

/**
 * `penyiapan`: jawaban penyiapan atau null (belum ada, 404, galat). `sesiAda`: daftar sesi hari ini berisi.
 *
 * - baru: penyiapan berjalan dan sekolah belum punya murid.
 * - awal: semester aktif dan murid sudah ada, penyiapan belum selesai, belum ada satu pun absensi tercatat.
 * - libur: bukan hari sekolah dan tidak ada sesi (hari ekstrakurikuler tetap punya sesi).
 */
export function susunKeadaan({ penyiapan = null, jumlahMurid = null, ringkasan, sesiAda = false, hariIni }) {
  const berjalan = Boolean(penyiapan && !penyiapan.selesai);
  const selesai = (n) => Boolean(penyiapan?.selesai || penyiapan?.langkah.has(n));
  const jalan = sudahBerjalan(penyiapan, ringkasan);
  const baru = berjalan && !jalan && !selesai(5) && jumlahMurid === 0;
  const kini = ringkasanHariIni(ringkasan, hariIni);
  const libur = Boolean(
    !baru && kini && !kini.hariIni.hariSekolah && !sesiAda
    && !(kini.hariIni.sesiWajib > 0) && !(kini.hariIni.sesiBelumDiisi > 0),
  );
  const awal = Boolean(
    !baru && !libur && !jalan && berjalan && selesai(2) && selesai(5) && kini
    && ![kini.hariIni, kini.pembanding, ...kini.seri].some(adaCatatan),
  );
  return {
    baru,
    awal,
    libur,
    perluTahunAjaran: baru && !selesai(2),
    /**
     * Jadwal belum ada: menurut penyiapan bila ada jawabannya, selain itu hanya bila murid memang nol. Pada sekolah
     * berjalan tanpa semester aktif, langkah 8 ikut "belum" walau jadwalnya ada, jadi tidak dipakai.
     */
    belumAdaJadwal: penyiapan && !(jalan && !selesai(2)) ? !selesai(8) : jumlahMurid === 0,
    jadwalSelesai: Boolean(penyiapan) && selesai(8),
    /** Belum pernah ada yang bisa ditindaklanjuti. */
    belumMulai: baru || awal || jumlahMurid === 0,
    jumlahMurid,
    sekolahBerikutnya: kini?.sekolahBerikutnya ?? null,
  };
}

/** Peringatan jam sekolah dari server; tidak diulang bila panel penuh sudah memuatnya di langkah 3. */
export function tampilPeringatanJam(ringkasan, penyiapan) {
  if (ringkasan?.jamSekolahBelumDiatur !== true) return false;
  return sudahBerjalan(penyiapan, ringkasan) || !(penyiapan && !penyiapan.selesai && !penyiapan.langkah.has(3));
}

/** Akhir baris statistik di kepala halaman; null berarti keterangan "Diperbarui" seperti biasa. */
export function akhirBarisKepala({ baru, awal, libur }) {
  if (baru) return 'Data belum diisi';
  if (libur) return 'Hari libur';
  return awal ? 'Belum ada absensi hari ini' : null;
}

const pukul = (jam) => (menitDariJam(jam) === null ? '' : ` pukul ${jamTampil(jam).replace(':', '.')}`);

/** 'Senin, 1 Feb pukul 07.00' (atau dengan tahun); '' bila server tidak mengirim hari sekolah berikutnya. */
export function teksSekolahBerikutnya(berikut, { tahun = false } = {}) {
  if (!adalahYMD(berikut?.tanggal)) return '';
  const [y, b, h] = berikut.tanggal.split('-').map(Number);
  const tanggal = tahun ? `${h} ${NAMA_BULAN[b - 1].slice(0, 3)} ${y}` : tanggalPendek(berikut.tanggal);
  return `${namaHari(berikut.tanggal)}, ${tanggal}${pukul(berikut.jamMulai)}`;
}

/** Hari sekolah terakhir sebelum hari ini yang punya angka menurut `ambil`. */
const hariTerakhir = (ringkasan, ambil) => [ringkasan.pembanding, ...ringkasan.seri]
  .filter((h) => h?.hariSekolah && h.tanggal && h.tanggal < ringkasan.tanggal && ambil(h) !== null)
  .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
  .at(-1) ?? null;

const TANPA_SESI = 'Tidak ada sesi hari ini';

const sel = (kunci, label, keterangan, nilai = '–', satuan = '') => ({ kunci, label, nilai, satuan, keterangan });

/** Strip hari libur: angka hari ini kosong, keterangannya angka hari sekolah terakhir. */
export function stripLibur(ringkasan) {
  const hadir = hariTerakhir(ringkasan, persenHadir);
  const persen = persenHadir(hadir);
  const jumlah = (bidang) => {
    const hari = hariTerakhir(ringkasan, (h) => h[bidang]);
    return hari ? `Terakhir ${namaHari(hari.tanggal)}: ${formatAngka(hari[bidang])} murid` : TANPA_SESI;
  };
  return [
    sel('hadir', 'Hadir hari ini', persen === null ? TANPA_SESI : `Terakhir ${namaHari(hadir.tanggal)}, ${tanggalPendek(hadir.tanggal)}: ${formatPersen(persen)}%`),
    sel('tanpaKeterangan', 'Tanpa keterangan', jumlah('tanpaKeterangan')),
    sel('terlambat', 'Terlambat', jumlah('terlambat')),
    sel('sesiBelumDiisi', 'Sesi belum diisi', TANPA_SESI, '0', 'sesi'),
  ];
}

const SETELAH_ABSENSI = 'Muncul setelah absensi pertama';

/** Strip sekolah baru dan strip menunggu absensi pertama. */
export function stripBelumAda({ baru }) {
  return [
    sel('hadir', 'Hadir hari ini', baru ? 'Belum ada murid terdaftar' : 'Belum ada absensi hari ini'),
    sel('tanpaKeterangan', 'Tanpa keterangan', SETELAH_ABSENSI),
    sel('terlambat', 'Terlambat', SETELAH_ABSENSI),
    sel('sesiBelumDiisi', 'Sesi belum diisi', 'Muncul setelah jadwal diatur'),
  ];
}
