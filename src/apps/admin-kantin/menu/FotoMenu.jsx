import PropTypes from 'prop-types';
import { Avatar } from '@mui/material';
import { IconToolsKitchen2 } from '@tabler/icons-react';

/**
 * Foto menu berukuran tetap. Avatar menampilkan ikon pengganti bila menu tanpa foto atau gambarnya gagal dimuat,
 * sehingga tata letak di sekitarnya tidak bergeser.
 */
const FotoMenu = ({ src, nama, ukuran = 48 }) => (
  <Avatar
    variant="rounded"
    src={src || undefined}
    alt={nama}
    sx={{ width: ukuran, height: ukuran, flexShrink: 0, bgcolor: 'action.hover', color: 'text.secondary' }}
  >
    <IconToolsKitchen2 size={Math.round(ukuran / 2)} aria-hidden="true" />
  </Avatar>
);

FotoMenu.propTypes = {
  src: PropTypes.string,
  nama: PropTypes.string,
  ukuran: PropTypes.number,
};

export default FotoMenu;
