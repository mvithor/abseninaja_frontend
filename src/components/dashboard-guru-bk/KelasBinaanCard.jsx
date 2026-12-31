import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton, Typography } from '@mui/material';
import { IconAlertTriangle, IconSchool } from '@tabler/icons-react';
import KartuBk from './KartuBk';
import KeadaanKosong from './KeadaanKosong';
import MeterBk from './MeterBk';
import { sorotKaca } from 'src/components/glass/glassGaya';
import { useGlass } from 'src/components/glass/glassContext';
import { persen } from './bkUi';

// Di atas ambang ini meter kelas memakai warna warning sebagai penanda tambahan (angka tetap tertulis).
const AMBANG_PERHATIAN_KELAS = 60;

// Kolom: kelas · siswa (rata kanan) · meter perlu perhatian + "n (x%)" · Guru BK (hanya Semua Kelas).
const kolom = (tampilkanBk) =>
  `minmax(84px, 1.1fr) 56px minmax(140px, 2fr)${tampilkanBk ? ' minmax(150px, 1.4fr)' : ''}`;

// Perbandingan antarkelas: kelas mana yang paling banyak siswa perlu perhatian. Setiap baris membuka
// Pemetaan Siswa terfilter ke kelas itu. Di ponsel setiap kelas menjadi blok dua baris.
const KelasBinaanCard = ({ perKelas, isLoading, tampilkanBk, onPilihKelas }) => {
  const glass = useGlass();
  return (
  <KartuBk title="Kelas Binaan" subtitle="Siswa yang perlu perhatian di tiap kelas">
    {isLoading ? (
      <Skeleton variant="rounded" height={200} />
    ) : perKelas.length === 0 ? (
      <KeadaanKosong icon={IconSchool} title="Belum ada kelas tanggung jawab">
        Koordinator BK dapat menugaskan kelas kepada Anda di menu Tim BK.
      </KeadaanKosong>
    ) : (
      <Box>
        <Box
          aria-hidden
          sx={{
            display: { xs: 'none', sm: 'grid' },
            gridTemplateColumns: kolom(tampilkanBk),
            columnGap: 2,
            px: 1,
            pb: 1,
            borderBottom: 1,
            borderColor: 'divider',
            fontSize: '0.8125rem',
            fontWeight: 500,
            color: 'text.secondary',
          }}
        >
          <span>Kelas</span>
          <Box component="span" sx={{ textAlign: 'right' }}>Siswa</Box>
          <span>Perlu perhatian</span>
          {tampilkanBk && <span>Guru BK</span>}
        </Box>
        {perKelas.map((p) => {
          const pct = persen(p.perlu_perhatian, p.jumlah_siswa);
          return (
            <ButtonBase
              key={p.kelas.id}
              onClick={() => onPilihKelas(p.kelas.id)}
              aria-label={`${p.kelas.nama}: ${p.perlu_perhatian} dari ${p.jumlah_siswa} siswa perlu perhatian. Buka pemetaan kelas ini`}
              sx={(theme) => ({
                display: 'grid',
                gridTemplateColumns: { xs: '1fr auto', sm: kolom(tampilkanBk) },
                alignItems: 'center',
                columnGap: 2,
                rowGap: 0.75,
                width: '100%',
                minHeight: 52,
                py: 1.5,
                px: 1,
                textAlign: 'left',
                borderBottom: `1px solid ${theme.palette.divider}`,
                '&:hover, &.Mui-focusVisible': { bgcolor: glass ? sorotKaca(theme) : 'action.hover' },
                '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
              })}
            >
              <Typography variant="body1" sx={{ fontWeight: 600 }}>{p.kelas.nama}</Typography>
              <Typography
                variant="body1"
                sx={{ textAlign: 'right', fontSize: { xs: '0.8125rem', sm: '0.875rem' }, color: { xs: 'text.secondary', sm: 'text.primary' } }}
              >
                <Box component="span" sx={{ display: { sm: 'none' } }}>{p.jumlah_siswa} siswa</Box>
                <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>{p.jumlah_siswa}</Box>
              </Typography>
              <Box
                sx={{
                  gridColumn: { xs: '1 / -1', sm: 'auto' },
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) 78px',
                  alignItems: 'center',
                  gap: 1.25,
                }}
              >
                <MeterBk value={pct} nada={pct > AMBANG_PERHATIAN_KELAS ? 'perhatian' : 'primer'} label={`${p.kelas.nama} ${pct}%`} />
                <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <Box component="b" sx={{ color: 'text.primary', fontWeight: 600, fontSize: '0.875rem' }}>{p.perlu_perhatian}</Box> ({pct}%)
                </Typography>
              </Box>
              {tampilkanBk && (
                <Box sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' }, minWidth: 0 }}>
                  {p.bk ? (
                    <Typography variant="body2" noWrap>{p.bk.nama}</Typography>
                  ) : (
                    <Typography
                      variant="body2"
                      sx={{ color: 'text.primary', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
                    >
                      <Box component="span" sx={{ display: 'flex', color: 'warning.main' }}><IconAlertTriangle size={16} /></Box> Belum ada BK
                    </Typography>
                  )}
                </Box>
              )}
            </ButtonBase>
          );
        })}
      </Box>
    )}
  </KartuBk>
  );
};

KelasBinaanCard.propTypes = {
  perKelas: PropTypes.array.isRequired,
  isLoading: PropTypes.bool,
  tampilkanBk: PropTypes.bool,
  onPilihKelas: PropTypes.func.isRequired,
};

export default KelasBinaanCard;
