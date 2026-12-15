// Kartu satu gelombang (rancangan pmGCard): nama, rentang tanggal, lencana status, angka pendaftar dari kuota, persen, bilah,
// dan kaki tanggal. Hitungan diterima, menunggu, dan perbaikan per gelombang tidak ada di server, jadi barisnya tidak dibuat.
// Kuota kosong tampil "-", bukan 0.
import PropTypes from 'prop-types';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/kepala-sekolah/desain/pm.css';

const RUPA_TAG = {
  selesai: { background: 'var(--kb)', color: 'var(--t7)' },
  berjalan: { background: 'var(--hadir-l)', color: 'var(--hadir-t)' },
  akan_datang: { background: 'var(--izin-l)', color: 'var(--izin-t)' },
};

const KartuGelombang = ({ g }) => (
  <section className={`kt pm-gc${g.status === 'akan_datang' ? ' off' : ''}`} aria-label={g.nama}>
    <div className="hd">
      <div>
        <h2>{g.nama}</h2>
        {g.rentang && <p className="kx-sb">{g.rentang}</p>}
      </div>
      {g.tag && <span className="ph-tg" style={RUPA_TAG[g.status]}>{g.tag}</span>}
    </div>
    <div className="bg">
      <b>{g.total ?? '-'}</b>
      <span>{g.kuota === null ? 'kuota -' : `dari ${g.kuota} kuota`}</span>
      <em>{g.persen === null ? '-' : `${g.persen}%`}</em>
    </div>
    <span
      className="pm-pb"
      role="img"
      aria-label={g.kuota === null ? `${g.nama}: ${g.total ?? '-'} pendaftar, kuota tidak diatur` : `${g.nama}: ${g.total ?? '-'} dari ${g.kuota} kuota`}
    >
      <i className="a" style={{ width: `${g.lebar}%` }} />
    </span>
    {g.kaki && <p className="ft">{g.kaki}</p>}
  </section>
);

KartuGelombang.propTypes = {
  g: PropTypes.shape({
    nama: PropTypes.string.isRequired,
    status: PropTypes.string,
    tag: PropTypes.string,
    rentang: PropTypes.string,
    total: PropTypes.number,
    kuota: PropTypes.number,
    persen: PropTypes.number,
    lebar: PropTypes.number.isRequired,
    kaki: PropTypes.string,
  }).isRequired,
};

export default KartuGelombang;
