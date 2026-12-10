import PropTypes from 'prop-types';
import { DatePicker, LocalizationProvider, TimePicker } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import 'dayjs/locale/id';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import { gabungSlotProps } from 'src/components/forms/pemilih/formatPemilih';
import { LOCALE_TEKS_INDONESIA } from 'src/components/forms/pemilih/localeTeksIndonesia';
import { FORMAT_JAM_DAYJS, FORMAT_TANGGAL_DAYJS, LOCALE_DAYJS } from './formatPemilihDayjs';

// Pemilih PPDB dengan adapter Dayjs. Nilai tetap Dayjs (sama seperti sebelum migrasi); yang disamakan
// adalah tampilannya dengan PemilihTanggal dan PemilihJam bersama: format dd/MM/yyyy dan HH:mm, bagian
// bahasa Indonesia, isian CustomTextField ukuran medium, dan jam 24 jam dengan dialog mode ponsel.

// Penyedia lokal karena adapter Dayjs berbeda dari penyedia global (date-fns) di src/index.jsx.
export const PenyediaTanggalDayjs = ({ children }) => (
  <LocalizationProvider
    dateAdapter={AdapterDayjs}
    adapterLocale={LOCALE_DAYJS}
    localeText={LOCALE_TEKS_INDONESIA}
  >
    {children}
  </LocalizationProvider>
);

PenyediaTanggalDayjs.propTypes = { children: PropTypes.node };

const slotIsian = (slotProps, dasar) => gabungSlotProps({ textField: dasar }, slotProps);

export const PemilihTanggalDayjs = ({ slotProps, ...lainnya }) => (
  <DatePicker
    {...lainnya}
    format={FORMAT_TANGGAL_DAYJS}
    enableAccessibleFieldDOMStructure={false}
    slots={{ textField: CustomTextField, ...lainnya.slots }}
    slotProps={slotIsian(slotProps, { fullWidth: true, size: 'medium' })}
  />
);

PemilihTanggalDayjs.propTypes = { slotProps: PropTypes.object };

export const PemilihJamDayjs = ({ slotProps, ...lainnya }) => (
  <TimePicker
    {...lainnya}
    ampm={false}
    format={FORMAT_JAM_DAYJS}
    desktopModeMediaQuery="@media (min-width:9999px)"
    enableAccessibleFieldDOMStructure={false}
    slots={{ textField: CustomTextField, ...lainnya.slots }}
    slotProps={slotIsian(slotProps, { fullWidth: true, size: 'medium' })}
  />
);

PemilihJamDayjs.propTypes = { slotProps: PropTypes.object };
