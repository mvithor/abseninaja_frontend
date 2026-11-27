/**
 * Logika murni untuk ubah wali murid (`sertakan` pada dropdown murid, penanda murid tidak aktif,
 * penyusunan payload PUT, dan klasifikasi galat 409 / putus jaringan).
 * Cermin dari `siswa-dropdown.js` dan `wali-siswa-controller.js` (komit backend d756b29).
 * Tanpa impor React/MUI/axios agar dapat diuji langsung dengan `node --test`.
 */

export const KODE_GALAT_WALI = Object.freeze({
  SISWA_TIDAK_AKTIF: 'SISWA_TIDAK_AKTIF',
  WHATSAPP_NONAKTIF: 'WHATSAPP_NONAKTIF',
});

export const OPSI_MUTASI_WALI = Object.freeze({
  networkMode: 'always',
});

export const PESAN_SIMPAN_WALI_TIDAK_PASTI = (
  'Hasil penyimpanan data wali belum dapat dipastikan karena koneksi terputus atau server tidak menjawab. '
  + 'Muat ulang daftar wali sebelum menyimpan lagi.'
);

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BATAS_SERTAKAN = 200;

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

/**
 * Menyusun nilai teks parameter `sertakan` (berbentuk `"uuid1,uuid2"`, BUKAN `sertakan[]`).
 * Hanya menyertakan UUID valid, unik, dan maksimal 200 id sesuai `BATAS_SERTAKAN` backend.
 */
export function bangunQuerySertakan(ids) {
  const daftarMentah = Array.isArray(ids)
    ? ids
    : typeof ids === 'string'
      ? ids.split(',')
      : [];
  const unik = [];
  const sudah = new Set();
  for (const item of daftarMentah) {
    if (typeof item !== 'string') continue;
    const bersih = item.trim();
    if (!POLA_UUID.test(bersih)) continue;
    const kunci = bersih.toLowerCase();
    if (sudah.has(kunci)) continue;
    sudah.add(kunci);
    unik.push(bersih);
    if (unik.length >= BATAS_SERTAKAN) break;
  }
  return unik.length > 0 ? unik.join(',') : null;
}

/**
 * Membangun URL dropdown murid dengan parameter `sertakan` berbentuk teks koma
 * (tidak pernah `sertakan[]` yang diabaikan diam-diam oleh server).
 */
export function buatUrlDropdownSiswaSertakan(ids) {
  const dasar = '/api/v1/admin-sekolah/dropdown/siswa';
  const sertakan = bangunQuerySertakan(ids);
  if (!sertakan) return dasar;
  const qs = new URLSearchParams();
  qs.set('sertakan', sertakan);
  return `${dasar}?${qs.toString()}`;
}

/** Menormalkan objek detail dari `GET /api/v1/admin-sekolah/wali-siswa/:id` menjadi potret form edit. */
export function normalisasiPotretWali(mentah) {
  if (!adalahObjekBiasa(mentah)) return null;
  const hubunganMentah = teksTerisi(mentah.hubungan) ?? '';
  const hubungan = hubunganMentah === 'Wali Lainnya' ? 'wali_lainnya' : hubunganMentah;
  return {
    id: mentah.id ?? '',
    name: mentah.nama_wali || mentah.User?.name || '',
    siswa_id: mentah.siswa_id || '',
    nama_siswa: mentah.nama_siswa || mentah.Siswa?.User?.name || '-',
    tidak_lagi_di_kelas: Boolean(mentah.tidak_lagi_di_kelas),
    hubungan,
    pekerjaan: mentah.pekerjaan || '',
    nomor_telepon: String(mentah.nomor_telepon || '').replace(/\D/g, ''),
    alamat: mentah.alamat || '',
    is_wali_utama: Boolean(mentah.is_wali_utama),
  };
}

/**
 * Menggabungkan daftar opsi dropdown murid dengan murid tertaut dari potret edit wali.
 * - Jika murid tertaut sudah ada di hasil dropdown, penanda `tidak_lagi_di_kelas` tetap dijaga.
 * - Jika backend lama belum mendukung `sertakan` sehingga murid tidak aktif hilang dari dropdown,
 *   murid tertaut tetap disisipkan sebagai opsi agar form edit tidak mengosongkan pilihan.
 */
export function gabungkanOpsiSiswaTautan(opsiDropdown, potret) {
  const daftar = Array.isArray(opsiDropdown) ? opsiDropdown : [];
  const siswaId = teksTerisi(potret?.siswa_id);
  if (!siswaId) return daftar;

  let ketemu = false;
  const hasil = daftar.map((opsi) => {
    if (opsi?.id !== siswaId) return opsi;
    ketemu = true;
    if (potret?.tidak_lagi_di_kelas && !opsi.tidak_lagi_di_kelas) {
      return { ...opsi, tidak_lagi_di_kelas: true };
    }
    return opsi;
  });

  if (!ketemu) {
    hasil.unshift({
      id: siswaId,
      kelas_id: null,
      User: { name: teksTerisi(potret?.nama_siswa) ?? '-' },
      Kelas: null,
      tidak_lagi_di_kelas: Boolean(potret?.tidak_lagi_di_kelas),
    });
  }

  return hasil;
}

/** Label teks untuk Autocomplete murid pada form ubah wali. */
export function labelOpsiSiswaWali(opsi) {
  if (!opsi || typeof opsi !== 'object') return '-';
  const nama = teksTerisi(opsi.User?.name) ?? teksTerisi(opsi.nama_siswa) ?? '-';
  if (opsi.tidak_lagi_di_kelas) {
    return `${nama} (Tidak lagi aktif)`;
  }
  const kelas = teksTerisi(opsi.Kelas?.nama_kelas);
  return kelas ? `${nama} — ${kelas}` : nama;
}

/** Menyusun badan `PUT /api/v1/admin-sekolah/wali-siswa/:id`. */
export function bangunPayloadUbahWali(waliData) {
  const hubunganKanonik = waliData?.hubungan === 'Wali Lainnya' ? 'wali_lainnya' : (waliData?.hubungan || '');
  const isWaliUtamaBool = typeof waliData?.is_wali_utama === 'boolean'
    ? waliData.is_wali_utama
    : waliData?.is_wali_utama === 'true';

  const mentah = {
    name: typeof waliData?.name === 'string' ? waliData.name.trim() : '',
    siswa_id: waliData?.siswa_id || '',
    hubungan: hubunganKanonik,
    pekerjaan: waliData?.pekerjaan ? String(waliData.pekerjaan).trim() : null,
    nomor_telepon: waliData?.nomor_telepon ? String(waliData.nomor_telepon).replace(/\D/g, '') : undefined,
    alamat: waliData?.alamat ? String(waliData.alamat).trim() : null,
    is_wali_utama: isWaliUtamaBool,
  };

  const out = {};
  for (const [k, v] of Object.entries(mentah)) {
    if (v === undefined || v === '') continue;
    out[k] = v;
  }
  return out;
}

/**
 * Membaca galat mutasi simpan/ubah wali (`POST` / `PUT /api/v1/admin-sekolah/wali-siswa`).
 * Membaca `errors[]`, lalu `msg`, lalu `message`; menandai putus jaringan sebagai `hasilTidakPasti: true`.
 */
export function bacaGalatSimpanWali(
  galat,
  { pesanBawaan = 'Terjadi kesalahan saat menyimpan data wali murid.' } = {},
) {
  const respons = galat?.response;
  const status = typeof respons?.status === 'number' ? respons.status : null;
  const data = adalahObjekBiasa(respons?.data) ? respons.data : null;

  const tanpaRespons = galat !== null && typeof galat === 'object' && !respons;
  if (tanpaRespons || (status !== null && status >= 500 && !data)) {
    return {
      status,
      kode: null,
      pesan: PESAN_SIMPAN_WALI_TIDAK_PASTI,
      hasilTidakPasti: true,
    };
  }

  const kode = teksTerisi(data?.kode);
  const pesanServer = (
    rangkumErrors(data?.errors)
    ?? teksTerisi(data?.msg)
    ?? teksTerisi(data?.message)
  );
  const pesanDariKode = kode === KODE_GALAT_WALI.SISWA_TIDAK_AKTIF
    ? 'Murid tidak lagi aktif di sekolah.'
    : null;

  return {
    status,
    kode,
    pesan: pesanServer ?? pesanDariKode ?? pesanBawaan,
    hasilTidakPasti: false,
  };
}
