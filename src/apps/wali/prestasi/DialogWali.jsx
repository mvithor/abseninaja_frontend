import { useId } from 'react';
import PropTypes from 'prop-types';
import { Dialog } from '@mui/material';
import { IconX } from '@tabler/icons-react';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import 'src/apps/wali/prestasi/dialog.css';

/**
 * Dialog rancangan orang tua (juga dipakai Ekskul): tengah layar di desktop, lembar dari bawah di ponsel. Fokus, Esc, dan
 * kunci gulir dari Dialog MUI. `kepala` mengganti kepala bawaan (ikon, judul, keterangan); `atas` tampil di atas kepala.
 */
const DialogWali = ({ buka, onTutup, ikon, judul, sub = [], atas = null, kepala, kaki, kelas = '', lebar = 560, children }) => {
  const id = useId();
  const Ikon = ikon;
  return (
    <Dialog
      open={buka}
      onClose={onTutup}
      aria-labelledby={id}
      slotProps={{
        paper: {
          className: `bw dlgw ${kelas}`.trim(),
          style: VARIABEL,
          sx: {
            borderRadius: { xs: '12px 12px 0 0', sm: '20px' },
            width: { xs: '100%', sm: lebar },
            maxWidth: { xs: '100%', sm: 'calc(100% - 32px)' },
            maxHeight: { xs: '92vh', sm: 'calc(100% - 32px)' },
            m: 0,
            alignSelf: { xs: 'flex-end', sm: 'center' },
          },
        },
      }}
    >
      {atas}
      {kepala ? (
        kepala(id)
      ) : (
        <div className="tkv-h">
          {Ikon && (
            <span className="fi" aria-hidden="true">
              <Ikon size={20} stroke={1.6} />
            </span>
          )}
          <div className="tx">
            <h2 id={id}>{judul}</h2>
            <p>
              {sub.filter(Boolean).map((t) => (
                <span key={t}>{t}</span>
              ))}
            </p>
          </div>
          <button type="button" className="ib" aria-label="Tutup" onClick={onTutup}>
            <IconX size={20} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="dlg-b">{children}</div>
      <div className="dlg-f">
        {kaki}
      </div>
    </Dialog>
  );
};

DialogWali.propTypes = {
  buka: PropTypes.bool.isRequired,
  onTutup: PropTypes.func.isRequired,
  ikon: PropTypes.elementType,
  judul: PropTypes.string,
  sub: PropTypes.array,
  atas: PropTypes.node,
  kepala: PropTypes.func,
  kaki: PropTypes.node,
  kelas: PropTypes.string,
  lebar: PropTypes.number,
  children: PropTypes.node,
};

export default DialogWali;
