import { cocokNama, normalisasiNama } from '../../utils/normalisasiNama.js';
import { bacaHasilHapus, bacaPenolakanHapus } from '../../utils/penolakanHapus.js';

export const ALASAN_NAMA_KOSONG = (
  'Nama pembanding tidak tersedia, sehingga penghapusan tidak dapat dikonfirmasi. '
  + 'Muat ulang data atau lengkapi nama terlebih dahulu.'
);

/** Satu penentu "sibuk" gabungan agar aksi hapus dan aksi saran tidak berjalan bersamaan. */
export function adalahSibukDialog({ memproses = false, memprosesSaran = false } = {}) {
  return Boolean(memproses || memprosesSaran);
}

/** Judul bawaan dialog konfirmasi hapus. */
export function judulDialogHapus(entitas, judulKustom) {
  if (typeof judulKustom === 'string' && judulKustom.trim() !== '') return judulKustom.trim();
  const label = typeof entitas === 'string' && entitas.trim() !== '' ? entitas.trim() : 'data';
  return `Hapus ${label}?`;
}

/**
 * Memilih props tampilan dialog: saat `open` true selalu memakai nilai terkini;
 * saat `open` false (selama transisi keluar), mempertahankan cuplikan terakhir
 * agar tidak muncul kedipan "Nama pembanding tidak tersedia" ketika induk mengosongkan target.
 */
export function pilihPropsTampilDialog(open, terkini, cuplikanTerakhir) {
  if (open) return terkini;
  return cuplikanTerakhir ?? terkini;
}

/**
 * Mengevaluasi status tombol, ketersediaan nama pembanding, dan teks panduan dialog "ketik nama".
 * Fungsi murni agar seluruh syarat aktif/mati tombol dapat diuji tanpa DOM.
 */
export function evaluasiDialogHapus({
  nama,
  isian = '',
  memproses = false,
  memprosesSaran = false,
} = {}) {
  const sibuk = adalahSibukDialog({ memproses, memprosesSaran });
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
    sibuk,
    bisaKirim,
    bisaTutup,
    pesanStatus,
    alasanNamaKosong: namaKosong ? ALASAN_NAMA_KOSONG : null,
  };
}

/**
 * Keputusan murni untuk pengiriman form dialog konfirmasi hapus.
 * Melindungi dari kirim saat nama belum cocok, dialog sibuk, atau sedang terkunci terhadap kirim ganda.
 */
export function putuskanKirimDialog({
  nama,
  isian = '',
  memproses = false,
  memprosesSaran = false,
  terkunci = false,
} = {}) {
  const keadaan = evaluasiDialogHapus({ nama, isian, memproses, memprosesSaran });
  if (!keadaan.bisaKirim || terkunci) {
    return { kirim: false, nilai: null };
  }
  return { kirim: true, nilai: isian };
}

/**
 * Enter hanya boleh mengirim saat nama cocok, tidak sibuk, bukan komposisi IME,
 * dan bukan `keyCode === 229` (pola Safari saat mengakhiri komposisi).
 */
export function bolehKirimDenganEnter({
  key,
  isComposing = false,
  keyCode = 0,
  bisaKirim = false,
} = {}) {
  if (key !== 'Enter') return false;
  if (isComposing || keyCode === 229) return false;
  return Boolean(bisaKirim);
}

/**
 * Menyiapkan data tampilan untuk PanelPenolakanHapus dari hasil `bacaPenolakanHapus` atau galat mentah.
 * Teks saran hanya ditampilkan bila tombol aksi (`onAksiSaran`) tersedia agar pesan server tidak terulang.
 */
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
    teksSaran: tampilkanTombolSaran ? data.infoSaran.teks : null,
    kodeSaran: data.saran,
    tampilkanTombolSaran,
    labelTombolSaran: tampilkanTombolSaran ? labelTombol : null,
  };
}

export const KEADAAN_AWAL_DIALOG_HAPUS = Object.freeze({
  target: null,
  galat: null,
  daftarPeringatan: Object.freeze([]),
  urutanPeringatan: 0,
});

const ambilIdSasaran = (target) => {
  if (target === null || target === undefined) return null;
  if (typeof target === 'object') return target.id ?? null;
  return target;
};

const cocokIdSasaran = (target, idSasaran) => {
  if (idSasaran === undefined || idSasaran === null) return true;
  const idAktif = ambilIdSasaran(target);
  return idAktif !== null && idAktif === idSasaran;
};

const ambilNamaSasaran = (namaAksi, target) => {
  const mentah = typeof namaAksi === 'string' ? namaAksi : (typeof target?.nama === 'string' ? target.nama : '');
  const bersih = mentah.trim();
  return bersih !== '' ? bersih : null;
};

/**
 * Reducer murni untuk `useDialogHapus`:
 * - Peringatan pasca-hapus dikumpulkan sebagai daftar (`daftarPeringatan`) berikut nama sasaran
 *   dan tidak pernah dihapus oleh penghapusan sukses berikutnya; hanya `BERSIHKAN_PERINGATAN` yang menghapus.
 * - `GALAT` mengabaikan `idSasaran` yang tidak cocok dengan sasaran aktif.
 * - `BERHASIL` dengan `idSasaran` yang tidak cocok tidak menutup dialog dan tidak menghapus galat
 *   sasaran aktif, tetapi tetap mencatat `peringatan` (memakai `action.nama` saja, tidak pernah nama sasaran aktif).
 *   Keduanya tetap bekerja normal bila `idSasaran` tidak diberikan.
 */
export function reducerDialogHapus(state, action) {
  switch (action?.type) {
    case 'BUKA':
      return { ...state, target: action.target ?? null, galat: null };
    case 'TUTUP':
      return { ...state, target: null, galat: null };
    case 'PERBARUI_SASARAN': {
      if (!state.target || !action.target) return state;
      if (!cocokIdSasaran(state.target, ambilIdSasaran(action.target))) return state;
      if (
        state.target.nama === action.target.nama
        && (state.target.petunjuk ?? null) === (action.target.petunjuk ?? null)
        && state.target.type === action.target.type
      ) {
        return state;
      }
      return { ...state, target: action.target };
    }
    case 'GALAT':
      if (!cocokIdSasaran(state.target, action.idSasaran)) return state;
      return { ...state, galat: bacaPenolakanHapus(action.galat, action.opsi) };
    case 'BERSIHKAN_GALAT':
      return { ...state, galat: null };
    case 'BERHASIL': {
      const cocok = cocokIdSasaran(state.target, action.idSasaran);
      const hasil = bacaHasilHapus(action.respons, action.opsi);

      if (!cocok) {
        if (!hasil.peringatan) return state;
        const idBaru = (state.urutanPeringatan || 0) + 1;
        const entriBaru = {
          id: idBaru,
          nama: ambilNamaSasaran(action.nama, null),
          teks: hasil.peringatan,
        };
        return {
          ...state,
          daftarPeringatan: [...(state.daftarPeringatan || []), entriBaru],
          urutanPeringatan: idBaru,
        };
      }

      if (hasil.peringatan) {
        const idBaru = (state.urutanPeringatan || 0) + 1;
        const entriBaru = {
          id: idBaru,
          nama: ambilNamaSasaran(action.nama, state.target),
          teks: hasil.peringatan,
        };
        return {
          ...state,
          target: null,
          galat: null,
          daftarPeringatan: [...(state.daftarPeringatan || []), entriBaru],
          urutanPeringatan: idBaru,
        };
      }
      return {
        ...state,
        target: null,
        galat: null,
      };
    }
    case 'BERSIHKAN_PERINGATAN': {
      if (action.id !== undefined && action.id !== null) {
        return {
          ...state,
          daftarPeringatan: (state.daftarPeringatan || []).filter((item) => item.id !== action.id),
        };
      }
      return { ...state, daftarPeringatan: [] };
    }
    default:
      return state;
  }
}

/**
 * Mencocokkan sasaran dialog yang sedang terbuka terhadap daftar baris terbaru sesudah muat ulang.
 * Mengembalikan sasaran baru HANYA bila baris ditemukan dan nama/petunjuk/type berubah; selain itu null.
 */
export function sinkronkanSasaranDialog(targetAktif, daftarBaris, ekstrakSasaran) {
  if (!targetAktif || !Array.isArray(daftarBaris) || typeof ekstrakSasaran !== 'function') return null;
  const idAktif = ambilIdSasaran(targetAktif);
  if (idAktif === null) return null;

  for (const baris of daftarBaris) {
    const kandidat = ekstrakSasaran(baris);
    if (!kandidat || ambilIdSasaran(kandidat) !== idAktif) continue;
    const berubah = (
      kandidat.nama !== targetAktif.nama
      || (kandidat.petunjuk ?? null) !== (targetAktif.petunjuk ?? null)
      || kandidat.type !== targetAktif.type
    );
    return berubah ? kandidat : null;
  }

  return null;
}
