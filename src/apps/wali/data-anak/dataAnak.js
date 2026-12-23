// Pembentukan data tampilan "Isi Data Anak". Murni (tanpa React). Aturan dan label pilihan tetap dari waliConfig.
import {
  BAGIAN_KODE, BANTUAN, GOLONGAN_DARAH, MODA, PENGHASILAN, STATUS_KESEHATAN, validasiBagian,
} from '../../../components/wali-data/waliConfig.js';

/**
 * 'ok' = lengkap menurut server; 'usang' = ada isian tetapi tidak lolos aturan sekarang; 'kosong' = belum diisi.
 * "Lengkap" ditentukan dari `status`, bukan dari isi data.
 */
export const statusTampil = (status, data, kode) => {
  if (status?.[kode] === 'lengkap') return 'ok';
  return data?.[kode] != null ? 'usang' : 'kosong';
};

export const LABEL_STATUS = { ok: 'Lengkap', usang: 'Perlu diperbarui', kosong: 'Belum diisi' };

const labelDari = (opsi, kode) => opsi.find((o) => o.kode === kode)?.label || '';
const angka = (n) => String(n).replace('.', ',');
const ada = (v) => v !== '' && v !== null && v !== undefined;
const gabung = (larik) => (Array.isArray(larik) ? larik.join(', ') : '');

// [kunci, label, teks jawaban, wajib]
const DAFTAR = {
  ekonomi: (v) => [
    ['penghasilan_rentang', 'Penghasilan keluarga per bulan', labelDari(PENGHASILAN, v.penghasilan_rentang), true],
    ['tanggungan', 'Jumlah tanggungan', ada(v.tanggungan) ? `${v.tanggungan} orang` : '', true],
    ['bantuan', 'Bantuan pemerintah', gabung((v.bantuan || []).map((k) => labelDari(BANTUAN, k) || k)), false],
    ['pekerjaan_ayah', 'Pekerjaan ayah', v.pekerjaan_ayah, true],
    ['pekerjaan_ibu', 'Pekerjaan ibu', v.pekerjaan_ibu, true],
  ],
  geografis: (v) => [
    ['kecamatan', 'Kecamatan', v.kecamatan, true],
    ['desa', 'Desa atau Kelurahan', v.desa, true],
    ['jarak_km', 'Jarak rumah ke sekolah', ada(v.jarak_km) ? `${angka(v.jarak_km)} km` : '', true],
    ['waktu_tempuh_menit', 'Lama perjalanan', ada(v.waktu_tempuh_menit) ? `${v.waktu_tempuh_menit} menit` : '', true],
  ],
  kesehatan: (v) => [
    ['status', 'Kondisi kesehatan anak', labelDari(STATUS_KESEHATAN, v.status), true],
    ...(v.status && v.status !== 'sehat' ? [['kondisi', 'Yang perlu diperhatikan', gabung(v.kondisi), true]] : []),
    ['golongan_darah', 'Golongan darah', labelDari(GOLONGAN_DARAH, v.golongan_darah), true],
    ['alergi', 'Alergi', v.alergi, false],
  ],
  kendaraan: (v) => [
    ['moda', 'Cara anak berangkat', labelDari(MODA, v.moda), true],
    ...(v.moda === 'motor' ? [['punya_sim', 'SIM', v.punya_sim === true ? 'Sudah' : v.punya_sim === false ? 'Belum' : '', true]] : []),
  ],
};

/**
 * Jawaban tersimpan satu bagian sebagai daftar { label, nilai, kurang }. `kurang` = jawaban wajib yang kosong atau tidak
 * lolos aturan sekarang (isian lama).
 */
export const jawabanBagian = (kode, v) => {
  if (!v || !BAGIAN_KODE.includes(kode)) return [];
  const galat = validasiBagian(kode, v);
  return DAFTAR[kode](v).map(([kunci, label, teks, wajib]) => ({
    label,
    nilai: teks || (wajib ? 'Belum dijawab' : 'Tidak ada'),
    kurang: Boolean(galat[kunci]) || (wajib && !teks),
  }));
};

const formatZona = (iso, opsi) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat('id-ID', opsi).format(d) : null;
};

/** Waktu menurut zona sekolah, mis. "13 Nov 2026, 11.12"; null bila tidak ada. */
export const formatWaktu = (iso, timeZone) => formatZona(iso, { dateStyle: 'medium', timeStyle: 'short', timeZone });

/** Tanggal saja menurut zona sekolah, mis. "13 Nov 2026"; null bila tidak ada. */
export const formatTanggalSimpan = (iso, timeZone) => formatZona(iso, { dateStyle: 'medium', timeZone });
