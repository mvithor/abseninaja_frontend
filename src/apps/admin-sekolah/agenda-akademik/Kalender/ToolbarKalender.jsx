// Baris kedua halaman: navigasi bulan di kiri, satu kontrol segmen Bulan | Tahun | Tabel di kanan.
// Dipakai tampilan Bulan dan Tabel; react-big-calendar sendiri dijalankan tanpa toolbar bawaan.
import PropTypes from 'prop-types';
import { Box, Button, IconButton, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { PILIHAN_TAMPILAN, terimaTampilan } from './tampilan';

const ToolbarKalender = ({
  label, tampilan, onTampilan, onSebelumnya, onBerikutnya, onHariIni, namaRentang = 'Bulan',
  sebelumnyaNonaktif = false, berikutnyaNonaktif = false,
}) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      {/* Pembungkus span: tooltip tetap bekerja pada tombol yang nonaktif (di batas rentang yang diterima server). */}
      <Tooltip title={`${namaRentang} sebelumnya`}>
        <span>
          <IconButton aria-label={`${namaRentang} sebelumnya`} onClick={onSebelumnya} disabled={sebelumnyaNonaktif}>
            <IconChevronLeft size={18} aria-hidden="true" />
          </IconButton>
        </span>
      </Tooltip>
      <Typography variant="h6" component="h2" aria-live="polite" sx={{ minWidth: 160, textAlign: 'center' }}>
        {label}
      </Typography>
      <Tooltip title={`${namaRentang} berikutnya`}>
        <span>
          <IconButton aria-label={`${namaRentang} berikutnya`} onClick={onBerikutnya} disabled={berikutnyaNonaktif}>
            <IconChevronRight size={18} aria-hidden="true" />
          </IconButton>
        </span>
      </Tooltip>
      <Button variant="outlined" size="small" onClick={onHariIni}>Hari ini</Button>
    </Box>
    <ToggleButtonGroup
      exclusive
      size="small"
      color="primary"
      value={tampilan}
      aria-label="Pilihan tampilan"
      onChange={(_e, nilai) => {
        const sah = terimaTampilan(nilai);
        if (sah) onTampilan(sah);
      }}
    >
      {PILIHAN_TAMPILAN.map((p) => {
        // Yang belum tersedia memakai aria-disabled, bukan disabled: tetap dapat difokus dan disorot kursor,
        // sehingga alasannya terbaca lewat tooltip dan pembaca layar. Perubahan nilainya ditolak onChange.
        const tombol = (
          <ToggleButton
            key={p.nilai}
            value={p.nilai}
            aria-disabled={p.tersedia ? undefined : 'true'}
            aria-label={p.tersedia ? undefined : `${p.label}, belum tersedia`}
            sx={{
              textTransform: 'none',
              px: 2,
              '&[aria-disabled="true"]': { color: 'text.disabled', cursor: 'not-allowed', '&:hover': { backgroundColor: 'transparent' } },
            }}
          >
            {p.label}
          </ToggleButton>
        );
        return p.tersedia ? tombol : (
          <Tooltip key={p.nilai} title="Tampilan Tahun belum tersedia">{tombol}</Tooltip>
        );
      })}
    </ToggleButtonGroup>
  </Box>
);

ToolbarKalender.propTypes = {
  label: PropTypes.string.isRequired,
  tampilan: PropTypes.oneOf(PILIHAN_TAMPILAN.map((p) => p.nilai)).isRequired,
  onTampilan: PropTypes.func.isRequired,
  onSebelumnya: PropTypes.func.isRequired,
  onBerikutnya: PropTypes.func.isRequired,
  onHariIni: PropTypes.func.isRequired,
  namaRentang: PropTypes.string,
  sebelumnyaNonaktif: PropTypes.bool,
  berikutnyaNonaktif: PropTypes.bool,
};

export default ToolbarKalender;
