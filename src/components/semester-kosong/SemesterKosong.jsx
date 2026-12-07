import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Link, Typography } from '@mui/material';
import { IconCalendarOff } from '@tabler/icons-react';
import {
  PESAN_SEMESTER_KOSONG,
  RUTE_SEMESTER_AJARAN,
  keteranganSemesterKosong,
} from 'src/utils/semesterKosong';

/**
 * Keadaan kosong saat sekolah belum punya semester aktif (`adalahTanpaSemesterAktif`). Bukan galat:
 * tampil netral, bukan Alert merah. `ringkas` untuk widget dasbor: hanya judul, karena keterangan dan tautan
 * sudah tampil sekali di kartu halaman.
 */
export default function SemesterKosong({ peran, ringkas = false, sx }) {
  const keterangan = keteranganSemesterKosong(peran);
  return (
    <Box
      role="status"
      sx={{
        py: ringkas ? 2 : 5,
        px: 2,
        textAlign: 'center',
        border: '1px dashed',
        borderColor: 'divider',
        borderRadius: '8px',
        color: 'text.secondary',
        ...sx,
      }}
    >
      {!ringkas && <IconCalendarOff size={32} stroke={1.5} aria-hidden />}
      <Typography variant={ringkas ? 'body2' : 'subtitle1'} fontWeight={600} sx={{ color: 'text.primary', mt: ringkas ? 0 : 1 }}>
        {PESAN_SEMESTER_KOSONG}
      </Typography>
      {!ringkas && (
        <Typography variant="body2" component="p" sx={{ mt: 0.5 }}>
          {peran === 'admin' ? (
            <Link component={RouterLink} to={RUTE_SEMESTER_AJARAN} underline="hover">
              {keterangan}
            </Link>
          ) : keterangan}
        </Typography>
      )}
    </Box>
  );
}

SemesterKosong.propTypes = {
  peran: PropTypes.oneOf(['admin', 'guru', 'kepala-jurusan']).isRequired,
  ringkas: PropTypes.bool,
  sx: PropTypes.object,
};
