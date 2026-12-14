// Penanda kecil yang dipakai kartu dan dialog: galat berikon (bukan warna saja) dan ikon status penyebaran.
import PropTypes from 'prop-types';
import { Box, useTheme } from '@mui/material';
import { IconAlertCircle, IconArrowBackUp, IconBan, IconCheck, IconClock, IconSend } from '@tabler/icons-react';
import { Galat } from '../dasbor/umum/Isian.jsx';

export const GalatIsian = ({ id, pesan }) => <Galat id={id}>{pesan}</Galat>;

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
