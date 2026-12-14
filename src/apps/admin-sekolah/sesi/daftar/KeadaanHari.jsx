// Hari tanpa daftar: libur, tanpa sesi, atau belum ada jadwal (`meta.keadaan`).
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { IconCalendar, IconSun } from '@tabler/icons-react';
import { RUTE } from '../../dasbor/aturan/tujuan.js';
import { bentukMeta } from '../bentuk.js';
import { usePortalSesi } from '../konteksPortal.js';
import { teksLibur, teksTanpaSesi } from './aturanDaftar.js';
import BlokKosong from './BlokKosong.jsx';
import PanduanJadwal from './PanduanJadwal.jsx';
import PanduanJadwalBaca from './PanduanJadwalBaca.jsx';

const KeadaanHari = ({ meta, tanggal, hariIni, onUbahTanggal }) => {
  const { hanyaBaca = false } = usePortalSesi();
  if (meta.keadaan === 'belum_ada_jadwal') return hanyaBaca ? <PanduanJadwalBaca /> : <PanduanJadwal />;
  const libur = meta.keadaan === 'libur';
  let aksi = hanyaBaca ? null : <Link className="sx-btn" to={RUTE.jadwal}>Lihat jadwal pelajaran</Link>;
  if (libur) {
    aksi = tanggal === hariIni
      ? null
      : <button type="button" className="sx-btn" onClick={() => onUbahTanggal(null)}>Kembali ke hari ini</button>;
  }
  return (
    <section className="sx-card">
      <BlokKosong
        ikon={libur ? IconSun : IconCalendar}
        judul={libur ? 'Hari libur, tidak ada sesi' : 'Tidak ada sesi pada tanggal ini'}
        teks={libur ? teksLibur(meta, tanggal) : teksTanpaSesi(tanggal)}
        aksi={aksi}
      />
    </section>
  );
};

KeadaanHari.propTypes = {
  meta: bentukMeta.isRequired,
  tanggal: PropTypes.string.isRequired,
  hariIni: PropTypes.string.isRequired,
  onUbahTanggal: PropTypes.func.isRequired,
};

export default KeadaanHari;
