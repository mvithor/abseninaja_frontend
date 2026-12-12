import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { IconShieldLock, IconSoccerField } from '@tabler/icons-react';
import { permukaanDasborRingan, ubinIkon } from 'src/components/glass/gayaDasbor';

const Kotak = ({ ikon, warna, judul, children }) => {
  const Ikon = ikon;
  return (
  <Box sx={(theme) => ({ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 2, ...permukaanDasborRingan(theme), borderRadius: '24px' })}>
    <Box aria-hidden sx={(theme) => ubinIkon(theme, warna, 40)}>
      <Ikon size={22} stroke={1.6} />
    </Box>
    <Box>
      <Typography sx={{ fontWeight: 600, fontSize: 15 }}>{judul}</Typography>
      <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.25, lineHeight: 1.5 }}>{children}</Typography>
    </Box>
  </Box>
  );
};
Kotak.propTypes = { ikon: PropTypes.elementType.isRequired, warna: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, children: PropTypes.node };

/** Ekskul tidak diisi wali: diambil dari data sekolah, ditampilkan sebagai informasi. */
export const InfoEkskul = ({ daftar }) => (
  <Kotak ikon={IconSoccerField} warna="#1098AD" judul="Ekstrakurikuler (dari sekolah)">
    {daftar?.length ? `Terdaftar di: ${daftar.join(', ')}. Data ini diisi oleh sekolah.` : 'Belum terdaftar di ekstrakurikuler mana pun. Data ini diisi oleh sekolah.'}
  </Kotak>
);
InfoEkskul.propTypes = { daftar: PropTypes.array };

export const CatatanPrivasi = () => (
  <Kotak ikon={IconShieldLock} warna="#5E5CE6" judul="Data Anda aman">
    Isian hanya dilihat Guru BK untuk membantu pendampingan anak. Tidak dibagikan ke pihak lain.
  </Kotak>
);
