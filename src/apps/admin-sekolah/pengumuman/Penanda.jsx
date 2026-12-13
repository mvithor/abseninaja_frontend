// Penanda kecil yang dipakai kartu dan dialog: galat berikon (bukan warna saja) dan ikon status penyebaran.
import PropTypes from 'prop-types';
import { Box, Typography, useTheme } from '@mui/material';
import { IconAlertCircle, IconArrowBackUp, IconBan, IconCheck, IconClock, IconSend } from '@tabler/icons-react';

export const GalatIsian = ({ id, pesan }) => {
  const theme = useTheme();
  if (!pesan) return null;
  return (
    <Typography id={id} role="alert" variant="caption" component="p" sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75, mt: 0.5, color: theme.admin.warna.tinta900 }}>
      <Box component="span" sx={{ display: 'inline-flex', flexShrink: 0, mt: '2px', color: theme.admin.status.alpa }}>
        <IconAlertCircle size={16} stroke={1.6} aria-hidden="true" />
      </Box>
      {pesan}
    </Typography>
  );
};

GalatIsian.propTypes = { id: PropTypes.string, pesan: PropTypes.string };

const IKON = { terkirim: IconCheck, terjadwal: IconClock, mengirim: IconSend, dibatalkan: IconBan, ditarik: IconArrowBackUp };

export const IkonStatus = ({ status }) => {
  const theme = useTheme();
  const Ikon = IKON[status] ?? IconAlertCircle;
  const padam = status === 'dibatalkan' || status === 'ditarik';
  return (
    <Box component="span" sx={{ display: 'inline-flex', flexShrink: 0, color: padam ? theme.admin.warna.tinta500 : theme.admin.warna.aktifIkon }}>
      <Ikon size={16} stroke={1.6} aria-hidden="true" />
    </Box>
  );
};

IkonStatus.propTypes = { status: PropTypes.string.isRequired };
