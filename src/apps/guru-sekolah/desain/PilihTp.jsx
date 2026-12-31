// Daftar tujuan pembelajaran: cari, dikelompokkan per bab, diketuk untuk memilih (rancangan .tg-tp dan .tg-pil).
import { useState } from 'react';
import PropTypes from 'prop-types';
import { IconCheck } from '@tabler/icons-react';
import { labelTp, saringTp } from './aturanPilih.js';
import IkonGuru from './IkonGuru';
import './komponen.css';

const PilihTp = ({ lm = [], dipilih = [], onPilih, maks = 10, mati = false }) => {
  const [kata, setKata] = useState('');
  const tampil = saringTp(lm, kata);
  const terpilih = new Set(dipilih.map((t) => t.id));
  const penuh = terpilih.size >= maks;
  return (
    <div className="ptp">
      <label className="kq ptp-cari">
        <IkonGuru nama="search" s={16} w={2} />
        <input className="inp" type="search" placeholder="Cari TP" aria-label="Cari TP" autoComplete="off" value={kata} onChange={(e) => setKata(e.target.value)} />
      </label>
      <div className="ptp-kolom">
        {tampil.map((bab) => (
          <div key={bab.id} className="ptp-bab" role="group" aria-label={bab.nama}>
            <h3>{bab.nama}</h3>
            {bab.tp.map((tp) => {
              const ya = terpilih.has(tp.id);
              return (
                <button key={tp.id} type="button" className="ptp-pil" aria-pressed={ya} disabled={mati || (!ya && penuh)} onClick={() => onPilih(tp)}>
                  <span><b>{labelTp(tp.kode)}</b>{` ${tp.rumusan}`}</span>
                  <i aria-hidden="true"><IconCheck size={16} stroke={2.6} /></i>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {tampil.length === 0 && <p className="ptp-ket" role="status">Tidak ada TP yang cocok.</p>}
      {penuh && <p className="ptp-ket">{`Paling banyak ${maks} TP.`}</p>}
    </div>
  );
};

PilihTp.propTypes = {
  lm: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.any, nama: PropTypes.string, tp: PropTypes.array })),
  dipilih: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.any })),
  onPilih: PropTypes.func.isRequired,
  maks: PropTypes.number,
  mati: PropTypes.bool,
};

export default PilihTp;
