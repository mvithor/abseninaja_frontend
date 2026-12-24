// Kepala halaman rancangan (.kepala), di dalam `.ui` (lihat Bingkai): tombol kembali opsional, judul, baris keterangan bertitik tengah, dan kendali di kanan
// (pemilih semester, tombol tambah, unduh).
import { Fragment } from 'react';
import PropTypes from 'prop-types';
import Ikon from './Ikon.jsx';

/** `sub`: larik potongan keterangan; potongan kosong dilewati. `kembali`: `{ label, onClick }`. */
const KepalaHalaman = ({ judul, sub = [], kembali, children }) => {
  const potongan = sub.filter(Boolean);
  return (
    <div className="kepala">
      <div>
        {kembali && (
          <button type="button" className="kmbali" onClick={kembali.onClick}>
            <Ikon nama="kiri" />
            {kembali.label}
          </button>
        )}
        <h1 className="ju" tabIndex={-1}>{judul}</h1>
        {potongan.length > 0 && (
          <div className="sub">
            {potongan.map((isi, i) => (
              <Fragment key={i}>
                {i > 0 && <span aria-hidden="true">·</span>}
                <span>{isi}</span>
              </Fragment>
            ))}
          </div>
        )}
      </div>
      {children && <div className="kpl-kanan">{children}</div>}
    </div>
  );
};

KepalaHalaman.propTypes = {
  judul: PropTypes.string.isRequired,
  sub: PropTypes.arrayOf(PropTypes.node),
  kembali: PropTypes.shape({ label: PropTypes.string.isRequired, onClick: PropTypes.func.isRequired }),
  children: PropTypes.node,
};

export default KepalaHalaman;
