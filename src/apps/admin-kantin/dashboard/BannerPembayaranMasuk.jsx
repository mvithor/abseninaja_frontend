import PropTypes from 'prop-types';
import { Alert, Box, Button, Chip, IconButton, Stack, Typography } from '@mui/material';
import { IconBellRinging, IconVolume, IconVolumeOff, IconX } from '@tabler/icons-react';
import { formatJamDetik, formatRupiah } from '../kantin';

/**
 * Panel notifikasi real-time pembayaran masuk (scan QR meja kantin / MPM) untuk Admin Kantin.
 * Memudahkan pedagang memverifikasi pembayaran murid langsung dari server tanpa bergantung pada layar HP murid.
 */
const BannerPembayaranMasuk = ({
  terhubung = false,
  suaraAktif = true,
  onToggleSuara,
  daftarMasuk = [],
  onHapusNotif,
  onBersihkanSemua,
  timeZone = 'Asia/Jakarta',
}) => {
  if (daftarMasuk.length === 0 && !terhubung) return null;

  return (
    <Box sx={{ mb: 2 }}>
      <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap sx={{ mb: daftarMasuk.length > 0 ? 1 : 0 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Chip
            size="small"
            icon={<IconBellRinging size={14} />}
            label={terhubung ? 'Notifikasi Pembayaran QR Aktif' : 'Menghubungkan Notifikasi QR...'}
            color={terhubung ? 'success' : 'default'}
            variant="outlined"
          />
          <Button
            size="small"
            color="inherit"
            startIcon={suaraAktif ? <IconVolume size={15} /> : <IconVolumeOff size={15} />}
            onClick={() => onToggleSuara?.(!suaraAktif)}
          >
            {suaraAktif ? 'Suara Aktif' : 'Suara Mati'}
          </Button>
        </Stack>
        {daftarMasuk.length > 1 && (
          <Button size="small" color="inherit" onClick={onBersihkanSemua}>
            Tandai semua dibaca
          </Button>
        )}
      </Stack>

      <Stack spacing={1}>
        {daftarMasuk.map((item) => (
          <Alert
            key={item.transaksi_id}
            severity="success"
            variant="filled"
            action={(
              <IconButton
                size="small"
                color="inherit"
                aria-label="tutup notifikasi pembayaran masuk"
                onClick={() => onHapusNotif?.(item.transaksi_id)}
              >
                <IconX size={16} />
              </IconButton>
            )}
          >
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={{ xs: 0.25, sm: 1.5 }} alignItems={{ sm: 'baseline' }}>
              <Typography variant="subtitle1" fontWeight={700} color="inherit">
                Pembayaran Masuk {formatRupiah(item.nominal)}
              </Typography>
              <Typography variant="body2" color="inherit">
                {item.siswa_nama ? (
                  <>
                    dari <strong>{item.siswa_nama}</strong>
                    {item.siswa_nis ? ` (NISN ${item.siswa_nis})` : ''} ·{' '}
                  </>
                ) : (
                  'Pembayaran QR mandiri · '
                )}
                {item.kode_transaksi} · {formatJamDetik(item.dibuat_pada, timeZone)}
              </Typography>
            </Stack>
            {item.catatan && (
              <Typography variant="caption" color="inherit" display="block" sx={{ mt: 0.25 }}>
                Catatan: {item.catatan}
              </Typography>
            )}
          </Alert>
        ))}
      </Stack>
    </Box>
  );
};

BannerPembayaranMasuk.propTypes = {
  terhubung: PropTypes.bool,
  suaraAktif: PropTypes.bool,
  onToggleSuara: PropTypes.func,
  daftarMasuk: PropTypes.arrayOf(
    PropTypes.shape({
      transaksi_id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
      kode_transaksi: PropTypes.string,
      nominal: PropTypes.number,
      siswa_nama: PropTypes.string,
      siswa_nis: PropTypes.string,
      catatan: PropTypes.string,
      dibuat_pada: PropTypes.string,
    }),
  ),
  onHapusNotif: PropTypes.func,
  onBersihkanSemua: PropTypes.func,
  timeZone: PropTypes.string,
};

export default BannerPembayaranMasuk;
