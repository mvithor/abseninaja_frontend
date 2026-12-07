// Satu offering dengan tiga unduhan. Tanpa hook: seluruh keadaan dipegang RekapArsip.
import PropTypes from 'prop-types';
import { Box, Button, Card, CardContent, Typography } from '@mui/material';
import { IconDownload } from '@tabler/icons-react';
import { JENIS_REKAP, labelSemesterRekap } from './arsipRekap';

const KartuOffering = ({ offering, onUnduh }) => {
  const idKeterangan = `arsip-kosong-${offering.offering_id}`;
  const kosong = JENIS_REKAP.filter((jenis) => !offering.tersedia?.[jenis.kunci]);
  const sasaran = `${offering.nama_mapel} kelas ${offering.nama_kelas} semester ${labelSemesterRekap(offering.semester)}`;

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="subtitle1" component="h4" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
          {offering.nama_mapel}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, overflowWrap: 'anywhere' }}>
          {[`Kelas ${offering.nama_kelas}`, offering.kode_offering].filter(Boolean).join(' · ')}
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {JENIS_REKAP.map((jenis) => {
            const tersedia = Boolean(offering.tersedia?.[jenis.kunci]);
            return (
              <Button
                key={jenis.kunci}
                data-unduh={jenis.kunci}
                size="small"
                variant="outlined"
                startIcon={<IconDownload size={16} />}
                disabled={!tersedia}
                onClick={() => onUnduh(offering, jenis.kunci)}
                aria-label={`Unduh ${jenis.label} ${sasaran}${tersedia ? '' : ', belum ada data'}`}
                aria-describedby={tersedia ? undefined : idKeterangan}
              >
                {jenis.label}
              </Button>
            );
          })}
        </Box>
        {kosong.length > 0 && (
          <Typography id={idKeterangan} variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            {`Belum ada data: ${kosong.map((jenis) => jenis.label).join(', ')}.`}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
};

KartuOffering.propTypes = {
  offering: PropTypes.shape({
    offering_id: PropTypes.string.isRequired,
    semester: PropTypes.string,
    nama_mapel: PropTypes.string,
    nama_kelas: PropTypes.string,
    kode_offering: PropTypes.string,
    tersedia: PropTypes.object,
  }).isRequired,
  onUnduh: PropTypes.func.isRequired,
};

export default KartuOffering;
