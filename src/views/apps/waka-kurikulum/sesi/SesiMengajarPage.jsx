// Sesi Mengajar di portal Waka: halaman yang sama dengan admin sekolah, dengan pengaturan portal Waka.
import AdminSesiMengajarPage from 'src/views/apps/admin-sekolah/sesi/SesiMengajarPage';
import { KonteksPortalSesi } from 'src/apps/admin-sekolah/sesi/konteksPortal';
import { PORTAL_SESI_WAKA } from 'src/apps/waka-kurikulum/sesi/portalSesiWaka';

const SesiMengajarPage = () => (
  <KonteksPortalSesi.Provider value={PORTAL_SESI_WAKA}>
    <AdminSesiMengajarPage />
  </KonteksPortalSesi.Provider>
);

export default SesiMengajarPage;
