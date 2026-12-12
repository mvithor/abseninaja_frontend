import PropTypes from 'prop-types';
import { DatePicker } from '@mui/x-date-pickers';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import { FORMAT_TANGGAL, gabungSlotProps } from './formatPemilih';

// Pemilih tanggal baku (dd/MM/yyyy). Bentuknya sama dengan DatePicker di PegawaiGuruForm:
// isian teks CustomTextField, ukuran medium, selebar kolom. Bergantung pada PenyediaPemilih
// (dipasang di FullLayout; adapter date-fns dan teks Indonesia); jangan memasang penyedia lagi di pemakai.
// error hanya diteruskan bila benar: error={false} membiarkan validasi bawaan MUI (minDate, maxDate,
// tanggal tidak sah) tampil, error={true} memaksa galat.
const PemilihTanggal = ({
  value,
  onChange,
  error,
  helperText,
  disabled = false,
  required = false,
  minDate,
  maxDate,
  fullWidth = true,
  id,
  name,
  slotProps,
  ...lainnya
}) => (
  <DatePicker
    {...lainnya}
    format={FORMAT_TANGGAL}
    enableAccessibleFieldDOMStructure={false}
    value={value ?? null}
    onChange={onChange}
    disabled={disabled}
    minDate={minDate}
    maxDate={maxDate}
    slots={{ textField: CustomTextField, ...lainnya.slots }}
    slotProps={gabungSlotProps(
      { textField: { id, name, fullWidth, size: 'medium', required, error: error || undefined, helperText } },
      slotProps,
    )}
  />
);

PemilihTanggal.propTypes = {
  value: PropTypes.instanceOf(Date),
  onChange: PropTypes.func,
  error: PropTypes.bool,
  helperText: PropTypes.node,
  disabled: PropTypes.bool,
  required: PropTypes.bool,
  minDate: PropTypes.instanceOf(Date),
  maxDate: PropTypes.instanceOf(Date),
  fullWidth: PropTypes.bool,
  id: PropTypes.string,
  name: PropTypes.string,
  slotProps: PropTypes.object,
};

export default PemilihTanggal;
