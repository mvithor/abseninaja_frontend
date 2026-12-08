import { Stack } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import RekapArsip from 'src/apps/guru-sekolah/arsip/RekapArsip';
import PerangkatArsip from 'src/apps/guru-sekolah/arsip/PerangkatArsip';
import { SUMBER_EKSKUL_GURU } from 'src/apps/guru-sekolah/arsip/arsipEkskul';

// Dipakai portal Guru dan portal Guru Arsip. Satu bagian per jenis arsip: rekap mapel, rekap ekskul, lalu perangkat
// ajar. Tiap bagian memuat dan menangani galatnya sendiri.
const ArsipGuru = () => (
  <PageContainer title="Arsip" description="Arsip rekap mengajar dan perangkat ajar guru">
    <ParentCard title="Arsip">
      <Stack spacing={5}>
        <RekapArsip />
        <RekapArsip sumber={SUMBER_EKSKUL_GURU} />
        <PerangkatArsip />
      </Stack>
    </ParentCard>
  </PageContainer>
);

export default ArsipGuru;
