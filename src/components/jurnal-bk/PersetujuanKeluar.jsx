import PropTypes from 'prop-types';
import { Alert, Checkbox, FormControlLabel } from '@mui/material';

/** Persetujuan tegas sebelum menyimpan perubahan yang mengeluarkan murid lama dari `objek` (catatan atau jadwal). */
const PersetujuanKeluar = ({ jumlah, objek, disetujui, onSetuju }) => (
  <Alert severity="warning" sx={{ mt: 2 }}>
    {`${jumlah} murid sudah di luar kelas binaan. Menyimpan akan mengeluarkan mereka dari ${objek} ini.`}
    <FormControlLabel
      sx={{ display: 'flex', mt: 0.5 }}
      control={<Checkbox checked={disetujui} onChange={(e) => onSetuju(e.target.checked)} />}
      label={`Setuju mengeluarkan murid tersebut dari ${objek} ini`}
    />
  </Alert>
);

PersetujuanKeluar.propTypes = {
  jumlah: PropTypes.number.isRequired,
  objek: PropTypes.oneOf(['catatan', 'jadwal']).isRequired,
  disetujui: PropTypes.bool.isRequired,
  onSetuju: PropTypes.func.isRequired,
};

export default PersetujuanKeluar;
