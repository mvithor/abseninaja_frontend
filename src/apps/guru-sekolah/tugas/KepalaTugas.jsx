// Kepala halaman menu Tugas (rancangan .tg-kp): tautan kembali, judul dengan tag, keterangan, dan aksi.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { IconChevronLeft } from '@tabler/icons-react';

/** `kembali`: `{ ke, teks, state? }`. Tautan, bukan tombol: penahan pergi menangkapnya bila ada isian belum dikirim. */
const KepalaTugas = ({ judul, sub = '', tag = null, aksi = null, kembali = null }) => (
  <div className="tg-kp">
    {kembali && (
      <Link className="tg-back" to={kembali.ke} state={kembali.state}>
        <IconChevronLeft size={16} stroke={2} aria-hidden="true" />
        {kembali.teks}
      </Link>
    )}
    <div className="tg-kp-r">
      <div>
        <div className="tg-judul"><h1 className="ju">{judul}</h1>{tag}</div>
        {sub && <p>{sub}</p>}
      </div>
      {aksi && <div className="tg-aksi">{aksi}</div>}
    </div>
  </div>
);

KepalaTugas.propTypes = {
  judul: PropTypes.string.isRequired,
  sub: PropTypes.string,
  tag: PropTypes.node,
  aksi: PropTypes.node,
  kembali: PropTypes.shape({ ke: PropTypes.string.isRequired, teks: PropTypes.string.isRequired, state: PropTypes.object }),
};

export default KepalaTugas;
