// Pengaturan komponen Sesi Mengajar (admin-sekolah/sesi/konteksPortal.js) untuk Waka: hanya melihat, tetapi boleh
// mengingatkan. Apa yang boleh dan yang disembunyikan dibaca dari portals/aksesLayar.js.
import { PORTAL_WAKA, aksesLayar } from '../../../portals/aksesLayar.js';
import { useBuangRincian } from '../../admin-sekolah/sesi/kueri.js';
import { useDaftarSesiWaka, useLiburBulanWaka, useRincianSesiWaka } from './kueriSesiWaka.js';
import PanduanJadwalWaka from './PanduanJadwalWaka.jsx';

const layar = aksesLayar(PORTAL_WAKA, 'sesi');

export const PORTAL_SESI_WAKA = Object.freeze({
  hanyaBaca: true,
  statusTanpaIkon: true,
  bolehIngatkan: layar.boleh('ingatkan'),
  sembunyikan: Object.freeze({
    tidakHadir: layar.disembunyikan('tidak-hadir'),
    catatanJurnal: layar.disembunyikan('catatan-jurnal'),
  }),
  tautanJadwal: layar.ada('jadwal-mapel') ? layar.alamat('jadwal-mapel') : null,
  Panduan: PanduanJadwalWaka,
  useDaftar: useDaftarSesiWaka,
  useBuang: useBuangRincian,
  useRincian: useRincianSesiWaka,
  useLibur: useLiburBulanWaka,
});
