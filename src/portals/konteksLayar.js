// Portal tempat sebuah layar Admin Sekolah sedang dipasang. Bawaan = Admin Sekolah, jadi layar admin tidak perlu apa-apa;
// hanya pembungkus rute Waka (apps/waka-kurikulum/akses/PortalWaka.jsx) yang memberi nilai lain.
import { createContext, useContext } from 'react';
import { PORTAL_ADMIN, aksesLayar } from './aksesLayar.js';

export const KonteksPortalLayar = createContext(PORTAL_ADMIN);

/** `const layar = useLayar('waktu'); layar.boleh('hapus'); navigate(layar.alamat('waktu'))`. Lihat aksesLayar.js. */
export const useLayar = (layar) => aksesLayar(useContext(KonteksPortalLayar), layar);

/** Diisi ruang semester Waka dengan `konfigTulis` semester layar di bawahnya; di luar itu null. */
export const KonteksSemesterSusun = createContext(null);

/**
 * Pemilih semester dan spanduknya, disediakan ruang semester Waka untuk kepala halaman layar bersemester:
 * `[pemilih, spanduk]`. Di luar ruang itu null.
 */
export const KonteksPilihSemester = createContext(null);

/**
 * Argumen konfigurasi axios untuk tulisan layar bersemester. Nilainya melekat pada layar yang memulai tindakan.
 * `undefined` di luar ruang semester Waka, sehingga permintaan admin tidak berubah.
 */
export const useKonfigSemester = () => {
  const konfig = useContext(KonteksSemesterSusun);
  return typeof konfig?.semesterSusun === 'string' ? konfig : undefined;
};

/** `true` hanya saat layar di portal Waka sedang menyusun semester yang belum aktif (teks "semester aktif" menyesuaikan). */
export const useSemesterBerikutnya = () => Boolean(useKonfigSemester()?.semesterSusun);
