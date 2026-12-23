import PropTypes from 'prop-types';
import { Alert, Typography } from '@mui/material';
import { formatTanggalWaktu } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { DialogBatasBukaKunci } from '../Detail/BukaKunciDialog';
import { urlSetujui } from './antreanBukaKunci.js';
import { useKeputusan } from './useKeputusan';

// Menyetujui satu permintaan = membuka kunci dokumennya sampai batas waktu yang dipilih Waka. `target` = butir antrean.
const DialogSetujui = ({ target, timezone, onClose, onSelesai, onDitutup }) => {
  const { guru, mapel, kelas, jenis, dokumen, alasan } = target;
  const { kirim, galat, setGalat, sibuk } = useKeputusan({
    url: urlSetujui(target.id),
    pesanSukses: 'Permintaan disetujui, akses unggah dibuka',
    onSelesai,
    onDitutup,
  });

  return (
    <DialogBatasBukaKunci
      judul="Setujui Buka Kunci"
      ringkasan={[jenis?.label, guru?.nama, mapel?.nama, kelas?.nama].filter(Boolean).join(' · ')}
      keterangan={(
        <>
          <Alert severity="info" sx={{ mb: 1 }}>
            Tenggat {formatTanggalWaktu(dokumen?.tenggat, timezone)}. Guru akan bisa mengunggah dokumen ini sampai batas
            waktu di bawah. Unggahan tetap ditandai <strong>Terlambat</strong>.
          </Alert>
          <Typography variant="body2" sx={{ mb: 1, overflowWrap: 'anywhere' }}>
            Alasan guru: {alasan}
          </Typography>
        </>
      )}
      labelTombol="Setujui"
      sibuk={sibuk}
      galat={galat}
      onKirim={kirim}
      onGalat={setGalat}
      onClose={onClose}
    />
  );
};

DialogSetujui.propTypes = {
  target: PropTypes.shape({
    id: PropTypes.string.isRequired,
    alasan: PropTypes.string,
    guru: PropTypes.object,
    mapel: PropTypes.object,
    kelas: PropTypes.object,
    jenis: PropTypes.object,
    dokumen: PropTypes.object,
  }).isRequired,
  timezone: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSelesai: PropTypes.func.isRequired,
  onDitutup: PropTypes.func.isRequired,
};

export default DialogSetujui;
