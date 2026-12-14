// "Perlu perhatian" (rancangan `pgPerhatian`): pegawai yang belum presensi. "Terlambat N kali dalam 14 hari" belum ada
// datanya dan kepala sekolah tidak mengingatkan, jadi keduanya tidak digambar.
import PropTypes from 'prop-types';
import Ikon from '../desain/Ikon.jsx';
import '../desain/ph.css';
import { inisialNama } from '../../admin-sekolah/sesi/aturan.js';

const TAMPIL = 4;

const PerluPerhatianPegawai = ({ daftar, onBuka }) => {
  const belum = daftar.filter((b) => b.status === 'BELUM_PRESENSI').sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'));
  return (
    <section className="kt ph-in pg-card">
      <div className="kx-hd"><div><h2>Perlu perhatian</h2><p className="kx-sb">Belum presensi hari ini.</p></div></div>
      {belum.length === 0 ? (
        <div className="kx-ok" style={{ padding: 12 }}><span className="ico"><Ikon nama="ok" s={22} w={2} /></span><b>Tidak ada yang perlu perhatian</b></div>
      ) : (
        <ul className="ph-ls">
          {belum.slice(0, TAMPIL).map((b) => (
            <li key={b.pegawai_id}>
              <button
                type="button" aria-label={`Riwayat ${b.nama}`} onClick={(ev) => onBuka(b, ev.currentTarget)}
                style={{ display: 'flex', gap: 12, alignItems: 'center', width: '100%', padding: '10px 0', border: 0, background: 'none', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit' }}
              >
                <span className="ph-av" aria-hidden="true">{inisialNama(b.nama)}</span>
                <span className="ph-nm"><b>{b.nama}</b><small>Belum presensi</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {belum.length > TAMPIL && <p className="kx-fo">{`Dan ${belum.length - TAMPIL} pegawai lain.`}</p>}
    </section>
  );
};

PerluPerhatianPegawai.propTypes = { daftar: PropTypes.array.isRequired, onBuka: PropTypes.func.isRequired };

export default PerluPerhatianPegawai;
