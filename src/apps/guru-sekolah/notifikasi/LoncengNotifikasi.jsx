// Lonceng di bilah atas portal guru. Rancangan tidak menggambarnya: lencana mengikuti lonceng portal wali, ukuran tombol
// dan ikon mengikuti tombol bilah atas.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Badge, IconButton } from '@mui/material';
import { IconBell } from '@tabler/icons-react';
import { useJumlahBelumDibaca } from './useNotifikasiGuru';

const LoncengNotifikasi = ({ akar }) => {
  const { aktif, jumlah } = useJumlahBelumDibaca();
  if (!aktif) return null;
  return (
    <IconButton
      component={Link}
      to={`${akar}/notifikasi`}
      color="inherit"
      aria-label={jumlah ? `Notifikasi, ${jumlah} belum dibaca` : 'Notifikasi'}
      sx={{ width: 44, height: 44, flexShrink: 0, borderRadius: '12px' }}
    >
      <Badge color="error" badgeContent={jumlah} max={99} overlap="circular">
        <IconBell size={20} stroke={1.6} aria-hidden="true" />
      </Badge>
    </IconButton>
  );
};

LoncengNotifikasi.propTypes = { akar: PropTypes.string.isRequired };

export default LoncengNotifikasi;
