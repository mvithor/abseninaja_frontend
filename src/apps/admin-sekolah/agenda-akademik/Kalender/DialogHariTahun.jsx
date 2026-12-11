// Daftar isi satu hari yang dibuka dari tampilan Tahun, saat hari itu sudah berisi lebih dari satu penanda atau
// (admin sekolah) sudah berisi agenda. Memilih satu butir membuka dialog Ubah atau detailnya; Tambah hanya bila
// halaman menyediakannya. Dialog ini tidak menyimpan apa pun; penutupan dan pemulihan fokus ada di halaman.
import PropTypes from 'prop-types';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { formatTanggal } from 'src/apps/agenda-akademik/aturanAgenda';
import IkonStatus from './IkonStatus';

const DialogHariTahun = ({ ymd, butir, petunjuk, labelTambah, nonaktif = false, onPilih, onTambah, onTutup }) => (
  <Dialog open onClose={onTutup} fullWidth maxWidth="xs" aria-labelledby="judul-hari-tahun">
    <DialogTitle id="judul-hari-tahun">{formatTanggal(ymd)}</DialogTitle>
    <DialogContent>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{petunjuk}</Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
        {butir.map((b) => (
          <Box component="li" key={b.kunci}>
            <Button
              type="button"
              fullWidth
              variant="outlined"
              color="inherit"
              disabled={nonaktif}
              aria-label={b.nama}
              onClick={() => onPilih(b)}
              sx={{ justifyContent: 'flex-start', textAlign: 'left', textTransform: 'none', gap: 1, py: 1 }}
            >
              <IkonStatus nama={b.ikon} warna={b.warna} ukuran={16} />
              <Box component="span" sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <Typography component="span" variant="body2" fontWeight={600}>{b.judul}</Typography>
                <Typography component="span" variant="caption" color="text.secondary">{b.keterangan}</Typography>
              </Box>
            </Button>
          </Box>
        ))}
      </Box>
    </DialogContent>
    <DialogActions sx={{ px: 3, pb: 2.5, justifyContent: 'flex-start', gap: 1.5 }}>
      {labelTambah ? (
        <Button type="button" variant="contained" disabled={nonaktif} onClick={onTambah}>{labelTambah}</Button>
      ) : null}
      <Button type="button" variant="outlined" onClick={onTutup}>Tutup</Button>
    </DialogActions>
  </Dialog>
);

DialogHariTahun.propTypes = {
  ymd: PropTypes.string.isRequired,
  butir: PropTypes.arrayOf(PropTypes.shape({
    kunci: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    judul: PropTypes.string.isRequired,
    keterangan: PropTypes.string,
    nama: PropTypes.string,
    ikon: PropTypes.string,
    warna: PropTypes.string,
  })).isRequired,
  petunjuk: PropTypes.string.isRequired,
  labelTambah: PropTypes.string,
  nonaktif: PropTypes.bool,
  onPilih: PropTypes.func.isRequired,
  onTambah: PropTypes.func,
  onTutup: PropTypes.func.isRequired,
};

export default DialogHariTahun;
