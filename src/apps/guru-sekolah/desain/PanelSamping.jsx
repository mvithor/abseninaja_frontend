// Panel samping 600px (rancangan .dlg.ph-sheet); di ponsel lembar dari bawah. Portal MUI Drawer: jebakan fokus, Escape,
// dan fokus kembali ke pemicu. Isinya diberi lingkup `.kp` karena dipasang di luar halaman.
import { useId } from 'react';
import PropTypes from 'prop-types';
import { Drawer, useMediaQuery } from '@mui/material';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import IkonGuru from './IkonGuru';
import './komponen.css';

const PanelSamping = ({
  buka, onTutup, judul, keterangan, lebar = 600, kaki, children,
}) => {
  const id = useId();
  const ponsel = useMediaQuery('(max-width:767px)');
  return (
    <Drawer
      anchor={ponsel ? 'bottom' : 'right'}
      open={buka}
      onClose={onTutup}
      slotProps={{
        paper: {
          className: 'ps-kertas',
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': id,
          style: { ...VARIABEL, ...(ponsel ? {} : { width: lebar }) },
        },
      }}
    >
      <div className="kp ps" style={VARIABEL}>
        <div className="ps-h">
          <div>
            <h2 id={id}>{judul}</h2>
            {keterangan && <p>{keterangan}</p>}
          </div>
          <button type="button" className="ps-x" aria-label="Tutup" onClick={onTutup}><IkonGuru nama="x" s={20} w={2} /></button>
        </div>
        <div className="ps-b">{children}</div>
        {kaki && <div className="ps-f">{kaki}</div>}
      </div>
    </Drawer>
  );
};

PanelSamping.propTypes = {
  buka: PropTypes.bool.isRequired,
  onTutup: PropTypes.func.isRequired,
  judul: PropTypes.string.isRequired,
  keterangan: PropTypes.string,
  lebar: PropTypes.number,
  kaki: PropTypes.node,
  children: PropTypes.node,
};

export default PanelSamping;
