import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import RekapArsip from 'src/apps/guru-sekolah/arsip/RekapArsip';
import { SUMBER_EKSKUL_ADMIN } from 'src/apps/guru-sekolah/arsip/arsipEkskul';

// Bagian arsip yang sama dengan Arsip guru, dengan alamat admin sekolah (semua ekskul milik sekolah).
const RekapEkskul = () => (
  <PageContainer title="Rekap Ekskul" description="Unduhan rekap jurnal dan absensi ekskul">
    <ParentCard title="Rekap Ekskul">
      <RekapArsip sumber={SUMBER_EKSKUL_ADMIN} />
    </ParentCard>
  </PageContainer>
);

export default RekapEkskul;
