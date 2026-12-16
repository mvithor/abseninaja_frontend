// Kartu dasbor guru menurut rancangan (gCard): ikon, judul, subjudul, dan aksi di kepala kartu.
import PropTypes from 'prop-types';
import { TiGuru } from './IkonGuru';

const KartuGuru = ({ id, judul, sub, ikon, ekstra, kelas = '', children }) => (
  <section className={`kt gr-card ${kelas}`.trim()} id={id}>
    <div className="kx-hd">
      <div className="gr-hl">
        {ikon && <TiGuru nama={ikon} />}
        <div>
          <h2>{judul}</h2>
          {sub && <p className="kx-sb">{sub}</p>}
        </div>
      </div>
      {ekstra}
    </div>
    {children}
  </section>
);

KartuGuru.propTypes = {
  id: PropTypes.string, judul: PropTypes.string.isRequired, sub: PropTypes.string, ikon: PropTypes.string, ekstra: PropTypes.node,
  kelas: PropTypes.string, children: PropTypes.node,
};

export default KartuGuru;
