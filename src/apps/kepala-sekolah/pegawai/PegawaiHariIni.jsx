// "Pegawai hari ini" (rancangan `pgIns`): satu petak satu pegawai per kategori; petak membuka riwayatnya.
import PropTypes from 'prop-types';
import Ikon from '../desain/Ikon.jsx';
import '../desain/pg.css';
import '../desain/ph.css';
import { LABEL_TANPA_PULANG, adalahTanpaPulang, labelStatusBaris } from '../../presensi-pegawai/aturanPresensi.js';
import { RUPA_STATUS, hitungPegawai, susunPetak } from './aturanPegawai.js';

const PegawaiHariIni = ({ daftar, onBuka }) => (
  <section className="kt ph-in pg-card pg-span">
    <div className="kx-hd">
      <div><h2>Pegawai hari ini</h2><p className="kx-sb">Satu petak satu pegawai, dikelompokkan menurut kategori. Arahkan untuk melihat namanya.</p></div>
    </div>
    <div className="pg-wf">
      <div className="gr">
        {susunPetak(daftar).map((g) => (
          <div className="g" key={g.kategori}>
            <small>{g.kategori}</small>
            <span className="us">
              {g.anggota.map((b) => {
                const nama = `${b.nama}: ${labelStatusBaris(b)}${adalahTanpaPulang(b) ? `. ${LABEL_TANPA_PULANG}` : ''}`;
                return (
                  <button
                    type="button" key={b.pegawai_id} className={`u ${RUPA_STATUS[b.status]?.kelas ?? 'libur'}`} title={nama} aria-label={nama}
                    onClick={(e) => onBuka(b, e.currentTarget)}
                  />
                );
              })}
            </span>
          </div>
        ))}
      </div>
      <ul className="lg">
        {hitungPegawai(daftar).map((s) => (
          <li key={s.kunci}>
            <span className="ic" style={s.kunci === 'LIBUR' ? undefined : { color: `var(--${RUPA_STATUS[s.kunci].nada}-t)` }}><Ikon nama={RUPA_STATUS[s.kunci].ikon} s={16} w={2} /></span>
            <span className="l">{s.label}</span>
            <b>{s.jumlah}</b>
            <small>{`${s.persen}%`}</small>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

PegawaiHariIni.propTypes = { daftar: PropTypes.array.isRequired, onBuka: PropTypes.func.isRequired };

export default PegawaiHariIni;
