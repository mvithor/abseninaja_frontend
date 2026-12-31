// Ikon Tabler penanda sifat hari. Selalu tersembunyi dari pembaca layar: maknanya dibawa teks di sebelahnya.
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import {
  IconAlertTriangle, IconBook, IconCalendarEvent, IconCalendarOff, IconClock, IconLock, IconUsers,
} from '@tabler/icons-react';
import { warnaIkon } from './susunKalender';

const IKON = {
  IconAlertTriangle, IconBook, IconCalendarEvent, IconCalendarOff, IconClock, IconLock, IconUsers,
};

/**
 * @param nama nama ikon (kunci IKON)
 * @param warna nama warna palet (`error`, `success`, `warning`, `info`); `warning` memakai token `garis`
 * @param warnaLangsung jalur warna palet utuh (mis. `text.secondary`); mengalahkan `warna`
 */
const IkonStatus = ({ nama, warna, warnaLangsung, ukuran = 14, sx }) => (
  <Box
    component={IKON[nama]}
    size={ukuran}
    aria-hidden="true"
    focusable="false"
    sx={{ flexShrink: 0, color: warnaLangsung ?? (warna ? warnaIkon(warna) : 'inherit'), ...sx }}
  />
);

IkonStatus.propTypes = {
  nama: PropTypes.oneOf(Object.keys(IKON)).isRequired,
  warna: PropTypes.string,
  warnaLangsung: PropTypes.string,
  ukuran: PropTypes.number,
  sx: PropTypes.object,
};

export default IkonStatus;
