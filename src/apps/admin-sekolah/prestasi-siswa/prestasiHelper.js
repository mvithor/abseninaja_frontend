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
 * Mengevaluasi pemilihan berkas pada form tambah/ubah prestasi (murid dan madrasah).
 * Mengembalikan `{ valid, file, pesan, bersihkanGalat }` agar pesan galat lama
 * langsung dibersihkan saat berkas yang sah dipilih atau input dikosongkan.
 */
export function evaluasiPemilihanBerkasPrestasi({
  fieldName,
  file = null,
  buktiSertifikatSaatIni = null,
  fotoKegiatanSaatIni = null,
} = {}) {
  if (!file) {
    return { valid: true, file: null, pesan: '', bersihkanGalat: true };
  }

  const adalahSertifikat = fieldName === 'bukti_sertifikat';
  const hasilTunggal = adalahSertifikat
    ? validasiBerkasSertifikatPrestasi(file)
    : validasiBerkasFotoPrestasi(file);
  if (!hasilTunggal.valid) {
    return {
      valid: false,
      file: null,
      pesan: hasilTunggal.pesan || 'Berkas tidak valid.',
      bersihkanGalat: false,
    };
  }

  const hasilGabungan = validasiBerkasPrestasiGabungan({
    buktiSertifikat: adalahSertifikat ? file : buktiSertifikatSaatIni,
    fotoKegiatan: adalahSertifikat ? fotoKegiatanSaatIni : file,
  });
  if (!hasilGabungan.valid) {
    return {
      valid: false,
      file: null,
      pesan: hasilGabungan.pesan || 'Total ukuran berkas melebihi batas.',
      bersihkanGalat: false,
    };
  }

  return { valid: true, file, pesan: '', bersihkanGalat: true };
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
 * Menyusun parameter `sertakan` khusus dari anggota awal prestasi agar kunci kueri
 * dropdown tidak berubah saat pengguna menambah/menghapus murid aktif.
 */
export function susunSertakanAnggotaAwal(anggotaAwal) {
  if (!Array.isArray(anggotaAwal) || anggotaAwal.length === 0) return '';
  return susunParameterSertakan(anggotaAwal.map((anggota) => anggota?.siswa_id));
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

const buatOpsiDariAnggotaAwal = (anggota) => ({
  id: anggota.siswa_id,
  User: { name: anggota.nama_siswa || '-' },
  Kelas: null,
  ...(anggota.tidak_lagi_di_kelas ? { tidak_lagi_di_kelas: true } : {}),
});

/**
 * Menggabungkan opsi dropdown murid dengan anggota awal prestasi dan opsi terpilih yang tersimpan
 * agar anggota lama maupun murid yang baru dipilih tidak hilang saat daftar opsi belum lengkap.
 */
export function gabungkanOpsiSiswa(siswaOptions, anggotaAwal, opsiTersimpan = []) {
  const dasar = Array.isArray(siswaOptions) ? siswaOptions : [];
  const daftarAwal = Array.isArray(anggotaAwal) ? anggotaAwal : [];
  const daftarTersimpan = Array.isArray(opsiTersimpan) ? opsiTersimpan : [];
  if (daftarAwal.length === 0 && daftarTersimpan.length === 0) return dasar;

  const sudahAda = new Set(dasar.map((item) => item?.id).filter(Boolean));
  const tambahan = [];

  for (const opsi of daftarTersimpan) {
    const id = opsi?.id;
    if (!id || sudahAda.has(id)) continue;
    sudahAda.add(id);
    tambahan.push(opsi);
  }

  for (const anggota of daftarAwal) {
    const id = anggota?.siswa_id;
    if (!id || sudahAda.has(id)) continue;
    sudahAda.add(id);
    tambahan.push(buatOpsiDariAnggotaAwal(anggota));
  }

  return tambahan.length > 0 ? [...dasar, ...tambahan] : dasar;
}

/**
 * Menyimpan salinan opsi yang pernah dipilih pengguna (di event handler, bukan efek)
 * agar label murid terpilih tetap terjaga meski dropdown gagal dimuat ulang.
 */
export function simpanOpsiSiswaTerpilih(opsiTersimpan, pilihanBaru) {
  const peta = new Map();
  if (Array.isArray(opsiTersimpan)) {
    for (const item of opsiTersimpan) {
      if (item?.id) peta.set(item.id, item);
    }
  }
  if (Array.isArray(pilihanBaru)) {
    for (const item of pilihanBaru) {
      if (item?.id) peta.set(item.id, item);
    }
  }
  return Array.from(peta.values());
}

/**
 * Menurunkan nilai Autocomplete langsung dari `siswaIds` tanpa state salinan atau efek.
 * Setiap ID pada `siswaIds` selalu dipertahankan sehingga anggota terpilih tidak pernah
 * terhapus diam-diam saat kueri dropdown tertunda atau gagal.
 */
export function turunkanPilihanSiswa(siswaIds, siswaOptions, anggotaAwal = [], opsiTersimpan = []) {
  if (!Array.isArray(siswaIds) || siswaIds.length === 0) return [];

  const petaOpsi = new Map();
  for (const item of Array.isArray(siswaOptions) ? siswaOptions : []) {
    if (item?.id) petaOpsi.set(item.id, item);
  }
  for (const item of Array.isArray(opsiTersimpan) ? opsiTersimpan : []) {
    if (item?.id && !petaOpsi.has(item.id)) petaOpsi.set(item.id, item);
  }
  for (const anggota of Array.isArray(anggotaAwal) ? anggotaAwal : []) {
    if (anggota?.siswa_id && !petaOpsi.has(anggota.siswa_id)) {
      petaOpsi.set(anggota.siswa_id, buatOpsiDariAnggotaAwal(anggota));
    }
  }

  const hasil = [];
  const sudah = new Set();
  for (const id of siswaIds) {
    if (!id || sudah.has(id)) continue;
    sudah.add(id);
    hasil.push(petaOpsi.get(id) ?? { id, User: { name: '-' }, Kelas: null });
  }
  return hasil;
}

/**
 * Menentukan apakah galat dropdown harus mengganti seluruh form.
 * Bila opsi sudah pernah tersedia, form tetap dipertahankan agar isian tidak hilang.
 */
export function harusGantiFormDenganGalatDropdown({
  isSiswaError = false,
  isEkskulError = false,
  pernahAdaOpsiSiswa = false,
  pernahAdaOpsiEkskul = false,
} = {}) {
  return Boolean(
    (isSiswaError && !pernahAdaOpsiSiswa) ||
      (isEkskulError && !pernahAdaOpsiEkskul)
  );
}

/**
 * Memformat tanggal dari DatePicker menjadi `YYYY-MM-DD` berdasarkan kalender lokal
 * (bukan UTC `toISOString`) agar tanggal tidak mundur sehari di zona waktu WIB/WITA/WIT.
 */
export function formatTanggalLokal(tanggal) {
  if (!tanggal) return '';
  if (typeof tanggal === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tanggal.trim())) {
    return tanggal.trim();
  }
  const waktu = new Date(tanggal);
  if (Number.isNaN(waktu.getTime())) return '';
  const tahun = waktu.getFullYear();
  const bulan = String(waktu.getMonth() + 1).padStart(2, '0');
  const hari = String(waktu.getDate()).padStart(2, '0');
  return `${tahun}-${bulan}-${hari}`;
}

/**
 * Mengurai string `YYYY-MM-DD` sebagai tanggal kalender lokal untuk DatePicker.
 */
export function parseTanggalLokal(nilai) {
  if (!nilai) return null;
  if (nilai instanceof Date) {
    return Number.isNaN(nilai.getTime()) ? null : nilai;
  }
  if (typeof nilai === 'string') {
    const cocok = nilai.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (cocok) {
      return new Date(Number(cocok[1]), Number(cocok[2]) - 1, Number(cocok[3]));
    }
  }
  const waktu = new Date(nilai);
  return Number.isNaN(waktu.getTime()) ? null : waktu;
}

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
  formData.append('tanggal_pencapaian', formatTanggalLokal(data?.tanggal_pencapaian));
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
  formData.append('tanggal_pencapaian', formatTanggalLokal(data?.tanggal_pencapaian));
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
