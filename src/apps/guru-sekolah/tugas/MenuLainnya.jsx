// Tombol "Lainnya" dengan daftar tindakan di bawahnya (rancangan .tg-menu). Isinya tombol biasa milik pemakai.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { IconDots } from '@tabler/icons-react';

const MenuLainnya = ({ children }) => {
  const [buka, setBuka] = useState(false);
  const wadah = useRef(null);

  useEffect(() => {
    if (!buka) return undefined;
    const luar = (e) => { if (!wadah.current?.contains(e.target)) setBuka(false); };
    const tekan = (e) => {
      if (e.key !== 'Escape') return;
      setBuka(false);
      wadah.current?.querySelector('[aria-expanded]')?.focus();
    };
    document.addEventListener('pointerdown', luar);
    document.addEventListener('keydown', tekan);
    return () => {
      document.removeEventListener('pointerdown', luar);
      document.removeEventListener('keydown', tekan);
    };
  }, [buka]);

  return (
    <div className="tg-lainnya" ref={wadah}>
      <button type="button" className="btn-s" aria-expanded={buka} onClick={() => setBuka((v) => !v)}>
        <IconDots size={18} stroke={2} aria-hidden="true" />
        Lainnya
      </button>
      {/* Klik pada tindakan menutup daftar; tombolnya sendiri yang menjalankan tindakan. */}
      <div className="tg-menu" hidden={!buka} onClickCapture={() => setBuka(false)}>{children}</div>
    </div>
  );
};

MenuLainnya.propTypes = { children: PropTypes.node };

export default MenuLainnya;
