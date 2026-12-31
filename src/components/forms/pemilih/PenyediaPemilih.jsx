import PropTypes from 'prop-types';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { id as localeTanggalIndonesia } from 'date-fns/locale/id';
import { LOCALE_TEKS_INDONESIA } from './localeTeksIndonesia';

// Penyedia lokalisasi pemilih tanggal dan jam (adapter date-fns, locale dan teks Indonesia) untuk PemilihTanggal, PemilihJam,
// dan IsianTanggalString. Dipasang di FullLayout (semua halaman dasbor); sengaja TIDAK di src/index.jsx, supaya halaman
// publik (login, verifikasi dokumen, landing, aktivasi) tidak memuat pustaka pemilih dan date-fns. Halaman di luar
// FullLayout yang kelak memakai pemilih harus membungkus dirinya dengan penyedia ini.
const PenyediaPemilih = ({ children }) => (
  <LocalizationProvider
    dateAdapter={AdapterDateFns}
    adapterLocale={localeTanggalIndonesia}
    localeText={LOCALE_TEKS_INDONESIA}
  >
    {children}
  </LocalizationProvider>
);

PenyediaPemilih.propTypes = { children: PropTypes.node };

export default PenyediaPemilih;
