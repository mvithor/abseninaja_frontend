import { bacaPenolakanHapus } from '../../utils/penolakanHapus.js';

/**
 * Logika murni pengelolaan dialog hapus sederhana (tanpa konfirmasi ketik nama)
 * dan ketahanan panel penolakan 409 untuk Kelas, Ekskul, Tingkat, dan Status Kehadiran.
 * Tanpa impor React/MUI/axios agar dapat diuji langsung dengan `node --test`.
 */

/** Durasi pesan sukses singkat (ms) pada layar hapus non-akun. */
export const DURASI_PESAN_SUKSES_HAPUS = 3000;

/** Panel penolakan 409/hapus bersifat menetap (0 ms, tidak pernah ditutup pewaktu otomatis). */
export const DURASI_PANEL_PENOLAKAN_HAPUS = 0;

export const KEADAAN_AWAL_HAPUS_SEDERHANA = Object.freeze({
  idSasaran: null,
  dialogTerbuka: false,
  penolakan: null,
  pesanSukses: '',
});

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai : '');

/**
 * Menyusun pesan bawaan galat hapus dari larik `errors` bila ada, atau pesan bawaan layar.
 */
export function pesanBawaanGalatHapus(err, pesanDefault) {
  const errorDetails = err?.response?.data?.errors;
  if (Array.isArray(errorDetails) && errorDetails.length > 0) {
    const gabungan = errorDetails.filter((item) => typeof item === 'string' && item.trim() !== '').join(', ');
    if (gabungan !== '') return gabungan;
  }
  return pesanDefault;
}

/**
 * Menegaskan bahwa penolakan hapus (termasuk 409) selalu menetap selama masih terisi.
 * Panel hanya boleh hilang oleh tindakan eksplisit pengguna (`TUTUP_PENOLAKAN`),
 * penghapusan berikutnya (`MULAI_HAPUS`), atau penghapusan yang sukses (`HAPUS_BERHASIL`).
 */
export function penolakanHarusMenetap(penolakan) {
  return Boolean(penolakan) && DURASI_PANEL_PENOLAKAN_HAPUS === 0;
}

/**
 * Keputusan murni klik tombol Hapus pada dialog sederhana untuk mencegah kirim ganda
 * secara sinkron sebelum state `isPending` TanStack Query terbarui (L-1).
 */
export function putuskanHapusSederhana({
  idSasaran,
  memproses = false,
  terkunci = false,
} = {}) {
  if (memproses || terkunci) {
    return { kirim: false, alasan: 'SIBUK', id: null };
  }
  if (idSasaran === null || idSasaran === undefined || idSasaran === '') {
    return { kirim: false, alasan: 'TIDAK_ADA_SASARAN', id: null };
  }
  return { kirim: true, alasan: null, id: idSasaran };
}

/**
 * Reducer murni untuk empat layar hapus non-akun.
 * `PEWAKTU_SUKSES_HABIS` HANYA mengosongkan `pesanSukses` dan TIDAK PERNAH menghapus `penolakan`
 * (menjaga panel penolakan 409 tetap menetap sesudah pewaktu selesai).
 */
export function reducerHapusSederhana(state, action) {
  switch (action?.type) {
    case 'BUKA_DIALOG':
      return {
        ...state,
        idSasaran: action.id ?? null,
        dialogTerbuka: true,
      };
    case 'TUTUP_DIALOG':
      return {
        ...state,
        idSasaran: null,
        dialogTerbuka: false,
      };
    case 'MULAI_HAPUS':
      return {
        ...state,
        penolakan: null,
      };
    case 'HAPUS_BERHASIL':
      return {
        idSasaran: null,
        dialogTerbuka: false,
        penolakan: null,
        pesanSukses: teksTerisi(action.pesan),
      };
    case 'HAPUS_GALAT':
      return {
        idSasaran: null,
        dialogTerbuka: false,
        penolakan: bacaPenolakanHapus(action.galat, action.opsi),
        pesanSukses: '',
      };
    case 'SET_SUKSES':
      return {
        ...state,
        pesanSukses: teksTerisi(action.pesan),
      };
    case 'PEWAKTU_SUKSES_HABIS':
      return {
        ...state,
        pesanSukses: '',
      };
    case 'TUTUP_PENOLAKAN':
      return {
        ...state,
        penolakan: null,
      };
    default:
      return state;
  }
}
