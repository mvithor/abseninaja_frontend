import PropTypes from 'prop-types';
import { Box, Skeleton } from '@mui/material';
import { IconMoodSmile } from '@tabler/icons-react';
import PerhatianChips from 'src/components/pemetaan-siswa/PerhatianChips';
import KartuBk from './KartuBk';
import BarisDaftar from './BarisDaftar';
import AvatarInisial from './AvatarInisial';
import KeadaanKosong from './KeadaanKosong';

// Siswa dengan faktor perhatian terbanyak (>= 2), untuk didahulukan pendampingannya. Maks. 6 baris.
const SiswaPrioritasCard = ({ siswaList, isLoading, onDetail, onLihatSemua, dimensiSorot = '' }) => (
  <KartuBk
    title="Siswa Prioritas Pendampingan"
    subtitle="Memiliki 2 faktor perhatian atau lebih"
    actionLabel="Lihat semua"
    onAction={onLihatSemua}
  >
    {isLoading ? (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} variant="rounded" height={64} />
        ))}
      </Box>
    ) : siswaList.length === 0 ? (
      <KeadaanKosong positif icon={IconMoodSmile} title="Tidak ada siswa prioritas">
        Belum ada siswa dengan 2 faktor perhatian atau lebih di lingkup ini.
      </KeadaanKosong>
    ) : (
      siswaList.map((s) => (
        <BarisDaftar
          key={s.id}
          onClick={() => onDetail(s)}
          // Dimensi disorot di kartu "Pemetaan per Dimensi": siswa tanpa faktor itu diredupkan.
          dimmed={Boolean(dimensiSorot) && !s.perhatian.some((p) => p.dimensi === dimensiSorot)}
          ariaLabel={`${s.nama}, ${s.kelas?.nama || ''}, ${s.perhatian.length} faktor. Buka profil`}
          leading={<AvatarInisial nama={s.nama} />}
          primary={s.nama}
          secondary={`${s.kelas?.nama || '-'} · ${s.perhatian.length} faktor`}
          extra={<PerhatianChips perhatian={s.perhatian} sorot={dimensiSorot} />}
        />
      ))
    )}
  </KartuBk>
);

SiswaPrioritasCard.propTypes = {
  siswaList: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  onDetail: PropTypes.func.isRequired,
  onLihatSemua: PropTypes.func.isRequired,
  dimensiSorot: PropTypes.string,
};

export default SiswaPrioritasCard;
