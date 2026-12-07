/**
 * Logika murni untuk penambahan, pembaruan, dan peringatan aktivasi semester tanpa offering.
 * Tanpa impor React/MUI/axios agar dapat diuji langsung dengan `node --test`.
 */

export const KODE_GALAT_SEMESTER = Object.freeze({
  TANPA_OFFERING: 'SEMESTER_TANPA_OFFERING',
  SEDANG_DIPROSES: 'SEMESTER_SEDANG_DIPROSES',
  TANGGAL_WAJIB: 'SEMESTER_TANGGAL_WAJIB',
  TANGGAL_TUMPANG_TINDIH: 'SEMESTER_TANGGAL_TUMPANG_TINDIH',
});

// W9-1: teks web untuk 409 tanggal; selalu ditampilkan menetap dan isian form tidak diubah.
const PESAN_GALAT_TANGGAL = Object.freeze({
  [KODE_GALAT_SEMESTER.TANGGAL_WAJIB]: (
    'Isi tanggal mulai dan tanggal selesai semester sebelum mengaktifkannya. Belum ada yang disimpan.'
  ),
  [KODE_GALAT_SEMESTER.TANGGAL_TUMPANG_TINDIH]: (
    'Rentang tanggal bertumpang tindih dengan semester lain (tanggal ujung yang sama juga dihitung). '
    + 'Periksa kolom Periode di daftar semester, lalu ubah tanggalnya. Belum ada yang disimpan.'
  ),
});

export const PESAN_SEMESTER_SEDANG_DIPROSES = 'Semester sedang diproses, coba lagi sebentar';

export const PESAN_SEMESTER_HASIL_TIDAK_PASTI = (
  'Hasil penyimpanan semester belum dapat dipastikan karena koneksi terputus atau sistem tidak menjawab. '
  + 'Periksa daftar semester sebelum menyimpan lagi.'
);

/**
 * Opsi mutasi simpan semester: permintaan langsung dicoba walau luring, sehingga form tidak terkunci
 * tanpa pesan dan tidak terkirim sendiri ketika daring kembali; galat jaringan menjadi hasil belum pasti.
 */
export const OPSI_MUTASI_SEMESTER = Object.freeze({
  networkMode: 'always',
});

/**
 * Isian dan tombol Simpan semester terkunci selama permintaan berjalan dan sesudah berhasil
 * (sampai pindah halaman), agar klik kedua tidak mengirim PUT/POST lagi.
 */
export function kirimSemesterTerkunci({ sedangMengirim = false, sudahBerhasil = false, kunciKirim = false } = {}) {
  return Boolean(sedangMengirim || sudahBerhasil || kunciKirim);
}

export const PESAN_BAWAAN_TANPA_OFFERING = (
  'Semester ini belum memiliki mata pelajaran, sehingga setelah diaktifkan belum ada jadwal atau mata pelajaran yang berjalan. '
  + 'Isi atau salin mata pelajaran lebih dulu, atau tetap aktifkan sekarang.'
);

export const KEADAAN_AWAL_FORM_TAMBAH_SEMESTER = Object.freeze({
  semester: '',
  tahun_ajaran_id: '',
  is_aktif: 'false',
  is_locked: 'false',
  tanggal_mulai: '',
  tanggal_selesai: '',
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
 * Pesan galat untuk layar semester dan tahun ajaran: `msg` lalu `message` dari backend, kecuali 5xx atau pesan teknis
 * berbahasa Inggris (mis. "Internal Server Error"), yang diganti `pesanBawaan`.
 */
export function pesanGalatPengguna(galat, pesanBawaan) {
  const respons = galat?.response;
  const status = typeof respons?.status === 'number' ? respons.status : null;
  if (status !== null && status >= 500) return pesanBawaan;
  const data = adalahObjekBiasa(respons?.data) ? respons.data : null;
  const pesan = teksTerisi(data?.msg) ?? teksTerisi(data?.message);
  return pesan && !/server/i.test(pesan) ? pesan : pesanBawaan;
}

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

  // W9-1: selalu berpasangan; server menolak null/teks kosong, jadi tanpa pasangan kedua kunci tidak dikirim.
  const mulai = teksTerisi(formState?.tanggal_mulai);
  const selesai = teksTerisi(formState?.tanggal_selesai);
  if (mulai && selesai) {
    payload.tanggal_mulai = mulai;
    payload.tanggal_selesai = selesai;
  }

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

/** Galat tentang tanggal ditampilkan di dekat isian tanggal (di ponsel, bagian atas kartu tidak terlihat saat menyimpan). */
export const galatDiIsianTanggal = (info) => Object.hasOwn(PESAN_GALAT_TANGGAL, info?.kode ?? '');

/**
 * Mengklasifikasikan galat penyimpanan semester ajaran:
 * - 409 `SEMESTER_TANPA_OFFERING`: butuh dialog konfirmasi menetap memakai teks web sendiri (bukan istilah teknis server);
 * - 409 `SEMESTER_SEDANG_DIPROSES`: pesan tetap "Semester sedang diproses, coba lagi sebentar";
 * - tanpa respons atau 5xx tanpa badan JSON: hasil belum pasti (`HASIL_TIDAK_PASTI`);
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
      pesan: PESAN_BAWAAN_TANPA_OFFERING,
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

  if (status === 409 && Object.hasOwn(PESAN_GALAT_TANGGAL, kode ?? '')) {
    return { jenis: 'GALAT', status, kode, pesan: PESAN_GALAT_TANGGAL[kode] };
  }

  // Tanpa respons (luring, jaringan putus, batas waktu) atau 5xx tanpa badan JSON (gateway):
  // server mungkin sudah menyimpan, jadi hasilnya belum pasti.
  const tanpaRespons = galat !== null && typeof galat === 'object' && !respons;
  if (tanpaRespons || (status !== null && status >= 500 && !data)) {
    return {
      jenis: 'HASIL_TIDAK_PASTI',
      status,
      kode,
      pesan: PESAN_SEMESTER_HASIL_TIDAK_PASTI,
    };
  }

  const pesan = status !== null && status >= 500
    ? pesanBawaan
    : rangkumDaftarGalat(data?.errors) ?? pesanGalatPengguna(galat, pesanBawaan);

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

/** Membentuk permintaan POST normal untuk tambah semester ajaran (tanpa flag konfirmasi). */
export function buatPermintaanTambahSemester(formState) {
  return {
    method: 'post',
    url: '/api/v1/admin-sekolah/semester-ajaran',
    data: bangunPayloadSemester(formState, { konfirmasiTanpaOffering: false }),
  };
}

/** Membentuk permintaan POST kirim ulang tambah semester dengan `konfirmasi_tanpa_offering: true`. */
export function buatPermintaanTambahSemesterUlang(stateKonfirmasi) {
  const data = siapkanPayloadKonfirmasiUlang(stateKonfirmasi);
  if (!data) return null;
  return {
    method: 'post',
    url: '/api/v1/admin-sekolah/semester-ajaran',
    data,
  };
}

/** Membentuk permintaan PUT normal untuk ubah semester ajaran (tanpa flag konfirmasi). */
export function buatPermintaanUbahSemester(id, formState) {
  return {
    method: 'put',
    url: `/api/v1/admin-sekolah/semester-ajaran/${id}`,
    data: bangunPayloadSemester(formState, { konfirmasiTanpaOffering: false }),
  };
}

/** Membentuk permintaan PUT kirim ulang ubah semester dengan `konfirmasi_tanpa_offering: true`. */
export function buatPermintaanUbahSemesterUlang(id, stateKonfirmasi) {
  const data = siapkanPayloadKonfirmasiUlang(stateKonfirmasi);
  if (!data) return null;
  return {
    method: 'put',
    url: `/api/v1/admin-sekolah/semester-ajaran/${id}`,
    data,
  };
}

/** Halaman daftar semester yang langsung membuka dialog salin untuk semester `id` (parameter `?salin=`). */
export const PARAM_SALIN = 'salin';
export function alamatBukaSalin(id) {
  const teks = typeof id === 'string' ? id.trim() : '';
  return teks
    ? `/dashboard/admin-sekolah/semester-ajaran?${PARAM_SALIN}=${encodeURIComponent(teks)}`
    : '/dashboard/admin-sekolah/semester-ajaran';
}

/**
 * Dari dialog SEMESTER_TANPA_OFFERING pada form tambah: kirim ulang SATU KALI sebagai semester NONAKTIF (tanpa
 * `konfirmasi_tanpa_offering`), supaya mata pelajaran bisa disalin lebih dulu lalu semester diaktifkan sesudahnya.
 * `lanjutSalin: true` menandai bahwa sesudah berhasil layar membuka alat salin untuk semester baru itu.
 */
export function buatPermintaanTambahSemesterNonaktif(stateKonfirmasi) {
  if (!stateKonfirmasi?.terbuka || !stateKonfirmasi?.payloadTertunda) return null;
  return {
    method: 'post',
    url: '/api/v1/admin-sekolah/semester-ajaran',
    data: bangunPayloadSemester({ ...stateKonfirmasi.payloadTertunda, is_aktif: false }, { konfirmasiTanpaOffering: false }),
    lanjutSalin: true,
  };
}

/** Id semester dari jawaban POST tambah semester (`{ msg, data: { id } }`), atau '' bila tidak ada. */
export function idSemesterDariRespons(respons) {
  const id = respons?.data?.id;
  return typeof id === 'string' && id.trim() ? id.trim() : '';
}

export const LABEL_SIMPAN_NONAKTIF_LALU_SALIN = 'Simpan Nonaktif lalu Salin';
export const KETERANGAN_SIMPAN_NONAKTIF_LALU_SALIN = (
  'Disarankan: simpan semester ini sebagai nonaktif, salin mata pelajaran dan jadwal dari semester lain, '
  + 'lalu aktifkan sesudah hasil salinan ditinjau. Halaman Jadwal Pelajaran hanya menampilkan semester aktif.'
);

/**
 * Sambungan dialog SEMESTER_TANPA_OFFERING pada form tambah: tombol peringatan mengirim ulang dengan
 * `konfirmasi_tanpa_offering` (semester AKTIF tanpa mapel); tombol salin menyimpan NONAKTIF lalu membuka alat salin.
 * `kirimUlang(buatPermintaan)` adalah satu jalur kirim ulang form (mengunci klik ganda).
 */
export function aksiDialogTambahSemester(kirimUlang) {
  return {
    onKonfirmasi: () => kirimUlang(buatPermintaanTambahSemesterUlang),
    aksiSalin: {
      label: LABEL_SIMPAN_NONAKTIF_LALU_SALIN,
      keterangan: KETERANGAN_SIMPAN_NONAKTIF_LALU_SALIN,
      onClick: () => kirimUlang(buatPermintaanTambahSemesterNonaktif),
    },
  };
}

/** Tombol dialog tanpa offering yang menampilkan "Memproses...": hanya yang benar-benar diklik, selama permintaan berjalan. */
export function tombolDialogMemproses({ memproses = false, aksiDiklik = null } = {}) {
  return memproses && (aksiDiklik === 'salin' || aksiDiklik === 'konfirmasi') ? aksiDiklik : null;
}

/** Sesudah tambah berhasil: `lanjutSalin` langsung membuka alat salin; selain itu kembali ke daftar sesudah jeda. */
export function navigasiSesudahTambahSemester({ berhasil = false, permintaan = null } = {}) {
  if (!berhasil || permintaan?.lanjutSalin === true) return null;
  return { alamat: '/dashboard/admin-sekolah/semester-ajaran', tundaMs: 3000 };
}
