// Sumber sesi mengajar hari ini (GET monitoring/absensi-mapel-hari-ini) dan D: POST monitoring/sesi/ingatkan.
import { teksServerAman } from '../../../../utils/hasilTidakPasti.js';
import { jamTampil, menitDariJam } from '../aturan/waktu.js';

export const JALUR_SESI = '/api/v1/admin-sekolah/monitoring/absensi-mapel-hari-ini';
export const JALUR_INGATKAN = '/api/v1/admin-sekolah/monitoring/sesi/ingatkan';
export const BARIS_SESI = 8;

/**
 * Jam tanpa mata pelajaran (istirahat, salat: `tipe: 'non_mapel'`) bukan sesi mengajar. Bidang `hadir` server adalah
 * jumlah SEMUA baris absensi, jadi sengaja tidak dipetakan.
 */
export function petakanSesi(baris) {
  return (Array.isArray(baris) ? baris : []).filter((s) => s?.tipe !== 'non_mapel').map((s, i) => ({
    kunci: s.jadwal_id ? `j:${s.jadwal_id}` : `b:${i}:${s.jam_mulai}:${s.nama_kelas}`,
    jadwalId: s.jadwal_id ?? null,
    jamMulai: s.jam_mulai ?? '',
    jamSelesai: s.jam_selesai ?? '',
    kelas: s.nama_kelas || '-',
    mapel: s.nama_mapel || '-',
    guru: s.nama_guru || '-',
    statusServer: String(s.status ?? ''),
    guruNonaktif: s.guru_nonaktif === true,
    tercatat: Number(s.tercatat) > 0,
    diingatkanPada: s.diingatkan_pada ?? null,
    // Server lama belum mengirim `wajib_isi`; tanpa bidang itu semua sesi diperlakukan wajib.
    ...(s.wajib_isi === false && { wajibIsi: false }),
  }));
}

export const LABEL_STATUS_SESI = Object.freeze({
  belum_diisi: 'Belum diisi',
  berlangsung: 'Berlangsung',
  belum_mulai: 'Belum mulai',
  terisi: 'Sudah diisi',
  nonaktif: 'Guru nonaktif',
});

/**
 * Status server diutamakan untuk yang sudah pasti; sisanya menurut jam sekolah saat ini, dengan batas yang sama dengan
 * server: pada menit `jam_selesai` sesi masih berlangsung.
 */
export function klasifikasiSesi(sesi, menitSekarang) {
  if (sesi.tercatat || /^sudah diisi$/i.test(sesi.statusServer)) return 'terisi';
  if (sesi.guruNonaktif || /nonaktif/i.test(sesi.statusServer)) return 'nonaktif';
  if (/belum diisi/i.test(sesi.statusServer)) return 'belum_diisi';
  const mulai = menitDariJam(sesi.jamMulai);
  const selesai = menitDariJam(sesi.jamSelesai);
  if (selesai !== null && menitSekarang > selesai) return 'belum_diisi';
  if (mulai !== null && menitSekarang >= mulai) return 'berlangsung';
  return 'belum_mulai';
}

const URUTAN = ['belum_diisi', 'berlangsung', 'belum_mulai', 'terisi', 'nonaktif'];

/** Tidak wajib diisi: tidak perlu perhatian, jadi tidak naik ke atas. */
const peringkat = (s) => URUTAN.indexOf(s.status === 'belum_diisi' && s.wajibIsi === false ? 'belum_mulai' : s.status);

/** Semua sesi dengan `status` dan `lewatMenit`, yang perlu perhatian di atas, lalu menurut jam dan kelas. */
export function urutkanSesi(daftar, menitSekarang) {
  return daftar
    .map((s) => {
      const status = klasifikasiSesi(s, menitSekarang);
      const selesai = menitDariJam(s.jamSelesai);
      const lewatMenit = status === 'belum_diisi' && selesai !== null ? Math.max(0, menitSekarang - selesai) : null;
      return { ...s, status, lewatMenit };
    })
    .sort((a, b) => (
      peringkat(a) - peringkat(b)
      || (menitDariJam(a.jamMulai) ?? 0) - (menitDariJam(b.jamMulai) ?? 0)
      || a.kelas.localeCompare(b.kelas, 'id', { numeric: true })
    ));
}

/** Delapan baris kartu: "Sudah diisi" dan "Guru nonaktif" hanya mengisi sisa tempat. */
export const pilihSesi = (terurut, jumlah = BARIS_SESI) => terurut.slice(0, jumlah);

export function catatanSesi(ditampilkan, total) {
  if (ditampilkan >= total) return `Menampilkan ${total} sesi.`;
  return `Menampilkan ${ditampilkan} dari ${total} sesi. Yang belum diisi dan sedang berlangsung ada di atas.`;
}

export const rentangJam = (sesi) => (
  sesi.jamSelesai ? `${jamTampil(sesi.jamMulai)} sampai ${jamTampil(sesi.jamSelesai)}` : jamTampil(sesi.jamMulai)
);

const PESAN_INGATKAN = Object.freeze({
  SUDAH_DIISI: 'Sesi ini sudah diisi.',
  BELUM_MULAI: 'Sesi ini belum mulai.',
  TIDAK_WAJIB: 'Sesi ini tidak wajib diisi hari ini.',
  GURU_NONAKTIF: 'Guru sesi ini sudah nonaktif.',
  GURU_TANPA_AKUN: 'Guru ini belum punya akun aplikasi, jadi pengingat tidak bisa dikirim.',
  // Satu per sesi tiap 30 menit, juga batas harian per guru dan batas per jam per admin.
  TERLALU_SERING: 'Batas pengingat tercapai. Coba lagi nanti.',
  ISIAN_TIDAK_SAH: 'Pengingat tidak bisa dikirim untuk sesi ini. Muat ulang daftar sesi.',
  PENGINGAT_DIMATIKAN: 'Pengingat sedang dimatikan.',
  LAYANAN_SEMENTARA: 'Layanan pengingat sedang tidak tersedia. Coba lagi sebentar lagi.',
});

export function pesanGalatIngatkan(galat) {
  const respons = galat?.response;
  if (!respons) return 'Pengiriman pengingat belum dapat dipastikan. Periksa koneksi lalu muat ulang.';
  const { status, data } = respons;
  if (PESAN_INGATKAN[data?.kode]) return PESAN_INGATKAN[data.kode];
  if (status === 429) return PESAN_INGATKAN.TERLALU_SERING;
  if (status === 503) return 'Layanan pengingat sedang tidak tersedia. Coba lagi sebentar lagi.';
  if (status === 404) {
    return data?.kode ? 'Sesi ini tidak ditemukan. Muat ulang daftar sesi.' : 'Fitur pengingat belum tersedia.';
  }
  return teksServerAman(data?.msg) ?? 'Pengingat belum dapat dikirim.';
}

/** Jawaban D: `{ diantrekan, dikirim_pada, boleh_lagi_pada }`, boleh terbungkus `data`. */
export function petakanIngatkan(badan) {
  const data = badan?.data ?? badan;
  if (data?.diantrekan !== true) return null;
  return { dikirimPada: data.dikirim_pada ?? null, bolehLagiPada: data.boleh_lagi_pada ?? null };
}

export const JEDA_INGATKAN_MS = 30 * 60 * 1000;

/**
 * Waktu pengingat boleh dikirim lagi (ms), atau null. `diingatkan_pada` baru terisi setelah antrean server diproses,
 * jadi `boleh_lagi_pada` dari jawaban kiriman (`dariKiriman`) ikut diperhitungkan.
 */
export function bolehIngatkanPada(sesi, dariKiriman, sekarang = Date.now()) {
  const calon = [Date.parse(dariKiriman ?? ''), Date.parse(sesi.diingatkanPada ?? '') + JEDA_INGATKAN_MS]
    .filter((waktu) => waktu > sekarang);
  return calon.length ? Math.max(...calon) : null;
}
