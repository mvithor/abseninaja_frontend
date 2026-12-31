// Satu notifikasi (kartu Beranda dan panel lonceng). Menekannya menandai sudah dibaca lalu membuka tujuannya.
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { IconClipboardList, IconInfoCircle } from '@tabler/icons-react';
import { URL_WALI } from 'src/apps/wali/navWali';
import { tujuanNotifikasi } from './tujuanNotif';
import { waktuRingkas } from './dataBeranda';
import BarisLonceng from 'src/components/ui/lonceng/BarisLonceng';

const BarisNotif = ({ n, sekarang, timeZone, onBaca, onBuka, tebal = 1.8 }) => {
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
      <BarisLonceng
        ikon={<Ikon size={18} stroke={tebal} />}
        judul={n.title}
        ket={n.short}
        waktu={waktuRingkas(n.created_at, sekarang, timeZone)}
        baru={!n.read_at}
        onClick={buka}
      />
    </li>
  );
};

BarisNotif.propTypes = {
  n: PropTypes.object.isRequired, sekarang: PropTypes.number.isRequired, timeZone: PropTypes.string,
  onBaca: PropTypes.func.isRequired, onBuka: PropTypes.func, tebal: PropTypes.number,
};

export default BarisNotif;
