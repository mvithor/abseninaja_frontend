// Belum ada jadwal pelajaran, untuk Waka: tanpa membaca sumber penyiapan admin. Tautan ke Jadwal Pelajaran hanya bila
// layarnya sudah dibuka di portal Waka.
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { IconCalendar } from '@tabler/icons-react';
import BlokKosong from '../../admin-sekolah/sesi/daftar/BlokKosong.jsx';

const PanduanJadwalWaka = ({ tautanJadwal = null }) => (
  <section className="sx-card">
    <BlokKosong
      ikon={IconCalendar}
      judul="Belum ada jadwal pelajaran"
      teks="Sesi mengajar dibuat otomatis dari jadwal pelajaran semester aktif."
      aksi={tautanJadwal && <Link className="sx-btn" to={tautanJadwal}>Buka jadwal pelajaran</Link>}
    />
  </section>
);

PanduanJadwalWaka.propTypes = { tautanJadwal: PropTypes.string };

export default PanduanJadwalWaka;
