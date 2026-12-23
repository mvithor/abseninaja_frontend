// Portal tempat sebuah layar Admin Sekolah sedang dipasang. Bawaan = Admin Sekolah, jadi layar admin tidak perlu apa-apa;
// hanya pembungkus rute Waka (apps/waka-kurikulum/akses/PortalWaka.jsx) yang memberi nilai lain.
import { createContext, useContext } from 'react';
import { PORTAL_ADMIN, aksesLayar } from './aksesLayar.js';

export const KonteksPortalLayar = createContext(PORTAL_ADMIN);

/** `const layar = useLayar('waktu'); layar.boleh('hapus'); navigate(layar.alamat('waktu'))`. Lihat aksesLayar.js. */
export const useLayar = (layar) => aksesLayar(useContext(KonteksPortalLayar), layar);

/** `true` hanya saat layar di portal Waka sedang menyusun semester yang belum aktif (teks "semester aktif" menyesuaikan). */
export const KonteksSemesterSusun = createContext(false);
export const useSemesterBerikutnya = () => useContext(KonteksSemesterSusun) === true;
