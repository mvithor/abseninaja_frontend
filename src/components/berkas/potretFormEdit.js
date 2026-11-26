// Keputusan murni kapan form edit boleh diisi dari data server ("potret").
// Form edit hanya diisi dari data yang diambil SESUDAH layar dipasang dan sesudah simpanan
// sebelumnya untuk id yang sama selesai. Cache lama tidak pernah dipakai sebagai isi form,
// dan sesudah potret diambil, refetch apa pun tidak lagi mengubah isi form.

export const KEADAAN_AWAL_POTRET = Object.freeze({
  idPotret: null,
  versiPotret: 0,
  idBatas: null,
  batasPembaruan: 0,
  menungguSimpanan: false,
  potretGagal: false,
});

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const normalkanIdPotret = (nilai) => {
  if (nilai === undefined || nilai === null) return '';
  const teks = String(nilai).trim();
  return POLA_UUID.test(teks) ? teks.toLowerCase() : teks;
};

/**
 * Kunci mutasi simpan edit, dipakai bersama oleh layar edit (useMutation) dan pembungkusnya
 * (useIsMutating) agar simpanan yang masih berjalan dari kunjungan sebelumnya terdeteksi.
 */
export function kunciSimpanEdit(sumber, id) {
  return ['simpan-edit', String(sumber), normalkanIdPotret(id)];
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
 * - `ambil`: isi form dari `data` sekarang (sekali per id), dengan nomor `versiPotret` baru.
 * - `buang`: buang potret lama karena `id` berubah.
 * - `muatUlang`: simpanan sebelumnya baru selesai; ambil ulang data sebelum mengisi form.
 * - `tunggu`: belum boleh mengisi form (bila `keadaan.potretGagal` bernilai true, kueri sudah
 *   sukses dan segar tetapi potret tidak dapat diambil).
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
  const kunci = normalkanIdPotret(idSaatIni);
  const jumlah = Number.isFinite(jumlahPembaruanData) ? jumlahPembaruanData : 0;
  const versiSaatIni = Number.isFinite(keadaan.versiPotret) ? keadaan.versiPotret : 0;

  if (!kunci) {
    if (keadaan.idPotret !== null) {
      return {
        aksi: 'buang',
        keadaan: { ...KEADAAN_AWAL_POTRET, versiPotret: versiSaatIni },
      };
    }
    if (keadaan.idBatas !== null || keadaan.potretGagal || keadaan.menungguSimpanan) {
      return {
        aksi: 'tunggu',
        keadaan: { ...KEADAAN_AWAL_POTRET, versiPotret: versiSaatIni },
      };
    }
    return { aksi: 'tunggu', keadaan };
  }

  if (keadaan.idPotret === kunci) return { aksi: 'tunggu', keadaan };

  const adaPotretLama = keadaan.idPotret !== null;
  let berikut = keadaan;
  if (berikut.idBatas !== kunci) {
    // Pengamatan pertama untuk id ini: data yang sudah ada di cache tidak dihitung segar.
    berikut = {
      idPotret: null,
      versiPotret: versiSaatIni,
      idBatas: kunci,
      batasPembaruan: jumlah,
      menungguSimpanan: false,
      potretGagal: false,
    };
  }

  if (adaSimpananBerjalan) {
    const keadaanBaru =
      berikut.menungguSimpanan && !berikut.potretGagal
        ? berikut
        : { ...berikut, menungguSimpanan: true, potretGagal: false };
    return {
      aksi: adaPotretLama ? 'buang' : 'tunggu',
      keadaan: keadaanBaru,
    };
  }

  if (berikut.menungguSimpanan) {
    // Data yang datang sebelum simpanan selesai bisa jadi lama: minta data baru dan
    // hanya terima pembaruan sesudah titik ini.
    return {
      aksi: 'muatUlang',
      keadaan: {
        ...berikut,
        menungguSimpanan: false,
        batasPembaruan: jumlah,
        potretGagal: false,
      },
    };
  }

  const kueriSegarSelesai =
    status === 'success' && fetchStatus === 'idle' && jumlah > berikut.batasPembaruan;

  if (!kueriSegarSelesai) {
    const keadaanBaru = berikut.potretGagal ? { ...berikut, potretGagal: false } : berikut;
    return {
      aksi: adaPotretLama ? 'buang' : 'tunggu',
      keadaan: keadaanBaru,
    };
  }

  const idCocok =
    dataId === undefined || dataId === null || normalkanIdPotret(dataId) === kunci;
  const dataValid = data !== undefined && data !== null && idCocok;

  if (!dataValid) {
    return {
      aksi: 'tunggu',
      keadaan: berikut.potretGagal ? berikut : { ...berikut, potretGagal: true },
    };
  }

  return {
    aksi: 'ambil',
    keadaan: {
      ...berikut,
      idPotret: kunci,
      versiPotret: versiSaatIni + 1,
      potretGagal: false,
    },
  };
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
  gagalPotret = false,
} = {}) {
  if (adaPotret) return 'siap';
  if (adaSimpananBerjalan) return 'simpananBerjalan';
  if (fetchStatus === 'paused') return 'luring';
  if ((status === 'error' || gagalPotret) && fetchStatus === 'idle') return 'galat';
  return 'memuat';
}

export const PESAN_TUNGGU_POTRET = Object.freeze({
  simpananBerjalan:
    'Perubahan sebelumnya masih dikirim. Formulir dibuka sesudah hasilnya diterima.',
  luring: 'Perangkat sedang luring. Formulir dibuka sesudah data terbaru berhasil dimuat.',
  galat: 'Data terbaru belum dapat dimuat. Periksa koneksi lalu coba lagi.',
});
