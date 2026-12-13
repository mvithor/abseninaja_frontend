// Sambungan portal wali ke sesi web, dipasang sekali saat aplikasi dimuat (index.jsx): sesi pemantauan (token mobile) dan
// simpanan di peramban terikat pada akun web tab ini.
import { pasangPemilikSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { kepemilikanSesi, penyimpananSinkron } from 'src/store/sesiBersama';
import { identitasDariIsi } from 'src/utils/kepemilikanSesi';
import { KUNCI_SESI, periksaIsiPenyimpanan } from 'src/utils/penjagaSesi';
import { bersihkanSimpananAkunLain } from './simpananAkun';

export const pasangSesiWali = (store) => pasangPemilikSesiMobile({
  store,
  bolehMenghapus: () => kepemilikanSesi.bolehMenghapus(identitasDariIsi(penyimpananSinkron.getItem(KUNCI_SESI))),
  bacaUserTersimpan: () => periksaIsiPenyimpanan(penyimpananSinkron.getItem(KUNCI_SESI)).userId,
  saatAkunMasuk: bersihkanSimpananAkunLain,
});
