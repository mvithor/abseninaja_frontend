// Dialog laporan kepala sekolah: kertas MUI Dialog (portal, jebakan fokus, Escape) berisi gaya .dlg rancangan. Isi diberi lingkup `.kp`
// karena dialog dipasang di luar HalamanKepsek. Di ponsel menjadi lembar dari bawah, seperti rancangan.
import { useId } from 'react';
import PropTypes from 'prop-types';
import { Dialog, useMediaQuery } from '@mui/material';
import { VARIABEL } from '../desain/variabel.js';
import IkonLaporan from './IkonLaporan';
import './dialog.css';

const DialogLaporan = ({
  buka, onTutup, judul, keterangan, lebar = 540, kaki, kelasIsi, children,
}) => {
  const id = useId();
  const ponsel = useMediaQuery('(max-width:760px)');
  return (
    <Dialog
      open={buka}
      onClose={onTutup}
      aria-labelledby={id}
      aria-describedby={keterangan ? `${id}-ket` : undefined}
      scroll="paper"
      slotProps={{ paper: { className: 'ld-paper', style: VARIABEL, ...(ponsel ? {} : { style: { ...VARIABEL, width: lebar } }) } }}
      sx={ponsel ? { '& .MuiDialog-container': { alignItems: 'flex-end' } } : undefined}
    >
      <div className={`kp ld ${kelasIsi ?? ''}`.trim()} style={VARIABEL}>
        <div className="ld-h">
          <div>
            <h2 id={id}>{judul}</h2>
            {keterangan && <p id={`${id}-ket`}>{keterangan}</p>}
          </div>
          <button type="button" className="ld-x" aria-label="Tutup" onClick={onTutup}><IkonLaporan nama="x" s={20} w={2} /></button>
        </div>
        <div className="ld-b">{children}</div>
        {kaki && <div className="ld-f">{kaki}</div>}
      </div>
    </Dialog>
  );
};

DialogLaporan.propTypes = {
  buka: PropTypes.bool.isRequired,
  onTutup: PropTypes.func.isRequired,
  judul: PropTypes.string.isRequired,
  keterangan: PropTypes.string,
  lebar: PropTypes.number,
  kaki: PropTypes.node,
  kelasIsi: PropTypes.string,
  children: PropTypes.node,
};

export default DialogLaporan;
