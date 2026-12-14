// Sesi Mengajar kepala sekolah: halaman yang sama dengan admin sekolah (apps/admin-sekolah/sesi), hanya melihat, dengan
// data dari rute kepala sekolah. Nama murid dan isi jurnal hidup selama halaman terbuka saja.
import PageContainer from 'src/components/container/PageContainer';
import HalamanSesi from 'src/apps/admin-sekolah/sesi/HalamanSesi';
import { KonteksPortalSesi } from 'src/apps/admin-sekolah/sesi/konteksPortal';
import { PORTAL_SESI_KEPSEK } from 'src/apps/kepala-sekolah/sesi/portalSesi';
import useBuangRincianSesiSaatLepas from 'src/apps/kepala-sekolah/sesi/useBuangRincianSesiSaatLepas';
import { usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';

export const SesiMengajarPage = () => {
  const { userId, jabatanKecil } = usePenggunaKepsek();
  useBuangRincianSesiSaatLepas(userId);

  return (
    <PageContainer title="Sesi Mengajar" description={`Sesi mengajar harian untuk ${jabatanKecil}`}>
      <KonteksPortalSesi.Provider value={PORTAL_SESI_KEPSEK}>
        <HalamanSesi />
      </KonteksPortalSesi.Provider>
    </PageContainer>
  );
};

export default SesiMengajarPage;
