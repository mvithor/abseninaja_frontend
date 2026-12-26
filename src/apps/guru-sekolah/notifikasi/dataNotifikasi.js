// Kotak masuk guru web (GET /guru/notifikasi, operasional 72.2): rute dan tautan ke halaman web yang ada. Pembacaan
// jawaban dan galatnya sama dengan kotak masuk admin (apps/notifikasi/kotakMasuk.js). Tanpa React.
import { validate as isUUID } from 'uuid';
import { AKAR_GURU, AKAR_WAKA } from '../../../theme/admin/rute.js';

export {
  bolehSegarkan, ditolak, gabungButir, halamanBerikutnya, intervalJumlah, LIMIT_NOTIFIKASI, petakanDaftar, uraiGalatNotifikasi,
} from '../../notifikasi/kotakMasuk.js';

export const API_NOTIFIKASI = '/api/v1/guru/notifikasi';
export const KUNCI_NOTIFIKASI = 'guru-notifikasi';

const TEMPLAT_BUKA_KUNCI = new Set(['PERANGKAT_AJAR_BUKA_KUNCI_DIBUKA', 'PERANGKAT_AJAR_BUKA_KUNCI_DITOLAK']);
const TEMPLAT_PENGADUAN_BK = new Set(['BK_PENGADUAN_BARU', 'BK_PENGADUAN_BALASAN']);
const DEEPLINK_PENGADUAN_BK = 'abseninaja://bk/pengaduan/';

const segmen = (nilai) => {
  const id = String(nilai ?? '').trim();
  // `.` dan `..` lolos encodeURIComponent dan akan dibaca router sebagai perpindahan path.
  return id && id !== '.' && id !== '..' ? encodeURIComponent(id) : null;
};

// Butir pengaduan tidak punya bidang id: id-nya hanya ada di deeplink. Selain awalan persis + UUID, tujuannya daftar.
const tujuanPengaduan = (deeplink) => {
  const daftar = '/dashboard/guru-bk/pengaduan';
  if (typeof deeplink !== 'string' || !deeplink.startsWith(DEEPLINK_PENGADUAN_BK)) return daftar;
  const id = deeplink.slice(DEEPLINK_PENGADUAN_BK.length);
  return isUUID(id) ? `${daftar}/${id}` : daftar;
};

// Pesan perangkat ajar untuk Waka Kurikulum membawa `tujuan` = { guru_id, jenis_kode, dokumen_id, permintaan_id,
// semester_ajaran_id }, tiap isian boleh null. Hanya id dan kode yang masuk alamat, tidak pernah nama guru.
const idGuru = (nilai) => (/^[1-9]\d*$/.test(String(nilai ?? '')) ? String(nilai) : null);
const kodeSah = (nilai) => (/^[A-Za-z0-9_-]+$/.test(String(nilai ?? '')) ? String(nilai) : null);
const alamat = (jalur, isian) => {
  const kueri = new URLSearchParams(Object.entries(isian).filter(([, nilai]) => nilai)).toString();
  return kueri ? `${jalur}?${kueri}` : jalur;
};

const PERANGKAT_WAKA = `${AKAR_WAKA}/perangkat-ajar`;
// Per templat: halaman tujuannya, atau null bila isian yang dibutuhkan halaman itu tidak ada.
const TUJUAN_WAKA = new Map([
  ['PERANGKAT_AJAR_BUKA_KUNCI_DIMINTA', (t, semester) => (
    kodeSah(t.permintaan_id) || kodeSah(t.dokumen_id) ? alamat(`${PERANGKAT_WAKA}/permintaan-buka-kunci`, { semester }) : null
  )],
  ['PERANGKAT_AJAR_DIUNGGAH', (t, semester) => (
    idGuru(t.guru_id) ? alamat(`${PERANGKAT_WAKA}/guru/${idGuru(t.guru_id)}`, { semester }) : null
  )],
  ['PERANGKAT_AJAR_TENGGAT_WAKA', (t, semester) => (
    kodeSah(t.jenis_kode) ? alamat(PERANGKAT_WAKA, { status: 'belum_unggah', jenis: kodeSah(t.jenis_kode), semester }) : null
  )],
]);

/**
 * Halaman web tujuan satu butir, atau null. `deeplink` milik aplikasi ponsel hanya dibaca untuk id pengaduan BK, tidak
 * pernah diteruskan sebagai path. Tujuan diberikan hanya bila akun boleh membuka portalnya: `bk` untuk pengaduan BK,
 * `waka` untuk pesan Waka Kurikulum, `guru` untuk yang lain (akun hanya Arsip tidak punya portal itu).
 */
export const tautanNotifikasi = (butir, { guru, bk, waka }) => {
  const keWaka = TUJUAN_WAKA.get(butir?.template_key);
  if (keWaka) {
    const { tujuan } = butir;
    return waka && tujuan ? keWaka(tujuan, kodeSah(tujuan.semester_ajaran_id)) : null;
  }
  if (TEMPLAT_PENGADUAN_BK.has(butir?.template_key)) return bk ? tujuanPengaduan(butir.deeplink) : null;
  if (!guru) return null;
  if (TEMPLAT_BUKA_KUNCI.has(butir?.template_key)) {
    const dokumen = segmen(butir.dokumen_id);
    return `${AKAR_GURU}/perangkat-ajar${dokumen ? `?dokumen=${dokumen}` : ''}`;
  }
  const info = butir?.template_key === 'SCHOOL_ANNOUNCEMENT' ? segmen(butir.info_id) : null;
  return info ? `${AKAR_GURU}/pengumuman/${info}` : null;
};
