/**
 * Logika murni form tambah murid (`SiswaForm.jsx`):
 * memastikan seluruh nilai awal isian teks berupa string kosong (bukan `null`, temuan W-5),
 * menyusun badan `POST /api/v1/admin-sekolah/siswa`, dan mengklasifikasikan galat.
 */

import {
  OPSI_MUTASI_TANPA_JEDA,
  klasifikasiHasilTidakPasti,
  teksServerAman,
} from '../../../../utils/hasilTidakPasti.js';
import { tanggalKeYMD } from '../../../../components/forms/pemilih/formatPemilih.js';

export const KEADAAN_AWAL_FORM_TAMBAH_SISWA = Object.freeze({
  name: '',
  email: '',
  password: '',
  kelas_id: '',
  nis: '',
  tanggal_lahir: null,
});

/** Variabel memuat sandi: entri cache mutasi dibuang begitu form dilepas (`gcTime: 0`). */
export const OPSI_MUTASI_TAMBAH_SISWA = Object.freeze({ ...OPSI_MUTASI_TANPA_JEDA, gcTime: 0 });

export const PESAN_TAMBAH_SISWA_TIDAK_PASTI = (
  'Hasil penambahan murid belum dapat dipastikan karena koneksi terputus atau server tidak menjawab dengan pasti. '
  + 'Muat ulang data dan periksa apakah murid sudah tercatat sebelum mencoba lagi. '
  + 'Kirim ulang tidak membuat akun ganda: server menolak nama, email, atau NISN yang sudah terdaftar.'
);

export const KUNCI_TAMBAH_MURID = 'murid:tambah';

/**
 * Kueri pemeriksa sesudah tambah murid belum pasti: daftar murid dicari dengan nama (`q` pada `getAllSiswa`
 * d756b29 mencocokkan nama murid). Kunci berawalan `siswa-paged` tanpa berbenturan dengan kunci halaman daftar.
 */
export const AWALAN_KUERI_PERIKSA_MURID = Object.freeze(['siswa-paged', 'periksa']);

/**
 * Selalu mengembalikan kueri yang dapat dijalankan: muat ulang hanya membuka kunci bila ada kueri aktif, jadi
 * tanpa nama pun daftar murid yang paling baru dibuat tetap dimuat (kunci tidak pernah buntu, R-H2).
 */
export function kueriPeriksaMuridTersimpan(nama) {
  const q = typeof nama === 'string' ? nama.trim().slice(0, 100) : '';
  const qs = new URLSearchParams({ page: '1', limit: '10' });
  if (q) {
    qs.set('q', q);
  } else {
    qs.set('sort_by', 'created_at');
    qs.set('sort_order', 'desc');
  }
  return {
    queryKey: [...AWALAN_KUERI_PERIKSA_MURID, { q }],
    url: `/api/v1/admin-sekolah/siswa?${qs.toString()}`,
  };
}

export const PESAN_PEMERIKSAAN_BELUM_DIMUAT = (
  'Hasil pemeriksaan belum dapat dimuat. Buka daftar murid untuk memeriksa apakah data sudah tersimpan.'
);

export const PESAN_NAMA_MURID_KOSONG = 'Nama murid wajib diisi dan tidak boleh hanya berisi spasi.';

/** Pesan galat sebelum kirim, atau `null` bila nama terisi (atribut `required` meloloskan spasi saja). */
export function validasiNamaMurid(nama) {
  return teksTerisi(nama) ? null : PESAN_NAMA_MURID_KOSONG;
}

/** Kalimat hasil pemeriksaan daftar sesudah tambah murid yang hasilnya belum pasti. */
export function teksHasilPeriksaMurid(nama, data) {
  const dicari = teksTerisi(nama);
  const daftar = Array.isArray(data) ? data : [];
  if (daftar.length === 0) {
    return dicari
      ? `Belum ada murid bernama "${dicari}" pada data yang terakhir dimuat.`
      : 'Belum ada murid pada data yang terakhir dimuat.';
  }
  const rincian = daftar
    .map((m) => `${m.nama}${m.kelas ? ` (${m.kelas})` : ''}${m.nis ? `, NISN ${m.nis}` : ''}`)
    .join('; ');
  return `${dicari ? 'Murid dengan nama serupa' : 'Murid yang paling baru ditambahkan'} pada data terakhir: ${rincian}.`;
}

export function bacaDaftarPeriksaMurid(respons) {
  const data = Array.isArray(respons?.data) ? respons.data : [];
  return data.map((baris) => ({
    id: baris?.id ?? '',
    nama: teksTerisi(baris?.User?.name) ?? '-',
    nis: teksTerisi(baris?.nis),
    kelas: teksTerisi(baris?.Kelas?.nama_kelas),
  }));
}

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

const adalahObjekBiasa = (nilai) => (
  nilai !== null
  && typeof nilai === 'object'
  && !Array.isArray(nilai)
  && !(nilai instanceof Error)
);

const rangkumErrors = (errors) => {
  if (!Array.isArray(errors) || errors.length === 0) return null;
  const bagian = errors
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (adalahObjekBiasa(item)) return teksTerisi(item.msg) ?? teksTerisi(item.message) ?? '';
      return '';
    })
    .filter(Boolean);
  return bagian.length > 0 ? bagian.join(', ') : null;
};

/** Menyusun payload `POST /api/v1/admin-sekolah/siswa` yang bersih dari string kosong pada kolom opsional. */
export function bangunPayloadTambahSiswa(formState) {
  const nisBersih = teksTerisi(formState?.nis);
  const kelasIdAngka = Number(formState?.kelas_id);
  const payload = {
    name: typeof formState?.name === 'string' ? formState.name.trim() : '',
    email: typeof formState?.email === 'string' ? formState.email.trim() : '',
    password: typeof formState?.password === 'string' ? formState.password : '',
    kelas_id: Number.isInteger(kelasIdAngka) && kelasIdAngka > 0 ? kelasIdAngka : formState?.kelas_id ?? '',
    nis: nisBersih,
  };
  // Pemilih memberi Date: dikirim sebagai tanggal kalendernya, bukan saat UTC yang mundur sehari di WIB.
  const tanggalLahir = tanggalKeYMD(formState?.tanggal_lahir);
  if (tanggalLahir) {
    payload.tanggal_lahir = tanggalLahir;
  }
  return payload;
}

/** Membaca galat mutasi tambah murid (`errors[]` -> `msg` -> `message`, serta deteksi putus jaringan). */
export function bacaGalatTambahSiswa(
  galat,
  { pesanBawaan = 'Terjadi kesalahan saat menambahkan data murid.' } = {},
) {
  const info = klasifikasiHasilTidakPasti(galat);
  const { status, data } = info;

  if (info.hasilTidakPasti) {
    return {
      status,
      kode: null,
      pesan: PESAN_TAMBAH_SISWA_TIDAK_PASTI,
      hasilTidakPasti: true,
    };
  }

  const pesan = (
    teksServerAman(rangkumErrors(data?.errors))
    ?? teksServerAman(data?.msg)
    ?? teksServerAman(data?.message)
    ?? pesanBawaan
  );

  return {
    status,
    kode: teksTerisi(data?.kode),
    pesan,
    hasilTidakPasti: false,
  };
}
