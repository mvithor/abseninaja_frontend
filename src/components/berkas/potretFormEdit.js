// Keputusan murni kapan form edit boleh diisi dari data server ("potret").
// Form edit hanya diisi dari data yang diambil SESUDAH layar dipasang dan sesudah simpanan
// sebelumnya untuk id yang sama selesai. Cache lama tidak pernah dipakai sebagai isi form,
// dan sesudah potret diambil, refetch apa pun tidak lagi mengubah isi form.

export const KEADAAN_AWAL_POTRET = Object.freeze({
  idPotret: null,
  idBatas: null,
  batasPembaruan: 0,
  menungguSimpanan: false,
});

const normalkanId = (nilai) => (nilai === undefined || nilai === null ? '' : String(nilai).trim());

/**
 * Kunci mutasi simpan edit, dipakai bersama oleh layar edit (useMutation) dan pembungkusnya
 * (useIsMutating) agar simpanan yang masih berjalan dari kunjungan sebelumnya terdeteksi.
 */
export function kunciSimpanEdit(sumber, id) {
  return ['simpan-edit', String(sumber), normalkanId(id)];
}

/**
 * Satu langkah keputusan potret.
 *
 * Masukan:
 * - `idSaatIni`: id pada URL.
 * - `data`, `dataId`: data kueri detail dan id di dalamnya.
 * - `status`, `fetchStatus`: status kueri TanStack (`success`/`error`/`pending`, `idle`/`fetching`/`paused`).
 * - `jumlahPembaruanData`: `dataUpdateCount` kueri detail saat ini.
 * - `adaSimpananBerjalan`: ada mutasi simpan untuk id ini yang belum selesai.
 *
 * Aksi:
 * - `ambil`: isi form dari `data` sekarang (sekali per id).
 * - `muatUlang`: simpanan sebelumnya baru selesai; ambil ulang data sebelum mengisi form.
 * - `tunggu`: belum boleh mengisi form.
 */
export function langkahPotretFormEdit(keadaan = KEADAAN_AWAL_POTRET, masukan = {}) {
  const {
    idSaatIni,
    data,
    dataId,
    status,
    fetchStatus,
    jumlahPembaruanData = 0,
    adaSimpananBerjalan = false,
  } = masukan;
  const kunci = normalkanId(idSaatIni);
  const jumlah = Number.isFinite(jumlahPembaruanData) ? jumlahPembaruanData : 0;

  if (!kunci) return { aksi: 'tunggu', keadaan };
  if (keadaan.idPotret === kunci) return { aksi: 'tunggu', keadaan };

  let berikut = keadaan;
  if (berikut.idBatas !== kunci) {
    // Pengamatan pertama untuk id ini: data yang sudah ada di cache tidak dihitung segar.
    berikut = {
      idPotret: null,
      idBatas: kunci,
      batasPembaruan: jumlah,
      menungguSimpanan: false,
    };
  }

  if (adaSimpananBerjalan) {
    return {
      aksi: 'tunggu',
      keadaan: berikut.menungguSimpanan ? berikut : { ...berikut, menungguSimpanan: true },
    };
  }

  if (berikut.menungguSimpanan) {
    // Data yang datang sebelum simpanan selesai bisa jadi lama: minta data baru dan
    // hanya terima pembaruan sesudah titik ini.
    return {
      aksi: 'muatUlang',
      keadaan: { ...berikut, menungguSimpanan: false, batasPembaruan: jumlah },
    };
  }

  const idCocok =
    dataId === undefined || dataId === null || normalkanId(dataId) === kunci;
  const dataSegar =
    data !== undefined &&
    data !== null &&
    status === 'success' &&
    fetchStatus === 'idle' &&
    jumlah > berikut.batasPembaruan &&
    idCocok;

  if (!dataSegar) return { aksi: 'tunggu', keadaan: berikut };

  return { aksi: 'ambil', keadaan: { ...berikut, idPotret: kunci } };
}

/**
 * Status tampilan pembungkus form edit selama potret belum ada.
 * Urutan: simpanan sebelumnya masih berjalan, luring, galat, lalu memuat.
 */
export function statusTungguPotret({
  adaPotret = false,
  adaSimpananBerjalan = false,
  fetchStatus,
  status,
} = {}) {
  if (adaPotret) return 'siap';
  if (adaSimpananBerjalan) return 'simpananBerjalan';
  if (fetchStatus === 'paused') return 'luring';
  if (status === 'error' && fetchStatus === 'idle') return 'galat';
  return 'memuat';
}

export const PESAN_TUNGGU_POTRET = Object.freeze({
  simpananBerjalan:
    'Perubahan sebelumnya masih dikirim. Formulir dibuka sesudah hasilnya diterima.',
  luring: 'Perangkat sedang luring. Formulir dibuka sesudah data terbaru berhasil dimuat.',
  galat: 'Data terbaru belum dapat dimuat. Periksa koneksi lalu coba lagi.',
});
