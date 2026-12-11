// Logika murni pilihan pembina pada form edit ekskul.
// Pembina awal diambil dari detail ekskul (potret yang sama dengan isian lain), bukan dari
// dropdown guru, sehingga dropdown yang gagal, tertunda, atau luring tidak pernah mengosongkan
// pembina dan tidak membuat Simpan mengganti seluruh daftar pembina.

import {
  BATAS_GAMBAR_BYTE,
  BATAS_TOTAL_BYTE,
  validasiSatuBerkasUnggah,
} from '../../../utils/galatUnggah.js';

const LARIK_KOSONG = Object.freeze([]);
const FORMAT_LOGO_EKSKUL = Object.freeze(['jpeg', 'png', 'webp', 'heic']);

export const PESAN_LOGO_EKSKUL_WAJIB = 'Logo ekskul wajib diunggah.';

/**
 * Validasi logo pada form TAMBAH ekskul (server `addEkskul` mewajibkan `req.file`).
 * Form ubah tidak memanggil fungsi ini karena `updateEkskul` membolehkan tanpa logo baru.
 */
export function validasiLogoTambahEkskul(file) {
  if (!file) {
    return {
      valid: false,
      galat: [{ indeks: null, nama: null, kode: 'BERKAS_WAJIB', pesan: PESAN_LOGO_EKSKUL_WAJIB }],
      pesan: PESAN_LOGO_EKSKUL_WAJIB,
      totalByte: 0,
    };
  }
  return validasiSatuBerkasUnggah(file, {
    kategoriDiizinkan: ['gambar'],
    formatDiizinkan: FORMAT_LOGO_EKSKUL,
    batasGambarByte: BATAS_GAMBAR_BYTE,
    batasTotalByte: BATAS_TOTAL_BYTE,
  });
}

const idTeks = (nilai) => (nilai === undefined || nilai === null ? '' : String(nilai).trim());

/**
 * Menyusun pembina awal dari detail ekskul.
 * - Utama: `pembinaTerpilih` [{ id, nama }] (dikirim backend sejak awal endpoint detail).
 * - Cadangan: `pembina_ids` dengan nama pengganti, agar id pembina tidak pernah hilang.
 */
export function susunPembinaAwal(detail) {
  if (Array.isArray(detail?.pembinaTerpilih)) {
    return detail.pembinaTerpilih
      .filter((p) => idTeks(p?.id))
      .map((p) => ({ id: p.id, nama: typeof p.nama === 'string' && p.nama.trim() ? p.nama : `Pegawai ${p.id}` }));
  }
  if (Array.isArray(detail?.pembina_ids)) {
    return detail.pembina_ids
      .filter((id) => idTeks(id))
      .map((id) => ({ id, nama: `Pegawai ${id}` }));
  }
  return LARIK_KOSONG;
}

/** Kesamaan opsi pembina berdasarkan id (angka atau teks). */
export function samaPembina(opsi, nilai) {
  return idTeks(opsi?.id) !== '' && idTeks(opsi?.id) === idTeks(nilai?.id);
}

/**
 * Opsi Autocomplete pembina: daftar dropdown ditambah pembina terpilih yang tidak ada di dropdown
 * (misalnya pegawai nonaktif atau dropdown belum termuat), tanpa duplikat.
 */
export function gabungkanOpsiPembina(opsiDropdown = LARIK_KOSONG, pembinaTerpilih = LARIK_KOSONG) {
  const daftar = Array.isArray(opsiDropdown) ? opsiDropdown : LARIK_KOSONG;
  const terpilih = Array.isArray(pembinaTerpilih) ? pembinaTerpilih : LARIK_KOSONG;
  const ada = new Set(daftar.map((o) => idTeks(o?.id)));
  const tambahan = terpilih.filter((p) => !ada.has(idTeks(p?.id)));
  return tambahan.length ? [...daftar, ...tambahan] : daftar;
}

/** Badan `pembina_ids` untuk PUT ekskul dari pembina terpilih. */
export function idPembinaUntukKirim(pembinaTerpilih = LARIK_KOSONG) {
  return (Array.isArray(pembinaTerpilih) ? pembinaTerpilih : LARIK_KOSONG).map((p) => p.id);
}
