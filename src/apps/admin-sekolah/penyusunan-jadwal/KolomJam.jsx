// Jam pelajaran per hari (rancangan "jam"): satu kolom per hari; layar sempit satu hari per tab.
import { useState } from 'react';
import PropTypes from 'prop-types';
import Ikon from '../../../components/ui/Ikon.jsx';
import { KBM } from './susun.js';

/** Tab hari yang juga dipakai daftar jadwal di ponsel. */
export const TabHari = ({ hari, aktif, onPilih }) => (
  <div className={hari.length > 5 ? 'js-hr banyak' : 'js-hr'} role="tablist" aria-label="Hari" style={{ '--n': hari.length }}>
    {hari.map((h, i) => (
      <button type="button" key={h.id} role="tab" aria-selected={i === aktif} aria-label={h.nama} onClick={() => onPilih(i)}>
        <span className="p">{h.nama}</span>
        <span className="s">{h.nama.slice(0, 3)}</span>
      </button>
    ))}
  </div>
);
TabHari.propTypes = { hari: PropTypes.array.isRequired, aktif: PropTypes.number.isRequired, onPilih: PropTypes.func.isRequired };

const KolomJam = ({ hari, onUbah, onTambah }) => {
  const [tab, setTab] = useState(0);
  const aktif = tab < hari.length ? tab : 0;
  return (
    <>
      <TabHari hari={hari} aktif={aktif} onPilih={setTab} />
      <div className={hari.length > 5 ? 'js-jm banyak' : 'js-jm'} style={{ '--n': hari.length }}>
        {hari.map((h, i) => (
          <section className={i === aktif ? 'js-jk on' : 'js-jk'} key={h.id} aria-label={h.nama}>
            <header>
              <h3>{h.nama}</h3>
              <span>{`${h.jam.filter((w) => w.jenis === KBM).length} jam KBM`}</span>
            </header>
            {h.jam.map((w) => (
              <button
                type="button" key={w.id} className={w.jenis === KBM ? 'js-w' : 'js-w non'} onClick={() => onUbah(w.id)}
                aria-label={`Ubah jam ${h.nama} ${w.mulai} sampai ${w.selesai}, ${w.jenis}`}
              >
                <b>{`${w.mulai} - ${w.selesai}`}</b>
                <span>{w.jenis}</span>
              </button>
            ))}
            <button type="button" className="js-w tambah" onClick={() => onTambah(String(h.id))}>
              <Ikon nama="tambah" s={16} w={2} />
              Tambah jam
            </button>
          </section>
        ))}
      </div>
    </>
  );
};

KolomJam.propTypes = { hari: PropTypes.array.isRequired, onUbah: PropTypes.func.isRequired, onTambah: PropTypes.func.isRequired };

export default KolomJam;
