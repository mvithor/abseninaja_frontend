import PropTypes from 'prop-types';
import { createPortal } from 'react-dom';

/**
 * Pemberitahuan singkat di bawah layar; hilang sendiri dan tidak menangkap klik. Dipasang di `body` saat muncul, supaya
 * tidak ikut disembunyikan dari pembaca layar oleh dialog yang sedang terbuka.
 */
export function PesanDemo({ teks }) {
  return createPortal(
    <div
      role="alert"
      style={{
        position: 'fixed', left: '50%', bottom: 88, transform: 'translateX(-50%)', zIndex: 2000, pointerEvents: 'none',
        maxWidth: 'calc(100vw - 32px)', width: 'max-content', boxSizing: 'border-box', padding: '10px 16px', borderRadius: 8,
        background: '#2B2B33', color: '#FFFFFF', font: "600 14px/1.4 'Plus Jakarta Sans', system-ui, sans-serif",
        textAlign: 'center',
      }}
    >
      {teks}
    </div>,
    document.body,
  );
}

PesanDemo.propTypes = { teks: PropTypes.string.isRequired };
