import PropTypes from 'prop-types';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { siapkanTampilanPenolakan } from './keadaanDialogHapus';

/**
 * Panel penolakan penghapusan yang menetap (tidak hilang sendiri).
 * Menerima hasil `bacaPenolakanHapus` atau objek galat mentah; menampilkan pesan server apa adanya,
 * chip kategori riwayat yang dikenali, teks saran tindakan pengganti, dan tombol aksi opsional.
 */
export default function PanelPenolakanHapus({
  penolakan,
  onAksiSaran,
  labelAksiSaran,
  memprosesSaran = false,
  onTutup,
  severity = 'error',
  sx,
}) {
  const tampilan = siapkanTampilanPenolakan(penolakan, { onAksiSaran, labelAksiSaran });
  if (!tampilan) return null;

  return (
    <Alert
      severity={severity}
      onClose={typeof onTutup === 'function' ? onTutup : undefined}
      sx={{ textAlign: 'left', '& .MuiAlert-message': { width: '100%' }, ...sx }}
    >
      <Stack spacing={1.25}>
        <Typography variant="body2" sx={{ fontWeight: 500, wordBreak: 'break-word' }}>
          {tampilan.pesan}
        </Typography>

        {tampilan.kategori.length > 0 && (
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
              Riwayat terkait:
            </Typography>
            <Stack
              direction="row"
              spacing={0.75}
              useFlexGap
              flexWrap="wrap"
              aria-label="Kategori riwayat terkait"
            >
              {tampilan.kategori.map((item) => (
                <Chip
                  key={item.kode}
                  label={item.label}
                  size="small"
                  variant="outlined"
                  color={severity === 'warning' ? 'warning' : 'error'}
                />
              ))}
            </Stack>
          </Box>
        )}

        {tampilan.teksSaran && (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            justifyContent="space-between"
          >
            <Typography variant="body2" color="text.secondary">
              {tampilan.teksSaran}
            </Typography>
            {tampilan.tampilkanTombolSaran && (
              <Button
                type="button"
                size="small"
                variant="outlined"
                color={severity === 'warning' ? 'warning' : 'error'}
                disabled={memprosesSaran}
                onClick={() => onAksiSaran(tampilan.kodeSaran, tampilan.data)}
                sx={{ flexShrink: 0 }}
              >
                {tampilan.labelTombolSaran}
              </Button>
            )}
          </Stack>
        )}
      </Stack>
    </Alert>
  );
}

PanelPenolakanHapus.propTypes = {
  penolakan: PropTypes.oneOfType([PropTypes.object, PropTypes.string]),
  onAksiSaran: PropTypes.func,
  labelAksiSaran: PropTypes.string,
  memprosesSaran: PropTypes.bool,
  onTutup: PropTypes.func,
  severity: PropTypes.oneOf(['error', 'warning', 'info']),
  sx: PropTypes.object,
};
