// Satu paket perangkat ajar (rancangan gaRowP): per semester, mapel, dan kelas, dengan daftar dokumen yang dapat dibuka.
// Tombol "Unduh semua (ZIP)" dan kotak centang belum ada di backend, jadi tidak dipasang.
import { useState } from 'react';
import PropTypes from 'prop-types';
import IkonGuru, { TiGuru } from '../desain/IkonGuru';
import { ringkasPaket } from './arsipGuru';

const BarisPaket = ({ paket, jumlahJenis }) => {
  const [buka, setBuka] = useState(false);
  const idSub = `sub-${paket.kunci}`;
  return (
    <li className={`ga-lr pk${buka ? ' open' : ''}`}>
      <TiGuru nama="doc" />
      <span className="tx"><b>{paket.judul}</b><small>{ringkasPaket(paket, jumlahJenis)}</small></span>
      <span className="ga-ac">
        <button
          type="button"
          className="ib"
          aria-expanded={buka}
          aria-controls={idSub}
          title={buka ? 'Sembunyikan dokumen' : 'Lihat dokumen'}
          aria-label={`${buka ? 'Sembunyikan' : 'Lihat'} dokumen perangkat ajar ${paket.siapa}`}
          onClick={() => setBuka((b) => !b)}
        >
          <IkonGuru nama="cd" s={20} w={2} />
        </button>
      </span>
      {buka && (
        <ul className="ga-sub" id={idSub}>
          {paket.dokumen.map((d) => (
            <li key={d.dokumen_id}><span className="nm">{d.jenis}</span></li>
          ))}
        </ul>
      )}
    </li>
  );
};

BarisPaket.propTypes = {
  paket: PropTypes.shape({
    kunci: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, siapa: PropTypes.string.isRequired,
    jumlahWord: PropTypes.number.isRequired, dokumen: PropTypes.array.isRequired,
  }).isRequired,
  jumlahJenis: PropTypes.number,
};

export default BarisPaket;
