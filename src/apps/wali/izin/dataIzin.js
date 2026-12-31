// Riwayat izin wali dari server (semua status) dan penggabungannya dengan pengajuan yang tersimpan di perangkat ini
// (`izinLokal`). Tanpa React dan axios supaya bisa dites dengan `node --test`.

import { formatTanggal } from '../../../components/wali-mobile/mobileConfig.js';

export const rentangIzin = (mulai, selesai) =>
  `${formatTanggal(mulai)}${selesai && selesai !== mulai ? ` – ${formatTanggal(selesai)}` : ''}`;

export const urlIzin = (siswaId) => `/api/v1/wali/anak/${encodeURIComponent(siswaId)}/perizinan`;

const NADA = { Menunggu: 'peringatan', Disetujui: 'sukses', Ditolak: 'galat' };
export const nadaStatusIzin = (status) => NADA[status] || 'netral';

const petakanButir = (d) => ({
  id: d.id,
  jenis: d.jenis_izin || 'Izin',
  kategori: d.kategori_izin || '',
  mulai: d.tanggal_mulai || null,
  selesai: d.tanggal_selesai || null,
  status: d.status || 'Menunggu',
  diajukanAt: d.diajukan_at || null,
});

export const petakanDaftarIzin = (body) => {
  if (!Array.isArray(body?.data)) throw new Error('Bentuk daftar izin tidak dikenali');
  return body.data.map(petakanButir);
};

export const petakanRincianIzin = (body) => {
  const d = body?.data;
  if (!d?.id) throw new Error('Bentuk rincian izin tidak dikenali');
  return { ...petakanButir(d), alasan: d.alasan || '', catatanAdmin: d.catatan_admin || '', adaLampiran: Boolean(d.ada_lampiran) };
};

const petakanLokal = (z) => ({
  id: z.id,
  jenis: z.jenis || 'Izin',
  mulai: z.tanggal_mulai || null,
  selesai: z.tanggal_selesai || null,
  status: 'Menunggu',
  diajukanAt: z.dikirim_pada || null,
  namaAnak: z.nama_anak || '',
  lokal: true,
});

const isi = (x) => [String(x.mulai).slice(0, 10), String(x.selesai).slice(0, 10), x.jenis].join('|');
const waktu = (x) => Date.parse(x.diajukanAt) || 0;

/**
 * Satu daftar untuk anak `siswaId`, terbaru dulu. Baris server menang: catatan perangkat dengan id yang sama dibuang.
 * Catatan bernomor sementara (`lokal-…`, server tidak mengembalikan datanya) dicocokkan lewat jenis dan tanggal.
 */
export const gabungIzin = (server, lokal, siswaId) => {
  const idServer = new Set(server.map((s) => String(s.id)));
  const sisa = lokal
    .filter((z) => !z.siswa_id || String(z.siswa_id) === String(siswaId))
    .map(petakanLokal)
    .filter((z) => (String(z.id).startsWith('lokal-') ? !server.some((s) => isi(s) === isi(z)) : !idServer.has(String(z.id))));
  return [...server, ...sisa].sort((a, b) => waktu(b) - waktu(a));
};
