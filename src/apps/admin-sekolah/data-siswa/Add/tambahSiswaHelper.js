/**
 * Logika murni form tambah murid (`SiswaForm.jsx`):
 * memastikan seluruh nilai awal isian teks berupa string kosong (bukan `null`, temuan W-5),
 * menyusun badan `POST /api/v1/admin-sekolah/siswa`, dan mengklasifikasikan galat.
 */

export const KEADAAN_AWAL_FORM_TAMBAH_SISWA = Object.freeze({
  name: '',
  email: '',
  password: '',
  kelas_id: '',
  nis: '',
  tanggal_lahir: null,
});

export const OPSI_MUTASI_TAMBAH_SISWA = Object.freeze({
  networkMode: 'always',
});

export const PESAN_TAMBAH_SISWA_TIDAK_PASTI = (
  'Hasil penambahan murid belum dapat dipastikan karena koneksi terputus atau server tidak menjawab. '
  + 'Periksa daftar murid sebelum mencoba lagi.'
);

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
  if (formState?.tanggal_lahir) {
    payload.tanggal_lahir = formState.tanggal_lahir;
  }
  return payload;
}

/** Membaca galat mutasi tambah murid (`errors[]` -> `msg` -> `message`, serta deteksi putus jaringan). */
export function bacaGalatTambahSiswa(
  galat,
  { pesanBawaan = 'Terjadi kesalahan saat menambahkan data murid.' } = {},
) {
  const respons = galat?.response;
  const status = typeof respons?.status === 'number' ? respons.status : null;
  const data = adalahObjekBiasa(respons?.data) ? respons.data : null;

  const tanpaRespons = galat !== null && typeof galat === 'object' && !respons;
  if (tanpaRespons || (status !== null && status >= 500 && !data)) {
    return {
      status,
      kode: null,
      pesan: PESAN_TAMBAH_SISWA_TIDAK_PASTI,
      hasilTidakPasti: true,
    };
  }

  const pesan = (
    rangkumErrors(data?.errors)
    ?? teksTerisi(data?.msg)
    ?? teksTerisi(data?.message)
    ?? pesanBawaan
  );

  return {
    status,
    kode: teksTerisi(data?.kode),
    pesan,
    hasilTidakPasti: false,
  };
}
