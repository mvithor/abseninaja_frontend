import PropTypes from 'prop-types';
import { Alert, Box, Button, Typography } from '@mui/material';

export const RUTE_FITUR_TAMBAHAN = '/dashboard/super-admin/fitur-tambahan';

/** Nama tampil sama dengan layar Fitur Tambahan (garis bawah menjadi spasi), disertai kunci dari server. */
const namaFitur = (kunci) => (
  `${kunci.split('_').map((kata) => kata.charAt(0).toUpperCase() + kata.slice(1)).join(' ')} (${kunci})`
);

/** `sga` bergantung pada fitur lain, sehingga harus dimatikan lebih dulu. */
const urutanMatikan = (fitur) => [...fitur].sort((a, b) => Number(b === 'sga') - Number(a === 'sga'));

/** Penolakan simpan yang tetap tampil sampai ditutup atau ada kiriman baru. */
const PanelGalatSimpan = ({ galat, onTutup }) => {
  if (!galat) return null;
  const { pesan, bentrok } = galat;

  return (
    <Alert severity="error" role="alert" onClose={onTutup} sx={{ mb: 2, overflowWrap: 'anywhere', minWidth: 0 }}>
      <Typography variant="body2">{pesan}</Typography>
      {bentrok ? (
        <Box sx={{ mt: 1 }}>
          <Typography variant="body2">Tidak ada yang tersimpan. Fitur aktif yang bentrok:</Typography>
          <Box component="ul" sx={{ my: 0.5, pl: 2.5 }}>
            {urutanMatikan(bentrok.fitur).map((kunci) => (
              <Typography key={kunci} component="li" variant="body2" fontWeight={600}>{namaFitur(kunci)}</Typography>
            ))}
          </Box>
          <Box component="ol" sx={{ my: 1, pl: 2.5 }}>
            <Typography component="li" variant="body2">
              Pastikan dulu bentuk yang benar. Bila sekolah ini bukan {bentrok.bentuk}, perbaiki pilihan bentuk dan
              jangan matikan fitur.
            </Typography>
            <Typography component="li" variant="body2">
              Bila {bentrok.bentuk} memang benar, beri tahu sekolah bahwa menu fitur itu akan hilang (data tidak
              dihapus) dan minta persetujuan pemilik.
            </Typography>
            <Typography component="li" variant="body2">
              Buka menu Fitur Tambahan Sekolah, pilih Kelola Fitur pada sekolah ini. Matikan hanya fitur yang disebut
              di atas, sesuai urutannya, dan selesaikan dialog konfirmasi. Fitur itu tidak dapat dinyalakan lagi selama
              bentuknya tidak mendukung.
            </Typography>
            <Typography component="li" variant="body2">Kembali ke halaman ini lalu tekan Simpan.</Typography>
          </Box>
          <Typography variant="body2">Jangan mengganti bentuk sementara untuk membuka sakelar.</Typography>
          {/* Tab baru: pilihan di formulir ini tidak hilang selama fitur dimatikan. */}
          <Button
            href={RUTE_FITUR_TAMBAHAN}
            target="_blank"
            rel="noopener"
            color="inherit"
            variant="outlined"
            size="small"
            sx={{ mt: 1 }}
          >
            Buka Fitur Tambahan Sekolah (tab baru)
          </Button>
        </Box>
      ) : null}
    </Alert>
  );
};

PanelGalatSimpan.propTypes = {
  galat: PropTypes.shape({
    pesan: PropTypes.string.isRequired,
    bentrok: PropTypes.shape({
      fitur: PropTypes.arrayOf(PropTypes.string).isRequired,
      bentuk: PropTypes.string.isRequired,
    }),
  }),
  onTutup: PropTypes.func.isRequired,
};

export default PanelGalatSimpan;
