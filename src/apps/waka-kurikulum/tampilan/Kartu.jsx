// Kartu rancangan (.kt) dengan kepala (.wkh): judul, keterangan, aksi di kanan, dan tombol keterangan sumber di pojok.
import { useId } from 'react';
import PropTypes from 'prop-types';
import IkonWaka from './IkonWaka.jsx';
import KeteranganSumber from './KeteranganSumber.jsx';

/** Tautan di kepala kartu (.wln): "Semua" dan sejenisnya. */
export const TautanKartu = ({ onClick, children }) => (
  <button type="button" className="wln" onClick={onClick}>
    {children}
    <IkonWaka nama="panah" s={16} />
  </button>
);
TautanKartu.propTypes = { onClick: PropTypes.func.isRequired, children: PropTypes.node.isRequired };

/**
 * `judul` kosong = kartu tanpa kepala. `info`: `{ teks, sumber, diperbarui }` (judulnya judul kartu, atau `info.judul`).
 * `kelas`: kelas tambahan dari gaya halaman.
 */
const Kartu = ({ judul, sub, aksi, info, kelas = '', children, ...lain }) => {
  const id = useId();
  return (
    <section
      {...lain}
      className={['kt', info && 'has-inf', kelas].filter(Boolean).join(' ')}
      aria-labelledby={judul ? id : undefined}
    >
      {info && <KeteranganSumber judul={judul} {...info} />}
      {judul && (
        <div className="wkh">
          <div>
            <h2 id={id}>{judul}</h2>
            {sub && <p>{sub}</p>}
          </div>
          {aksi}
        </div>
      )}
      {children}
    </section>
  );
};

Kartu.propTypes = {
  judul: PropTypes.string,
  sub: PropTypes.node,
  aksi: PropTypes.node,
  info: PropTypes.shape({
    judul: PropTypes.string, teks: PropTypes.string.isRequired, sumber: PropTypes.string, diperbarui: PropTypes.string,
  }),
  kelas: PropTypes.string,
  children: PropTypes.node,
};

export default Kartu;
