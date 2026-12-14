// Sesi Mengajar kepala sekolah: halaman yang sama dengan admin sekolah (apps/admin-sekolah/sesi), hanya melihat, dengan
// data dari rute kepala sekolah. Nama murid dan isi jurnal hidup selama halaman terbuka saja.
import PageContainer from 'src/components/container/PageContainer';
import HalamanSesi from 'src/apps/admin-sekolah/sesi/HalamanSesi';
import { KonteksPortalSesi } from 'src/apps/admin-sekolah/sesi/konteksPortal';
import BingkaiDesainSesi from 'src/apps/kepala-sekolah/sesi/BingkaiDesainSesi';
import CatatanPantau from 'src/apps/kepala-sekolah/sesi/CatatanPantau';
import {
  useBuangRincianKepsek, useDaftarSesiKepsek, useRincianSesiKepsek, useTanpaPenandaLibur,
} from 'src/apps/kepala-sekolah/sesi/kueriSesiKepsek';
import useBuangDaftarBernamaSaatLepas from 'src/apps/kepala-sekolah/useBuangDaftarBernamaSaatLepas';
import { usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';

const PORTAL = Object.freeze({
  hanyaBaca: true,
  useDaftar: useDaftarSesiKepsek,
  useBuang: useBuangRincianKepsek,
  useRincian: useRincianSesiKepsek,
  useLibur: useTanpaPenandaLibur,
  catatanKaki: <CatatanPantau />,
});

export const SesiMengajarPage = () => {
  const { userId, jabatanKecil } = usePenggunaKepsek();
  useBuangDaftarBernamaSaatLepas(userId);

  return (
    <PageContainer title="Sesi Mengajar" description={`Sesi mengajar harian untuk ${jabatanKecil}`}>
      <KonteksPortalSesi.Provider value={PORTAL}>
        <BingkaiDesainSesi>
          <HalamanSesi />
        </BingkaiDesainSesi>
      </KonteksPortalSesi.Provider>
    </PageContainer>
  );
};

export default SesiMengajarPage;
