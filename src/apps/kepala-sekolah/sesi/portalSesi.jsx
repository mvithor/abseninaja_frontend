// Pengaturan komponen Sesi Mengajar (konteksPortal.js) untuk kepala sekolah: hanya melihat, data dari rutenya sendiri.
import CatatanPantau from './CatatanPantau.jsx';
import { useBuangRincianKepsek, useDaftarSesiKepsek, useRincianSesiKepsek, useTanpaPenandaLibur } from './kueriSesiKepsek.js';

export const PORTAL_SESI_KEPSEK = Object.freeze({
  hanyaBaca: true,
  useDaftar: useDaftarSesiKepsek,
  useBuang: useBuangRincianKepsek,
  useRincian: useRincianSesiKepsek,
  useLibur: useTanpaPenandaLibur,
  catatanKaki: <CatatanPantau />,
});
