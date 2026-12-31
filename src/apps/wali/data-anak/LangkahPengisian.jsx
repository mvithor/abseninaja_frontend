import PropTypes from 'prop-types';
import { IconCheck } from '@tabler/icons-react';
import { BAGIAN, BAGIAN_KODE } from 'src/components/wali-data/waliConfig';
import { LABEL_STATUS, statusTampil } from './dataAnak';

// Panel langkah (layar lebar): status dari server, bagian yang sedang diisi disorot. Pindah bagian aman: isian yang belum
// disimpan tetap ada sebagai draf di perangkat.
const LangkahPengisian = ({ bagian, status = {}, isian, onBuka }) => (
  <div className="dast-l">
    <h2>Langkah pengisian</h2>
    <p>{BAGIAN_KODE.filter((k) => status[k] === 'lengkap').length} dari {BAGIAN_KODE.length} lengkap</p>
    <ol>
      {BAGIAN_KODE.map((k, i) => {
        const aktif = k === bagian;
        const keadaan = statusTampil(status, isian, k);
        return (
          <li key={k}>
            <button type="button" onClick={() => onBuka(k)} aria-current={aktif ? 'step' : undefined}>
              <span className={`dax-n s-${keadaan}`} aria-hidden="true">{keadaan === 'ok' ? <IconCheck size={16} stroke={3} /> : i + 1}</span>
              <span>
                <b>{BAGIAN[k].pendek}</b>
                <small>{aktif ? 'Sedang diisi' : LABEL_STATUS[keadaan]}</small>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  </div>
);

LangkahPengisian.propTypes = {
  bagian: PropTypes.string.isRequired,
  status: PropTypes.object,
  isian: PropTypes.object,
  onBuka: PropTypes.func.isRequired,
};

export default LangkahPengisian;
