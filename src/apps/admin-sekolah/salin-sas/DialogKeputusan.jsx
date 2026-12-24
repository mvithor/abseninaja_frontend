import PropTypes from 'prop-types';
import { Alert } from '@mui/material';
import DialogKonfirmasi from 'src/components/dialog/DialogKonfirmasi';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import { ALASAN_MAKS } from './salinSas.js';

const isiSetujui = (butir) => `Penyalinan langsung terjadi begitu disetujui: ${butir.jumlah_nilai} nilai SAS `
  + `kelas ${butir.kelas}, mapel ${butir.mapel}, disalin ke kelas guru baru (${butir.guru_baru}).`;

const DialogKeputusan = ({ target, alasan, setAlasan, galat, sisaTunggu, sibuk, onKirim, onTutup }) => {
  const { jenis, butir } = target;
  const setujui = jenis === 'setujui';
  const tombolAksi = setujui ? 'Setujui dan salin' : 'Tolak';

  return (
    <DialogKonfirmasi
      buka
      judul={setujui ? 'Setujui penyalinan nilai SAS?' : `Tolak permintaan ${butir.guru_baru}?`}
      isi={setujui ? isiSetujui(butir) : `Nilai SAS kelas ${butir.kelas}, mapel ${butir.mapel}, tidak disalin.`}
      tombol={sisaTunggu > 0 ? `Tunggu ${sisaTunggu} detik` : tombolAksi}
      sibuk={sibuk}
      bisaKonfirmasi={sisaTunggu === 0}
      onKonfirmasi={onKirim}
      onTutup={onTutup}
    >
      {!setujui && (
        <CustomTextField
          id="alasan-tolak-sas"
          value={alasan}
          onChange={(e) => setAlasan(e.target.value)}
          placeholder="Alasan penolakan (opsional)"
          helperText={`${alasan.length}/${ALASAN_MAKS}`}
          multiline
          minRows={2}
          fullWidth
          sx={{ mt: 2 }}
          slotProps={{ htmlInput: { maxLength: ALASAN_MAKS, 'aria-label': 'Alasan penolakan' } }}
        />
      )}
      {galat && <Alert severity="error" sx={{ mt: 2 }}>{galat}</Alert>}
    </DialogKonfirmasi>
  );
};

DialogKeputusan.propTypes = {
  target: PropTypes.shape({
    jenis: PropTypes.oneOf(['setujui', 'tolak']).isRequired,
    butir: PropTypes.object.isRequired,
  }).isRequired,
  alasan: PropTypes.string.isRequired,
  setAlasan: PropTypes.func.isRequired,
  galat: PropTypes.string,
  sisaTunggu: PropTypes.number.isRequired,
  sibuk: PropTypes.bool.isRequired,
  onKirim: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
};

export default DialogKeputusan;
