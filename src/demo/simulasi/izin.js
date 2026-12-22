// Keputusan izin murid dan pegawai oleh admin sekolah: `PUT /api/v1/admin-sekolah/perizinan-{siswa|pegawai}/:id`.
// Bentuk jawaban mengikuti controller backend. Absensi akibat izin tidak ditulis, dan jawaban tidak membawa token
// "Urungkan".
import { badanJson, jawab, larik, rekamanDi, ubahRekaman } from './bantu.js';

const JALUR_KEPUTUSAN = /^\/api\/v1\/admin-sekolah\/perizinan-(siswa|pegawai)\/([^/]+)$/;
const JALUR_WALI = /^\/api\/v1\/wali\/anak\/[^/]+\/perizinan(\/[^/]+)?$/;
const STATUS = new Map([['disetujui', 'Disetujui'], ['ditolak', 'Ditolak']]);
// Nama akun tidak diteruskan ke sini, jadi penyetuju ditulis menurut perannya.
export const PENYETUJU = 'Admin Sekolah';

/** Status izin yang sama pada portal wali, bila terekam. */
function ubahSisiWali(toko, id, status, catatan) {
  const rekaman = toko.semua('/api/v1/wali/anak/').filter((r) => JALUR_WALI.test(r.jalur));
  ubahRekaman(toko, rekaman, (isi) => {
    if (Array.isArray(isi?.data)) {
      if (!isi.data.some((x) => String(x.id) === id)) return undefined;
      return { ...isi, data: isi.data.map((x) => (String(x.id) === id ? { ...x, status } : x)) };
    }
    if (String(isi?.data?.id) !== id) return undefined;
    return { ...isi, data: { ...isi.data, status, catatan_admin: catatan } };
  });
}

export function tanganiIzin({ metode, jalur, badan, peran, toko }) {
  if (metode !== 'PUT' || peran !== 'admin-sekolah') return null;
  const cocok = JALUR_KEPUTUSAN.exec(jalur);
  const isian = badanJson(badan);
  if (!cocok || !isian) return null;
  const jenis = cocok[1];
  const id = decodeURIComponent(cocok[2]);
  const daftar = rekamanDi(toko, `/api/v1/admin-sekolah/perizinan-${jenis}`);
  const baris = daftar.flatMap((r) => larik(r.data?.data)).find((x) => String(x.id) === id);
  const rincian = rekamanDi(toko, jalur);
  const rinci = rincian[0]?.data?.data;
  if (!baris && !rinci) return null;

  const status = STATUS.get(String(isian.status ?? '').trim().toLowerCase());
  if (!status) return jawab(400, { msg: 'Status tidak valid (hanya Disetujui/Ditolak)' });
  const sebelum = rinci?.status ?? baris?.status;
  if (isian.status_sebelumnya !== undefined && isian.status_sebelumnya !== sebelum) {
    const msg = 'Perizinan ini sudah diputuskan. Muat ulang daftar.';
    return jawab(409, { message: msg, msg, kode: 'SUDAH_DIPUTUSKAN', status_sekarang: sebelum });
  }

  const setuju = status === 'Disetujui';
  const murid = jenis === 'siswa';
  const catatan = isian.catatan_admin ?? '';
  const waktu = new Date().toISOString();

  ubahRekaman(toko, daftar, (isi) => {
    if (!larik(isi?.data).some((x) => String(x.id) === id)) return undefined;
    return {
      ...isi,
      data: isi.data.map((x) => (String(x.id) === id ? {
        ...x, status, disetujui_oleh: setuju ? PENYETUJU : '-', ...('catatan_admin' in x ? { catatan_admin: catatan || '-' } : {}),
      } : x)),
    };
  });
  // Rincian murid menulis '-' untuk kosong; rincian pegawai menulis '' dan null.
  ubahRekaman(toko, rincian, (isi) => (isi?.data ? {
    ...isi,
    data: {
      ...isi.data,
      status,
      catatan_admin: catatan || (murid ? '-' : ''),
      disetujui_oleh: setuju ? PENYETUJU : (murid ? '-' : null),
      ...('disetujui_oleh_id' in isi.data ? { disetujui_oleh_id: null } : {}),
      ...('updatedAt' in isi.data ? { updatedAt: waktu } : {}),
    },
  } : undefined));
  if (murid) ubahSisiWali(toko, id, status, catatan);

  return jawab(200, {
    msg: murid ? 'Status perizinan murid berhasil diperbarui' : 'Status perizinan berhasil diperbarui',
    data: {
      id: baris?.id ?? rinci?.id ?? id,
      status,
      catatan_admin: catatan,
      disetujui_oleh_id: null,
      disetujui_oleh: setuju ? PENYETUJU : null,
      tanggal_izin: baris?.tanggal_izin ?? rinci?.tanggal_izin,
      jenis_izin: baris?.jenis_izin ?? rinci?.jenis_izin ?? '-',
      status_kehadiran_id: rinci?.status_kehadiran_id ?? baris?.status_kehadiran_id ?? null,
      updatedAt: waktu,
      ...(murid ? {} : { materialize_stats: setuju ? { inserted: 0, updated: 0, skipped: 0 } : null }),
    },
  });
}
