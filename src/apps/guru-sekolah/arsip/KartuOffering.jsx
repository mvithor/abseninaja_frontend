// Satu offering dengan tiga unduhan. Tanpa hook: seluruh keadaan dipegang RekapArsip.
import PropTypes from 'prop-types';
import { Box, Button, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import { IconDownload } from '@tabler/icons-react';
import { JENIS_REKAP, kunciUnduhRekap, labelSemesterRekap } from './arsipRekap';

const KartuOffering = ({ offering, berjalan, dikunci, onUnduh, pemberitahuan }) => {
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
            // Tombol yang berjalan tidak di-`disabled` supaya fokus papan ketik tetap; klik ulang ditolak pembatas.
            const sedang = berjalan === kunciUnduhRekap(offering.offering_id, jenis.kunci);
            const teks = sedang ? `Mengunduh ${jenis.label}` : jenis.label;
            return (
              <Button
                key={jenis.kunci}
                data-unduh={jenis.kunci}
                size="small"
                variant="outlined"
                startIcon={sedang ? <CircularProgress size={16} /> : <IconDownload size={16} />}
                disabled={!tersedia || (dikunci && !sedang)}
                aria-disabled={sedang || undefined}
                onClick={() => onUnduh(offering, jenis.kunci)}
                aria-label={`${sedang ? 'Mengunduh' : 'Unduh'} ${jenis.label} ${sasaran}${tersedia ? '' : ', belum ada data'}`}
                aria-describedby={tersedia ? undefined : idKeterangan}
              >
                {teks}
              </Button>
            );
          })}
        </Box>
        {kosong.length > 0 && (
          <Typography id={idKeterangan} variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            {`Belum ada data: ${kosong.map((jenis) => jenis.label).join(', ')}.`}
          </Typography>
        )}
        {pemberitahuan}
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
  berjalan: PropTypes.string,
  dikunci: PropTypes.bool.isRequired,
  onUnduh: PropTypes.func.isRequired,
  pemberitahuan: PropTypes.node,
};

export default KartuOffering;
