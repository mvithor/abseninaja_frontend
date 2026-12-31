import PropTypes from 'prop-types';
import { Button } from '@mui/material';
import DialogDasbor from '../../admin-sekolah/dasbor/umum/DialogDasbor.jsx';
import { useToken } from './tokenBk';

/**
 * Dialog portal BK (rancangan .dlg): cangkang dialog desain yang sudah ada (lembar bawah di 720px,
 * tombol utama di atas) ditambah tombol Batal bergaris.
 *
 * `utama` memakai `<Button variant="contained">` atau `variant="outlined"`. Butuh tema admin, jadi
 * hanya untuk rute yang lolos `pakaiIsiDesainBk` (src/theme/admin/rute.js).
 */
const DialogBk = ({ teksBatal = 'Batal', tanpaBatal = false, onClose, sibuk = false, ...lainnya }) => {
  const t = useToken();
  return (
    <DialogDasbor
      {...lainnya}
      onClose={onClose}
      sibuk={sibuk}
      batal={tanpaBatal ? undefined : (
        <Button
          variant="text"
          onClick={onClose}
          disabled={sibuk}
          sx={{ '&&&.MuiButton-root': { border: `1px solid ${t.garis}`, background: t.kertas, '&:hover': { background: t.kabut } } }}
        >
          {teksBatal}
        </Button>
      )}
    />
  );
};

DialogBk.propTypes = {
  teksBatal: PropTypes.string,
  tanpaBatal: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  sibuk: PropTypes.bool,
};

export default DialogBk;
