import PropTypes from 'prop-types';
import { Alert, Box, Button, Typography } from '@mui/material';
import { LABEL_BIDANG, LABEL_PLATFORM } from './aturanVersiAplikasi';
import { SX_BAHAYA, SX_PERINGATAN, SX_TOMBOL_UTAMA } from './gayaPeringatan';

const TEKS_NILAI = Object.freeze({ overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' });

/**
 * Peringatan menetap saat data server berganti selagi ada isian yang belum disimpan. Tidak mengirim apa pun: kedua
 * pilihan hanya menentukan pijakan dan isian formulir, dan Simpan tetap harus ditekan sendiri.
 */
const PeringatanPerubahanServer = ({ platform, tinjauan, dinonaktifkan = false, onPakaiServer, onPertahankan }) => {
  const { perbedaan, tertimpa, minimumTurun } = tinjauan;

  return (
    <Alert severity="warning" sx={{ mt: 2, ...SX_PERINGATAN }}>
      <Typography variant="body2" fontWeight={700}>
        {`Data ${LABEL_PLATFORM[platform]} di server berubah selagi ada isian yang belum disimpan.`}
      </Typography>
      <Typography variant="body2">
        Belum ada yang dikirim. Simpan ditahan sampai salah satu pilihan di bawah ditekan.
      </Typography>

      {perbedaan.map((satu) => (
        <Box key={satu.bidang} sx={{ mt: 1 }}>
          <Typography variant="subtitle2">{LABEL_BIDANG[satu.bidang]}</Typography>
          <Typography variant="body2" sx={TEKS_NILAI}>{`Pijakan lama: ${satu.lama}`}</Typography>
          <Typography variant="body2" sx={TEKS_NILAI}>{`Server sekarang: ${satu.server}`}</Typography>
          <Typography variant="body2" sx={TEKS_NILAI}>
            {`Isian: ${satu.isian}${satu.diubah ? '' : ' (tidak diubah, akan mengikuti server)'}`}
          </Typography>
        </Box>
      ))}

      <Typography variant="body2" fontWeight={700} sx={{ mt: 2 }}>
        {tertimpa.length > 0
          ? 'Bila memilih Pertahankan Isian Saya lalu menekan Simpan, nilai server berikut tertimpa:'
          : 'Bila memilih Pertahankan Isian Saya, tidak ada nilai server yang tertimpa.'}
      </Typography>
      {tertimpa.map((satu) => (
        <Typography key={satu.bidang} variant="body2" sx={TEKS_NILAI}>
          {`${LABEL_BIDANG[satu.bidang]}: nilai server ${satu.server} diganti ${satu.isian}`}
        </Typography>
      ))}
      {minimumTurun ? (
        <Typography variant="body2" fontWeight={700} sx={SX_BAHAYA}>
          {`Kode build minimum akan turun di bawah nilai server, dari ${minimumTurun.dari} menjadi ${minimumTurun.ke}. `
            + 'Penurunan disimpan tanpa dialog konfirmasi.'}
        </Typography>
      ) : null}
      <Typography variant="body2" sx={{ mt: 1 }}>
        Pakai Data Server membuang seluruh isian yang belum disimpan.
      </Typography>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}>
        <Button
          type="button" size="small" variant="contained" color="primary"
          onClick={onPakaiServer} disabled={dinonaktifkan} sx={SX_TOMBOL_UTAMA}
        >
          Pakai Data Server
        </Button>
        <Button
          type="button" size="small" variant="outlined" color="inherit"
          onClick={onPertahankan} disabled={dinonaktifkan}
        >
          Pertahankan Isian Saya
        </Button>
      </Box>
    </Alert>
  );
};

PeringatanPerubahanServer.propTypes = {
  platform: PropTypes.oneOf(['android', 'ios']).isRequired,
  tinjauan: PropTypes.shape({
    perbedaan: PropTypes.array.isRequired,
    tertimpa: PropTypes.array.isRequired,
    minimumTurun: PropTypes.shape({ dari: PropTypes.number.isRequired, ke: PropTypes.number.isRequired }),
  }).isRequired,
  dinonaktifkan: PropTypes.bool,
  onPakaiServer: PropTypes.func.isRequired,
  onPertahankan: PropTypes.func.isRequired,
};

export default PeringatanPerubahanServer;
