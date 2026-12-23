// Daftar gagal dimuat (tanpa data), dan spanduk bila penyegaran gagal selagi data lama masih tampil.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { IconAlertTriangle, IconCalendar, IconRefresh } from '@tabler/icons-react';
import { RUTE_SEMESTER_AJARAN, keteranganSemesterKosong } from '../../../../utils/semesterKosong.js';
import { bentukGalat } from '../bentuk.js';
import { usePortalSesi } from '../konteksPortal.js';
import BlokKosong from './BlokKosong.jsx';

function judulGagal(galat) {
  if (galat.tanpaSemester) return 'Semester aktif belum diatur';
  if (galat.belumTersedia) return 'Sesi mengajar belum tersedia';
  return 'Sesi mengajar belum bisa dimuat';
}

export const KeadaanGagal = ({ galat, onUlang, bukanHariIni, onUbahTanggal }) => {
  const { hanyaBaca = false } = usePortalSesi();
  let aksi = null;
  if (galat.tanpaSemester) {
    aksi = hanyaBaca ? null : <Link className="sx-btn" to={RUTE_SEMESTER_AJARAN}>Atur semester</Link>;
  } else if (galat.bisaUlang) {
    aksi = (
      <button type="button" className="sx-btn sx-pri" onClick={onUlang}>
        <IconRefresh size={18} stroke={1.6} aria-hidden="true" />Coba lagi
      </button>
    );
  } else if (bukanHariIni && !galat.belumTersedia) {
    aksi = <button type="button" className="sx-btn" onClick={() => onUbahTanggal(null)}>Kembali ke hari ini</button>;
  }
  return (
    <section className="sx-card">
      <BlokKosong
        galat
        ikon={galat.tanpaSemester ? IconCalendar : IconAlertTriangle}
        judul={judulGagal(galat)}
        teks={galat.tanpaSemester ? keteranganSemesterKosong(hanyaBaca ? 'kepala-sekolah' : 'admin') : galat.pesan}
        aksi={aksi}
      />
    </section>
  );
};

KeadaanGagal.propTypes = {
  galat: bentukGalat.isRequired,
  onUlang: PropTypes.func.isRequired,
  bukanHariIni: PropTypes.bool.isRequired,
  onUbahTanggal: PropTypes.func.isRequired,
};

export const PeringatanSegar = ({ galat, onUlang }) => (
  <div className="sx-bn sx-pn" role="alert">
    <IconAlertTriangle size={18} stroke={1.6} aria-hidden="true" />
    <span><b>Data belum diperbarui.</b> {galat.pesan}</span>
    {galat.bisaUlang && <button type="button" className="sx-lk" onClick={onUlang}>Coba lagi</button>}
  </div>
);

PeringatanSegar.propTypes = { galat: bentukGalat.isRequired, onUlang: PropTypes.func.isRequired };
