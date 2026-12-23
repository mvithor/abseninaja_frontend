// Satu notifikasi (kartu Beranda dan panel lonceng). Menekannya menandai sudah dibaca lalu membuka tujuannya.
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { IconClipboardList, IconInfoCircle } from '@tabler/icons-react';
import { URL_WALI } from 'src/apps/wali/navWali';
import { tujuanNotifikasi } from './tujuanNotif';
import { waktuRingkas } from './dataBeranda';

const BarisNotif = ({ n, sekarang, timeZone, onBaca, onBuka }) => {
  const navigate = useNavigate();
  const Ikon = n.type === 'TASK' ? IconClipboardList : IconInfoCircle;
  const buka = () => {
    if (!n.read_at) onBaca(n.id);
    onBuka?.();
    // Tanpa tujuan yang dikenal: isi lengkapnya ada di halaman notifikasi.
    navigate(tujuanNotifikasi(n) || `${URL_WALI}/notifikasi`);
  };
  return (
    <li>
      <button type="button" className={`row${n.read_at ? '' : ' unread'}`} onClick={buka}>
        <span className="ico" aria-hidden="true"><Ikon size={18} stroke={1.8} /></span>
        <span className="tx">
          <span className="tt">{n.title}{!n.read_at && <span className="vh"> (belum dibaca)</span>}</span>
          <span className="mt">
            {n.short && <span>{n.short}</span>}
            <span>{waktuRingkas(n.created_at, sekarang, timeZone)}</span>
          </span>
        </span>
      </button>
    </li>
  );
};

BarisNotif.propTypes = {
  n: PropTypes.object.isRequired, sekarang: PropTypes.number.isRequired, timeZone: PropTypes.string,
  onBaca: PropTypes.func.isRequired, onBuka: PropTypes.func,
};

export default BarisNotif;
