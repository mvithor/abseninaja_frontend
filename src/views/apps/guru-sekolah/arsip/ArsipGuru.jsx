import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import RekapArsip from 'src/apps/guru-sekolah/arsip/RekapArsip';

// Satu bagian per jenis arsip. Jenis berikutnya cukup ditambahkan di bawah "Rekap".
const ArsipGuru = () => (
  <PageContainer title="Arsip" description="Arsip rekap mengajar guru">
    <ParentCard title="Arsip">
      <RekapArsip />
    </ParentCard>
  </PageContainer>
);

export default ArsipGuru;
