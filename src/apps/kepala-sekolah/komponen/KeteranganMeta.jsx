import PropTypes from 'prop-types';
import { Box, Typography } from '@mui/material';
import { teksDiperbarui } from '../aturanKepalaSekolah';
import InfoCaraHitung from './InfoCaraHitung';

/** Sumber, waktu pembaruan, dan ikon cara hitung untuk satu bagian (di luar kartu), mis. riwayat di dialog. */
const KeteranganMeta = ({ judul, meta }) => {
  const diperbarui = teksDiperbarui(meta);
  const sumber = typeof meta?.sumber === 'string' && meta.sumber.trim() ? `Sumber: ${meta.sumber.trim()}` : null;
  const keterangan = [sumber, diperbarui].filter(Boolean).join(' · ');
  if (!keterangan && !meta?.cara_hitung) return null;
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
      {keterangan && <Typography variant="caption" color="text.secondary">{keterangan}</Typography>}
      <InfoCaraHitung judul={judul} teks={meta?.cara_hitung} />
    </Box>
  );
};

KeteranganMeta.propTypes = { judul: PropTypes.string.isRequired, meta: PropTypes.object };

export default KeteranganMeta;
