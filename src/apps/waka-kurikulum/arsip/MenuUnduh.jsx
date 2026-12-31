// Tombol "Unduh" di kepala halaman beserta menunya (.ar-un, .ar-menu). ZIP dan rekap dibuat server sesuai saringan yang
// sedang aktif, lalu diunduh sebagai blob.
import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { CircularProgress, MenuList, Popover, useMediaQuery } from '@mui/material';
import { BAYANGAN_MENU, MEDIA, PERMUKAAN } from '../../../theme/admin/token.js';
import { VARIABEL } from '../../kepala-sekolah/desain/variabel.js';
import IkonWaka from '../tampilan/IkonWaka.jsx';

/** `butir`: `[{ kunci, judul, ket, nonaktif, jalankan }]`. `sedang`: unduhan yang sedang dibuat server. */
const MenuUnduh = ({ butir, catatan, sedang = false }) => {
  const [jangkar, setJangkar] = useState(null);
  const ponsel = useMediaQuery(MEDIA.ponsel);
  const id = useId();
  const buka = Boolean(jangkar);
  const tutup = () => setJangkar(null);
  return (
    <div className="ar-un">
      <button
        type="button"
        className="dabt utama"
        aria-haspopup="menu"
        aria-expanded={buka}
        aria-controls={buka ? id : undefined}
        disabled={sedang}
        onClick={(e) => setJangkar(e.currentTarget)}
      >
        {sedang ? <CircularProgress size={14} color="inherit" /> : <IkonWaka nama="unduh" />}
        {sedang ? 'Memproses...' : 'Unduh'}
        {!sedang && <IkonWaka nama="chev" s={16} w={2} />}
      </button>
      <Popover
        open={buka}
        anchorEl={jangkar}
        onClose={tutup}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            className: 'ui wk ar-menu',
            style: VARIABEL,
            sx: {
              width: ponsel ? jangkar?.offsetWidth : 300, mt: '6px', p: '6px', borderRadius: '12px',
              border: `1px solid ${PERMUKAAN.garis}`, boxShadow: BAYANGAN_MENU,
            },
          },
        }}
      >
        <MenuList id={id} autoFocus aria-label="Unduh">
          {butir.map((b) => (
            <button
              type="button"
              role="menuitem"
              tabIndex={-1}
              key={b.kunci}
              disabled={b.nonaktif}
              onClick={() => {
                tutup();
                b.jalankan();
              }}
            >
              <IkonWaka nama="unduh" />
              <span>
                <b>{b.judul}</b>
                <small>{b.ket}</small>
              </span>
            </button>
          ))}
        </MenuList>
        <p>{catatan}</p>
      </Popover>
    </div>
  );
};

MenuUnduh.propTypes = {
  butir: PropTypes.arrayOf(PropTypes.shape({
    kunci: PropTypes.string.isRequired,
    judul: PropTypes.string.isRequired,
    ket: PropTypes.string.isRequired,
    nonaktif: PropTypes.bool,
    jalankan: PropTypes.func.isRequired,
  })).isRequired,
  catatan: PropTypes.string.isRequired,
  sedang: PropTypes.bool,
};

export default MenuUnduh;
