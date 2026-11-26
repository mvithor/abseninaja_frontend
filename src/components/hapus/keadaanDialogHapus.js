import { cocokNama, normalisasiNama } from '../../utils/normalisasiNama.js';
import { bacaHasilHapus, bacaPenolakanHapus } from '../../utils/penolakanHapus.js';

export const ALASAN_NAMA_KOSONG = (
  'Nama pembanding tidak tersedia, sehingga penghapusan tidak dapat dikonfirmasi. '
  + 'Muat ulang data atau lengkapi nama terlebih dahulu.'
);

/** Judul bawaan dialog konfirmasi hapus. */
export function judulDialogHapus(entitas, judulKustom) {
  if (typeof judulKustom === 'string' && judulKustom.trim() !== '') return judulKustom.trim();
  const label = typeof entitas === 'string' && entitas.trim() !== '' ? entitas.trim() : 'data';
  return `Hapus ${label}?`;
}

/**
 * Mengevaluasi status tombol, ketersediaan nama pembanding, dan teks panduan dialog "ketik nama".
 * Fungsi murni agar seluruh syarat aktif/mati tombol dapat diuji tanpa DOM.
 */
export function evaluasiDialogHapus({ nama, isian = '', memproses = false } = {}) {
  const sibuk = Boolean(memproses);
  const namaTernormalisasi = normalisasiNama(nama);
  const namaKosong = namaTernormalisasi === '';
  const namaTampil = typeof nama === 'string' ? nama.trim() : '';
  const cocok = !namaKosong && cocokNama(isian, nama);
  const bisaKirim = cocok && !sibuk;
  const bisaTutup = !sibuk;

  let pesanStatus = 'Ketik nama persis seperti di atas untuk mengaktifkan tombol Hapus.';
  if (namaKosong) {
    pesanStatus = ALASAN_NAMA_KOSONG;
  } else if (cocok) {
    pesanStatus = 'Nama cocok. Tombol Hapus sekarang aktif.';
  }

  return {
    namaTampil,
    namaKosong,
    cocok,
    bisaKirim,
    bisaTutup,
    pesanStatus,
    alasanNamaKosong: namaKosong ? ALASAN_NAMA_KOSONG : null,
  };
}

/** Enter hanya boleh mengirim saat nama cocok, tidak sedang memproses, dan bukan komposisi IME. */
export function bolehKirimDenganEnter({ key, isComposing = false, bisaKirim = false } = {}) {
  return key === 'Enter' && !isComposing && Boolean(bisaKirim);
}

/** Menyiapkan data tampilan untuk PanelPenolakanHapus dari hasil `bacaPenolakanHapus` atau galat mentah. */
export function siapkanTampilanPenolakan(penolakan, { onAksiSaran, labelAksiSaran } = {}) {
  const data = bacaPenolakanHapus(penolakan);
  if (!data) return null;
  const adaSaran = Boolean(data.infoSaran);
  const tampilkanTombolSaran = adaSaran && typeof onAksiSaran === 'function';
  const labelTombol = (
    typeof labelAksiSaran === 'string' && labelAksiSaran.trim() !== ''
      ? labelAksiSaran.trim()
      : data.infoSaran?.label ?? null
  );

  return {
    data,
    pesan: data.pesan,
    kategori: data.kategori,
    teksSaran: data.infoSaran?.teks ?? null,
    kodeSaran: data.saran,
    tampilkanTombolSaran,
    labelTombolSaran: tampilkanTombolSaran ? labelTombol : null,
  };
}

export const KEADAAN_AWAL_DIALOG_HAPUS = Object.freeze({
  target: null,
  galat: null,
  peringatan: null,
});

/** Reducer murni untuk `useDialogHapus` (buka, tutup, galat penolakan, sukses + peringatan menetap). */
export function reducerDialogHapus(state, action) {
  switch (action?.type) {
    case 'BUKA':
      return { ...state, target: action.target ?? null, galat: null };
    case 'TUTUP':
      return { ...state, target: null, galat: null };
    case 'GALAT':
      return { ...state, galat: bacaPenolakanHapus(action.galat, action.opsi) };
    case 'BERSIHKAN_GALAT':
      return { ...state, galat: null };
    case 'BERHASIL': {
      const hasil = bacaHasilHapus(action.respons, action.opsi);
      return {
        target: null,
        galat: null,
        peringatan: hasil.peringatan,
      };
    }
    case 'BERSIHKAN_PERINGATAN':
      return { ...state, peringatan: null };
    default:
      return state;
  }
}
