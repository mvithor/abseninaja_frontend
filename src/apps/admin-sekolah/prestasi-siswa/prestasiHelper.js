import {
  BATAS_DOKUMEN_BYTE,
  BATAS_GAMBAR_BYTE,
  BATAS_TOTAL_BYTE,
  deteksiJenisBerkasUnggah,
  validasiBerkasUnggah,
  validasiSatuBerkasUnggah,
} from '../../../utils/galatUnggah.js';

export const MAKS_SERTAKAN_SISWA = 200;

export const FORMAT_SERTIFIKAT_PRESTASI = Object.freeze([
  'pdf',
  'jpeg',
  'png',
  'webp',
  'heic',
]);

export const FORMAT_FOTO_PRESTASI = Object.freeze([
  'jpeg',
  'png',
  'webp',
  'heic',
]);

export const ACCEPT_SERTIFIKAT_PRESTASI =
  'application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif,.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif';

export const ACCEPT_FOTO_PRESTASI =
  'image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif';

export const BATAS_UNGGAH_PRESTASI = Object.freeze({
  gambarByte: BATAS_GAMBAR_BYTE,
  pdfByte: BATAS_DOKUMEN_BYTE,
  totalByte: BATAS_TOTAL_BYTE,
});

/**
 * Validasi satu berkas bukti sertifikat prestasi (PDF maks 9,5 MiB / 9.961.472 byte
 * atau gambar JPEG/PNG/WebP/HEIC maks 12 MiB).
 */
export function validasiBerkasSertifikatPrestasi(berkas) {
  return validasiSatuBerkasUnggah(berkas, {
    formatDiizinkan: FORMAT_SERTIFIKAT_PRESTASI,
    batasGambarByte: BATAS_UNGGAH_PRESTASI.gambarByte,
    batasDokumenByte: BATAS_UNGGAH_PRESTASI.pdfByte,
    batasTotalByte: BATAS_UNGGAH_PRESTASI.totalByte,
  });
}

/**
 * Validasi satu berkas foto kegiatan prestasi (gambar JPEG/PNG/WebP/HEIC maks 12 MiB).
 */
export function validasiBerkasFotoPrestasi(berkas) {
  return validasiSatuBerkasUnggah(berkas, {
    kategoriDiizinkan: ['gambar'],
    formatDiizinkan: FORMAT_FOTO_PRESTASI,
    batasGambarByte: BATAS_UNGGAH_PRESTASI.gambarByte,
    batasTotalByte: BATAS_UNGGAH_PRESTASI.totalByte,
  });
}

/**
 * Validasi gabungan sertifikat dan foto kegiatan beserta batas total 30 MiB.
 */
export function validasiBerkasPrestasiGabungan({ buktiSertifikat = null, fotoKegiatan = null } = {}) {
  if (buktiSertifikat) {
    const hasilSertifikat = validasiBerkasSertifikatPrestasi(buktiSertifikat);
    if (!hasilSertifikat.valid) return hasilSertifikat;
  }

  if (fotoKegiatan) {
    const hasilFoto = validasiBerkasFotoPrestasi(fotoKegiatan);
    if (!hasilFoto.valid) return hasilFoto;
  }

  const daftar = [buktiSertifikat, fotoKegiatan].filter(Boolean);
  if (daftar.length === 0) {
    return { valid: true, galat: [], pesan: null, totalByte: 0 };
  }

  return validasiBerkasUnggah(daftar, {
    formatDiizinkan: FORMAT_SERTIFIKAT_PRESTASI,
    batasGambarByte: BATAS_UNGGAH_PRESTASI.gambarByte,
    batasDokumenByte: BATAS_UNGGAH_PRESTASI.pdfByte,
    batasTotalByte: BATAS_UNGGAH_PRESTASI.totalByte,
    maksJumlah: 2,
  });
}

/**
 * Menentukan apakah berkas lokal aman ditampilkan sebagai pratinjau `<img>` di peramban.
 * HEIC/HEIF dikenali lewat MIME/ekstensi tetapi hanya menampilkan nama berkas.
 */
export function bisaPratinjauGambarLokal(berkas) {
  const info = deteksiJenisBerkasUnggah(berkas);
  return Boolean(info && info.kategori === 'gambar' && info.format !== 'heic');
}

/**
 * Menyusun parameter kueri `sertakan` (CSV ID murid unik, maksimal 200) untuk dropdown murid.
 */
export function susunParameterSertakan(daftarId) {
  if (!Array.isArray(daftarId) || daftarId.length === 0) return '';
  const unik = [];
  const sudah = new Set();

  for (const mentah of daftarId) {
    if (typeof mentah !== 'string') continue;
    const bersih = mentah.trim();
    if (!bersih || sudah.has(bersih)) continue;
    sudah.add(bersih);
    unik.push(bersih);
    if (unik.length >= MAKS_SERTAKAN_SISWA) break;
  }

  return unik.join(',');
}

/**
 * Menghitung `hapus_siswa_ids`: hanya anggota awal bertanda `tidak_lagi_di_kelas`
 * yang sudah dihapus dari daftar `siswaIdsSaatIni`.
 */
export function hitungHapusSiswaIds(anggotaAwal, siswaIdsSaatIni) {
  if (!Array.isArray(anggotaAwal) || anggotaAwal.length === 0) return [];
  const dipilih = new Set(
    (Array.isArray(siswaIdsSaatIni) ? siswaIdsSaatIni : [])
      .filter((id) => typeof id === 'string' && id.trim())
      .map((id) => id.trim())
  );

  const hasil = [];
  const sudah = new Set();

  for (const anggota of anggotaAwal) {
    if (!anggota?.tidak_lagi_di_kelas) continue;
    const id = typeof anggota.siswa_id === 'string' ? anggota.siswa_id.trim() : '';
    if (!id || dipilih.has(id) || sudah.has(id)) continue;
    sudah.add(id);
    hasil.push(id);
  }

  return hasil;
}

/**
 * Menggabungkan opsi dropdown murid dengan anggota awal prestasi agar anggota lama
 * tidak hilang dari tampilan Autocomplete bila belum termuat di opsi standar.
 */
export function gabungkanOpsiSiswa(siswaOptions, anggotaAwal) {
  const dasar = Array.isArray(siswaOptions) ? siswaOptions : [];
  if (!Array.isArray(anggotaAwal) || anggotaAwal.length === 0) return dasar;

  const sudahAda = new Set(dasar.map((item) => item?.id).filter(Boolean));
  const tambahan = [];

  for (const anggota of anggotaAwal) {
    const id = anggota?.siswa_id;
    if (!id || sudahAda.has(id)) continue;
    sudahAda.add(id);
    tambahan.push({
      id,
      User: { name: anggota.nama_siswa || '-' },
      Kelas: null,
      ...(anggota.tidak_lagi_di_kelas ? { tidak_lagi_di_kelas: true } : {}),
    });
  }

  return tambahan.length > 0 ? [...dasar, ...tambahan] : dasar;
}

const formatTanggalIso = (tanggal) => {
  if (!tanggal) return '';
  if (typeof tanggal === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tanggal.trim())) {
    return tanggal.trim();
  }
  const waktu = new Date(tanggal);
  if (Number.isNaN(waktu.getTime())) return '';
  return waktu.toISOString().split('T')[0];
};

/**
 * Membangun FormData untuk tambah/ubah prestasi siswa.
 * Pada mode ubah, `hapus_siswa_ids` hanya dikirim bila tidak kosong agar tetap kompatibel
 * dengan backend lama yang belum mengenal bidang tersebut.
 */
export function bangunFormDataPrestasiSiswa({
  data,
  siswaIds = [],
  anggotaAwal = [],
  buktiSertifikat = null,
  fotoKegiatan = null,
  adalahEdit = false,
}) {
  const formData = new FormData();
  formData.append('nama_prestasi', (data?.nama_prestasi || '').trim());
  formData.append('jenis_peserta', data?.jenis_peserta || '');
  formData.append('kategori_sifat', data?.kategori_sifat || '');
  formData.append('kategori_bidang', data?.kategori_bidang || '');
  formData.append('tingkat', data?.tingkat || '');
  formData.append('peringkat', data?.peringkat || '');
  formData.append('penyelenggara', (data?.penyelenggara || '').trim());
  formData.append('deskripsi', (data?.deskripsi || '').trim());
  formData.append('ekskul_id', data?.ekskul_id || '');
  formData.append('tanggal_pencapaian', formatTanggalIso(data?.tanggal_pencapaian));
  formData.append('lokasi', data?.lokasi || '');
  formData.append('link_berita', data?.link_berita || '');
  formData.append('siswa_ids', JSON.stringify(siswaIds));

  if (adalahEdit) {
    const hapusIds = hitungHapusSiswaIds(anggotaAwal, siswaIds);
    if (hapusIds.length > 0) {
      formData.append('hapus_siswa_ids', JSON.stringify(hapusIds));
    }
  }

  if (buktiSertifikat) {
    formData.append('bukti_sertifikat', buktiSertifikat);
  }
  if (fotoKegiatan) {
    formData.append('foto_kegiatan', fotoKegiatan);
  }

  return formData;
}

/**
 * Membangun FormData untuk tambah/ubah prestasi madrasah.
 */
export function bangunFormDataPrestasiMadrasah({
  data,
  buktiSertifikat = null,
  fotoKegiatan = null,
}) {
  const formData = new FormData();
  formData.append('nama_prestasi', (data?.nama_prestasi || '').trim());
  formData.append('kategori_sifat', data?.kategori_sifat || '');
  formData.append('kategori_bidang', data?.kategori_bidang || '');
  formData.append('tingkat', data?.tingkat || '');
  formData.append('peringkat', data?.peringkat || '');
  formData.append('penyelenggara', (data?.penyelenggara || '').trim());
  formData.append('tanggal_pencapaian', formatTanggalIso(data?.tanggal_pencapaian));
  formData.append('lokasi', data?.lokasi || '');
  formData.append('link_berita', data?.link_berita || '');
  formData.append('deskripsi', (data?.deskripsi || '').trim());

  if (buktiSertifikat) {
    formData.append('bukti_sertifikat', buktiSertifikat);
  }
  if (fotoKegiatan) {
    formData.append('foto_kegiatan', fotoKegiatan);
  }

  return formData;
}
