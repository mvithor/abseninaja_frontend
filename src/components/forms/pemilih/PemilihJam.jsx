import PropTypes from 'prop-types';
import { TimePicker } from '@mui/x-date-pickers';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import { FORMAT_JAM, gabungSlotProps } from './formatPemilih';

// Pemilih jam baku (24 jam, HH:mm). Pola yang dipakai form jam yang sudah ada: ampm dimatikan,
// dialog mode ponsel di semua lebar layar, isian teks CustomTextField ukuran medium.
// Bergantung pada PenyediaPemilih (dipasang di FullLayout). error hanya diteruskan bila benar, supaya
// validasi bawaan MUI (minTime, jam tidak sah) tetap tampil.
const PemilihJam = ({
  value,
  onChange,
  error,
  helperText,
  disabled = false,
  required = false,
  fullWidth = true,
  id,
  name,
  slotProps,
  ...lainnya
}) => (
  <TimePicker
    {...lainnya}
    ampm={false}
    format={FORMAT_JAM}
    desktopModeMediaQuery="@media (min-width:9999px)"
    enableAccessibleFieldDOMStructure={false}
    value={value ?? null}
    onChange={onChange}
    disabled={disabled}
    slots={{ textField: CustomTextField, ...lainnya.slots }}
    slotProps={gabungSlotProps(
      { textField: { id, name, fullWidth, size: 'medium', required, error: error || undefined, helperText } },
      slotProps,
    )}
  />
);

PemilihJam.propTypes = {
  value: PropTypes.instanceOf(Date),
  onChange: PropTypes.func,
  error: PropTypes.bool,
  helperText: PropTypes.node,
  disabled: PropTypes.bool,
  required: PropTypes.bool,
  fullWidth: PropTypes.bool,
  id: PropTypes.string,
  name: PropTypes.string,
  slotProps: PropTypes.object,
};

export default PemilihJam;
