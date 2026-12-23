import PropTypes from 'prop-types';
import AnakTunggal from 'src/apps/wali/pantau/AnakTunggal';
import { PilihAnak } from 'src/apps/wali/pantau/komponen';

/** Baris di atas isi: pemilih anak (atau identitas anak tunggal) dan keterangan di kanan. */
const BilahAnak = ({ daftar, anak, pilih, children }) => (
  <div className="kbar">
    <div className={daftar.length > 1 ? 'pilih' : undefined}>
      {daftar.length > 1 ? (
        <PilihAnak daftar={daftar.map((a) => ({ id: a.id, nama: a.nama, label: a.panggil, sub: a.kelas }))} terpilih={anak.id} onPilih={pilih} />
      ) : (
        <AnakTunggal id={anak.id} nama={anak.nama} kelas={anak.kelas} />
      )}
    </div>
    {children}
  </div>
);
BilahAnak.propTypes = { daftar: PropTypes.array.isRequired, anak: PropTypes.object.isRequired, pilih: PropTypes.func.isRequired, children: PropTypes.node };

export default BilahAnak;
