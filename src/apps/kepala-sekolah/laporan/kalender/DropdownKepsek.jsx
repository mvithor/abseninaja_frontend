// Dropdown ber-pencarian bersama (admin sekolah) untuk halaman kepala sekolah. Isi Laporan Kalender memakai tema aplikasi biasa,
// sedangkan dropdown membaca token `theme.admin`, jadi tema admin dipasang bersarang hanya di sekitarnya.
import { ThemeProvider, useTheme } from '@mui/material/styles';
import { useMemo } from 'react';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { susunTemaAdmin } from 'src/theme/admin/susunTemaAdmin.js';

const DropdownKepsek = (props) => {
  const luar = useTheme();
  const tema = useMemo(() => (luar.admin ? luar : susunTemaAdmin(luar)), [luar]);
  return <ThemeProvider theme={tema}><Dropdown {...props} /></ThemeProvider>;
};

export default DropdownKepsek;
