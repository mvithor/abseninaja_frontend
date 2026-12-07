// Satu butir arsip (offering mapel atau ekskul per semester) dengan tombol unduhnya. Tanpa hook: seluruh keadaan
// dipegang RekapArsip.
import PropTypes from 'prop-types';
import { Box, Button, Card, CardContent, CircularProgress, Typography } from '@mui/material';
import { IconDownload } from '@tabler/icons-react';

const KartuRekap = ({ butir, sumber, berjalan, dikunci, onUnduh, pemberitahuan }) => {
  const idKeterangan = `arsip-kosong-${sumber.idButir(butir)}`;
  const kosong = sumber.jenis.filter((jenis) => !butir.tersedia?.[jenis.kunci]);
  const sasaran = sumber.sasaran(butir);
  const rincian = sumber.rincianKartu?.(butir);

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="subtitle1" component="h4" sx={{ fontWeight: 600, overflowWrap: 'anywhere', mb: rincian ? 0 : 1.5 }}>
          {sumber.judulKartu(butir)}
        </Typography>
        {rincian && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5, overflowWrap: 'anywhere' }}>
            {rincian}
          </Typography>
        )}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {sumber.jenis.map((jenis) => {
            const tersedia = Boolean(butir.tersedia?.[jenis.kunci]);
            // Tombol yang berjalan tidak di-`disabled` supaya fokus papan ketik tetap; klik ulang ditolak pembatas.
            const sedang = berjalan === sumber.kunciUnduh(butir, jenis.kunci);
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
                onClick={() => onUnduh(butir, jenis.kunci)}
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

KartuRekap.propTypes = {
  butir: PropTypes.shape({ tersedia: PropTypes.object }).isRequired,
  sumber: PropTypes.shape({
    jenis: PropTypes.array.isRequired,
    idButir: PropTypes.func.isRequired,
    judulKartu: PropTypes.func.isRequired,
    rincianKartu: PropTypes.func,
    sasaran: PropTypes.func.isRequired,
    kunciUnduh: PropTypes.func.isRequired,
  }).isRequired,
  berjalan: PropTypes.string,
  dikunci: PropTypes.bool.isRequired,
  onUnduh: PropTypes.func.isRequired,
  pemberitahuan: PropTypes.node,
};

export default KartuRekap;
