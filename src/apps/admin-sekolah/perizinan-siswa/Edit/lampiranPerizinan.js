import { adalahUrlWarisanAman, pilihSumberBerkas } from '../../../../utils/berkas.js';

const adalahPetunjukPdf = (url = '') => /\.pdf($|\?)/i.test(url);

/**
 * Mengambil nama berkas dari URL warisan secara aman tanpa melempar galat.
 */
export function ambilNamaDariUrl(url = '') {
  if (typeof url !== 'string' || !url.trim()) return '';
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/');
    const raw = parts[parts.length - 1] || '';
    return decodeURIComponent(raw);
  } catch {
    const parts = url.split('?')[0].split('/');
    try {
      return decodeURIComponent(parts[parts.length - 1] || '');
    } catch {
      return parts[parts.length - 1] || '';
    }
  }
}

/**
 * Menentukan bentuk tampilan lampiran perizinan dari objek `berkas` baru
 * atau kolom `urlLama` warisan.
 */
export function tentukanTampilanLampiran(berkas, urlLama) {
  const sumber = pilihSumberBerkas(berkas, urlLama);
  if (!sumber) {
    return { ada: false, jenis: null, nama: '-', isPdf: false };
  }

  if (sumber.jenis === 'berkas') {
    return {
      ada: true,
      jenis: 'berkas',
      berkas: sumber.berkas,
      nama: sumber.nama,
      ukuran: sumber.ukuran,
      isPdf: sumber.jenisPratinjau === 'pdf',
      bisaPratinjau: sumber.bisaPratinjau,
    };
  }

  const isPdf = adalahPetunjukPdf(sumber.url);
  return {
    ada: true,
    jenis: 'warisan',
    url: sumber.url,
    nama: ambilNamaDariUrl(sumber.url) || (isPdf ? 'Lampiran.pdf' : 'Lampiran'),
    isPdf,
  };
}

/**
 * Menguraikan respons `GET /api/v1/admin-sekolah/perizinan-siswa/:id/lampiran-url`.
 * - Baris baru menjawab `{ data: { berkas } }` (harus dibuka lewat alur berkas privat, bukan iframe).
 * - Baris warisan menjawab `{ data: { url, content_type, ... } }` (http/https).
 */
export function uraikanResponsLampiranUrl(responsData) {
  const payload =
    responsData?.data && typeof responsData.data === 'object' && !Array.isArray(responsData.data)
      ? responsData.data
      : responsData;

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }

  if (payload.berkas !== undefined && payload.berkas !== null) {
    const sumber = pilihSumberBerkas(payload.berkas, null);
    if (!sumber || sumber.jenis !== 'berkas') return null;
    return {
      jenis: 'berkas',
      berkas: sumber.berkas,
      sumber,
    };
  }

  if (adalahUrlWarisanAman(payload.url)) {
    const url = payload.url.trim();
    const contentType = typeof payload.content_type === 'string' ? payload.content_type.trim() : '';
    const isPdf = contentType
      ? contentType.toLowerCase().includes('pdf')
      : adalahPetunjukPdf(url);
    return {
      jenis: 'warisan',
      url,
      contentType,
      isPdf,
    };
  }

  return null;
}
