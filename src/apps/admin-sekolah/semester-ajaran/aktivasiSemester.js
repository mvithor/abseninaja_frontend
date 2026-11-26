/**
 * Logika murni untuk penambahan, pembaruan, dan peringatan aktivasi semester tanpa offering.
 * Tanpa impor React/MUI/axios agar dapat diuji langsung dengan `node --test`.
 */

export const KODE_GALAT_SEMESTER = Object.freeze({
  TANPA_OFFERING: 'SEMESTER_TANPA_OFFERING',
  SEDANG_DIPROSES: 'SEMESTER_SEDANG_DIPROSES',
});

export const PESAN_SEMESTER_SEDANG_DIPROSES = 'Semester sedang diproses, coba lagi sebentar';

export const PESAN_BAWAAN_TANPA_OFFERING = (
  'Semester ini belum memiliki mata pelajaran (offering). Tetap aktifkan tanpa mata pelajaran?'
);

export const KEADAAN_AWAL_FORM_TAMBAH_SEMESTER = Object.freeze({
  semester: '',
  tahun_ajaran_id: '',
  is_aktif: 'false',
  is_locked: 'false',
});

export const KEADAAN_AWAL_KONFIRMASI_SEMESTER = Object.freeze({
  terbuka: false,
  pesan: '',
  payloadTertunda: null,
});

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

const adalahObjekBiasa = (nilai) => (
  nilai !== null
  && typeof nilai === 'object'
  && !Array.isArray(nilai)
  && !(nilai instanceof Error)
);

const keBoolean = (nilai) => nilai === true || nilai === 'true';

/**
 * Menyusun badan permintaan POST/PUT semester ajaran.
 * `konfirmasi_tanpa_offering: true` (boolean JSON ketat) HANYA disertakan bila `konfirmasiTanpaOffering === true`
 * dan `is_aktif` bernilai true; pengiriman biasa tidak pernah membawa kunci ini (aman untuk backend lama).
 */
export function bangunPayloadSemester(formState, { konfirmasiTanpaOffering = false } = {}) {
  const isAktif = keBoolean(formState?.is_aktif);
  const isLocked = keBoolean(formState?.is_locked);
  const payload = {
    tahun_ajaran_id: formState?.tahun_ajaran_id ?? '',
    semester: formState?.semester ?? '',
    is_aktif: isAktif,
    is_locked: isLocked,
  };

  if (konfirmasiTanpaOffering === true && isAktif) {
    payload.konfirmasi_tanpa_offering = true;
  }

  return payload;
}

const rangkumDaftarGalat = (errors) => {
  if (!Array.isArray(errors) || errors.length === 0) return null;
  const bagian = errors
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (adalahObjekBiasa(item)) return teksTerisi(item.message) ?? teksTerisi(item.msg) ?? '';
      return '';
    })
    .filter(Boolean);
  return bagian.length > 0 ? bagian.join(', ') : null;
};

/**
 * Mengklasifikasikan galat penyimpanan semester ajaran:
 * - 409 `SEMESTER_TANPA_OFFERING`: butuh dialog konfirmasi menetap berisi pesan server;
 * - 409 `SEMESTER_SEDANG_DIPROSES`: pesan tetap "Semester sedang diproses, coba lagi sebentar";
 * - lainnya: galat menetap dari `errors[]` -> `msg` -> `message` -> `pesanBawaan`.
 */
export function klasifikasiGalatSemester(
  galat,
  { pesanBawaan = 'Terjadi kesalahan saat menyimpan data semester ajaran' } = {},
) {
  const respons = galat?.response;
  const status = typeof respons?.status === 'number' ? respons.status : null;
  const data = adalahObjekBiasa(respons?.data) ? respons.data : null;
  const kode = teksTerisi(data?.kode);

  if (status === 409 && kode === KODE_GALAT_SEMESTER.TANPA_OFFERING) {
    return {
      jenis: 'KONFIRMASI_TANPA_OFFERING',
      status: 409,
      kode,
      pesan: teksTerisi(data?.msg) ?? teksTerisi(data?.message) ?? PESAN_BAWAAN_TANPA_OFFERING,
    };
  }

  if (status === 409 && kode === KODE_GALAT_SEMESTER.SEDANG_DIPROSES) {
    return {
      jenis: 'SEDANG_DIPROSES',
      status: 409,
      kode,
      pesan: PESAN_SEMESTER_SEDANG_DIPROSES,
    };
  }

  const pesan = (
    rangkumDaftarGalat(data?.errors)
    ?? teksTerisi(data?.msg)
    ?? teksTerisi(data?.message)
    ?? pesanBawaan
  );

  return {
    jenis: 'GALAT',
    status,
    kode,
    pesan,
  };
}

/**
 * Reducer murni untuk daur hidup dialog konfirmasi aktivasi tanpa offering.
 * Setiap perubahan isian, penutupan dialog, pengiriman biasa, atau selesainya pengiriman ulang
 * menghapus `payloadTertunda` sehingga `konfirmasi_tanpa_offering` tidak pernah terbawa.
 */
export function reducerKonfirmasiSemester(state, action) {
  switch (action?.type) {
    case 'BUTUH_KONFIRMASI':
      return {
        terbuka: true,
        pesan: teksTerisi(action.pesan) ?? PESAN_BAWAAN_TANPA_OFFERING,
        payloadTertunda: bangunPayloadSemester(action.payload, { konfirmasiTanpaOffering: false }),
      };
    case 'ISIAN_DIUBAH':
    case 'MULAI_KIRIM_NORMAL':
    case 'TUTUP':
    case 'SELESAI':
      return KEADAAN_AWAL_KONFIRMASI_SEMESTER;
    default:
      return state;
  }
}

/**
 * Menghasilkan payload pengiriman ulang SATU KALI dengan `konfirmasi_tanpa_offering: true`
 * hanya bila dialog konfirmasi sedang terbuka dengan payload tertunda yang aktif.
 */
export function siapkanPayloadKonfirmasiUlang(state) {
  if (!state?.terbuka || !state?.payloadTertunda) return null;
  const payload = bangunPayloadSemester(state.payloadTertunda, { konfirmasiTanpaOffering: true });
  return payload.konfirmasi_tanpa_offering === true ? payload : null;
}
