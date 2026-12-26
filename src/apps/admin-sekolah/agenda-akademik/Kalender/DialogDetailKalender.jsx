// Detail hanya baca untuk batang terkunci: libur nasional (ditetapkan pusat) dan baris lama dari menu Hari.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { IconAlertTriangle } from '@tabler/icons-react';
import { LABEL_SIFAT, formatTanggal } from 'src/apps/agenda-akademik/aturanAgenda';
import { JENIS_BATANG } from './susunKalender';
import { useLayar } from 'src/portals/konteksLayar';

const Baris = ({ label, children }) => (
  <Box sx={{ mb: 1.5 }}>
    <Typography variant="caption" color="text.secondary" component="div">{label}</Typography>
    <Typography variant="body1" component="div">{children}</Typography>
  </Box>
);

Baris.propTypes = { label: PropTypes.string.isRequired, children: PropTypes.node };

const DialogDetailKalender = ({ batang, nonaktif = false, onTetapMasuk, onTutup }) => {
  const nasional = batang.jenisBatang === JENIS_BATANG.LIBUR_NASIONAL;
  const layar = useLayar('agenda-akademik');

  return (
    <Dialog open onClose={onTutup} fullWidth maxWidth="sm" aria-labelledby="judul-detail-kalender">
      <DialogTitle id="judul-detail-kalender">{batang.judul}</DialogTitle>
      <DialogContent>
        <Baris label="Tanggal">{formatTanggal(batang.mulai)}</Baris>
        {nasional ? (
          <>
            <Baris label="Jenis">Libur nasional atau cuti bersama</Baris>
            <Baris label="Sumber">Ditetapkan pusat</Baris>
            <Alert severity="info" icon={<IconAlertTriangle size={20} aria-hidden="true" />} sx={{ mt: 2 }}>
              Libur nasional hanya dibaca di sini dan tidak dapat diubah atau dihapus oleh sekolah.
              {' '}
              Bila sekolah tetap masuk, tambah agenda berjenis &quot;Tetap masuk pada hari libur&quot;.
            </Alert>
          </>
        ) : (
          <>
            <Baris label="Pada hari itu">{LABEL_SIFAT[batang.sifat] ?? '-'}</Baris>
            <Baris label="Sumber">Isian tanggal khusus di menu Hari (lama)</Baris>
            <Alert severity="info" icon={<IconAlertTriangle size={20} aria-hidden="true" />} sx={{ mt: 2 }}>
              Baris ini tidak bisa diubah dari kalender. Server tetap membacanya sebagai satu sumber kalender
              sampai dikonversi ke agenda.
            </Alert>
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, justifyContent: 'flex-start', gap: 1.5 }}>
        {nasional ? (
          <Button type="button" variant="contained" disabled={nonaktif} onClick={() => onTetapMasuk(batang.mulai)}>
            Tambah &quot;Tetap masuk&quot;
          </Button>
        ) : layar.ada('hari') && (
          <Button variant="contained" component={Link} to={layar.alamat('hari')}>Buka Menu Hari</Button>
        )}
        <Button type="button" variant="outlined" onClick={onTutup}>Tutup</Button>
      </DialogActions>
    </Dialog>
  );
};

DialogDetailKalender.propTypes = {
  batang: PropTypes.shape({
    jenisBatang: PropTypes.string.isRequired,
    judul: PropTypes.string.isRequired,
    mulai: PropTypes.string.isRequired,
    sifat: PropTypes.string,
  }).isRequired,
  nonaktif: PropTypes.bool,
  onTetapMasuk: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogDetailKalender;
