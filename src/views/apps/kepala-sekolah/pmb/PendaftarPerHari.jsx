// Kartu "Pendaftar baru per hari" (rancangan pmDailyCard): batang per hari, hari ini ditandai, ringkasan jumlah dan rata-rata.
import PropTypes from 'prop-types';
import Kartu from 'src/apps/kepala-sekolah/desain/Kartu';
import 'src/apps/kepala-sekolah/desain/pm.css';

const PendaftarPerHari = ({ harian }) => (
  <Kartu judul="Pendaftar baru per hari" sub={`${harian.titik.length} hari terakhir.`} kelas="pm-card">
    <div className="pm-ch" role="img" aria-label={`Pendaftar baru per hari, ${harian.titik.length} hari terakhir`}>
      {harian.titik.map((t) => (
        <span key={t.tanggal} className={`c${t.hariIni ? ' on' : ''}`} title={t.teks}><i style={{ height: `${t.tinggi}%` }} /></span>
      ))}
    </div>
    <div className="pm-cx"><span>{harian.awal}</span><span>{harian.akhir}</span></div>
    <p className="pm-cs">
      <b>{harian.jumlah}</b> pendaftar baru dalam {harian.titik.length} hari, rata-rata <b>{harian.rata}</b> per hari.
    </p>
  </Kartu>
);

PendaftarPerHari.propTypes = {
  harian: PropTypes.shape({
    titik: PropTypes.arrayOf(PropTypes.shape({
      tanggal: PropTypes.string.isRequired, hariIni: PropTypes.bool, tinggi: PropTypes.number.isRequired, teks: PropTypes.string.isRequired,
    })).isRequired,
    jumlah: PropTypes.number.isRequired,
    rata: PropTypes.string.isRequired,
    awal: PropTypes.string.isRequired,
    akhir: PropTypes.string.isRequired,
  }).isRequired,
};

export default PendaftarPerHari;
