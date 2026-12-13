// Sambungan portal wali ke sesi web, dipasang sekali saat aplikasi dimuat (index.jsx): sesi pemantauan (token mobile) dan
// simpanan di peramban terikat pada akun web tab ini.
import { pasangPemilikSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { kepemilikanSesi, penyimpananSinkron } from 'src/store/sesiBersama';
import { identitasDariIsi } from 'src/utils/kepemilikanSesi';
import { KUNCI_SESI, periksaIsiPenyimpanan } from 'src/utils/penjagaSesi';
import { bersihkanSimpananAkunLain, hapusDrafAkun, hapusIzinAkun, hapusSemuaDraf, hapusSemuaIzin } from './simpananAkun';

const sesiTersimpan = () => periksaIsiPenyimpanan(penyimpananSinkron.getItem(KUNCI_SESI));

/** Aplikasi dibuka tanpa sesi (mis. berakhir selagi tab tertutup): tidak ada simpanan wali yang boleh tertinggal. */
const bersihkanBilaTanpaSesi = (store) => {
  let selesai = false;
  let lepas = () => {};
  const periksa = () => {
    if (selesai || !store.getState()._persist?.rehydrated) return;
    selesai = true;
    lepas();
    if (store.getState().user?.accessToken) return;
    hapusSemuaDraf();
    try {
      if (sesiTersimpan().status === 'kosong') hapusSemuaIzin();
    } catch { /* penyimpanan menolak dibaca */ }
  };
  lepas = store.subscribe(periksa);
  periksa();
};

export const pasangSesiWali = (store) => {
  bersihkanBilaTanpaSesi(store);
  return pasangPemilikSesiMobile({
    store,
    bolehMenghapus: () => kepemilikanSesi.bolehMenghapus(identitasDariIsi(penyimpananSinkron.getItem(KUNCI_SESI))),
    bacaUserTersimpan: () => sesiTersimpan().userId,
    // Keluar, keluar paksa, kedaluwarsa, atau ganti akun. Draf akun itu di tab ini selalu dibuang; daftar izin di
    // penyimpanan bersama hanya oleh tab pemilik sesi.
    saatAkunBerakhir: (userId, milikTab) => {
      hapusDrafAkun(userId);
      if (milikTab) hapusIzinAkun(userId);
    },
    saatAkunMasuk: bersihkanSimpananAkunLain,
  });
};
