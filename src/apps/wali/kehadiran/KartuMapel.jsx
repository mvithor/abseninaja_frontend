import PropTypes from 'prop-types';
import { NAMA_BULAN } from 'src/components/wali-mobile/mobileConfig';
import Info from 'src/apps/wali/dasbor/Info';
import { KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { ringkasMapel } from './dataKehadiran';
import { PENJELASAN } from './penjelasan';

const Daftar = ({ data, anak }) => {
  // Server yang belum mendukung pilih anak menjawab data anak pertama: jangan tampilkan sebagai milik anak ini.
  if (data?.siswa && data.siswa.id !== anak.id) {
    return <p className="catatan">{`Rincian per mata pelajaran untuk ${anak.panggil} belum bisa ditampilkan.`}</p>;
  }
  const mapel = ringkasMapel(data);
  if (!mapel.length) return <p className="catatan">Belum ada absensi mata pelajaran pada bulan ini.</p>;
  return (
    <ul className="mpl">
      {mapel.map((m, i) => (
        <li key={m.mapel}>
          <div className="mp-n">
            <b>{m.mapel}</b>
            {i === 0 && m.persen < 100 && <span className="tg" style={{ marginLeft: 8 }}>Terendah</span>}
          </div>
          <div className="mp-v">
            <span>{`${m.hadir} dari ${m.total} pertemuan`}</span>
            <b>{`${m.persen}%`}</b>
          </div>
          <div className="pg" aria-hidden="true"><i style={{ width: `${m.persen}%` }} /></div>
        </li>
      ))}
    </ul>
  );
};
Daftar.propTypes = { data: PropTypes.object, anak: PropTypes.object.isRequired };

const KartuMapel = ({ query, bulan, anak }) => (
  <section className="kt has-inf" aria-labelledby="h-mp">
    <Info {...PENJELASAN.mapel} />
    <div className="kt-h">
      <div>
        <h2 id="h-mp">Kehadiran per mata pelajaran</h2>
        <div className="ket">{`${NAMA_BULAN[bulan.month - 1]} ${bulan.year}, dari yang paling rendah`}</div>
      </div>
    </div>
    <KeadaanPantau query={query} tinggi={220}>
      {(data) => <Daftar data={data} anak={anak} />}
    </KeadaanPantau>
  </section>
);
KartuMapel.propTypes = { query: PropTypes.object.isRequired, bulan: PropTypes.object.isRequired, anak: PropTypes.object.isRequired };

export default KartuMapel;
