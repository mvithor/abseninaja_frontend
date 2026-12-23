import PropTypes from 'prop-types';
import { inisial } from 'src/layouts/admin-sekolah/gayaBersama';
import { PilihAnak } from 'src/apps/wali/pantau/komponen';

/** Baris di atas isi: pemilih anak (atau identitas anak tunggal) dan keterangan di kanan. */
const BilahAnak = ({ daftar, anak, pilih, children }) => (
  <div className="kbar">
    <div>
      {daftar.length > 1 ? (
        <PilihAnak daftar={daftar.map((a) => ({ id: a.id, nama: a.nama, label: a.panggil, sub: a.kelas }))} terpilih={anak.id} onPilih={pilih} />
      ) : (
        <div className="kidone">
          <span className="avt" aria-hidden="true">{inisial(anak.nama)}</span>
          <span>
            <b>{anak.nama}</b>
            {anak.kelas && <small>{anak.kelas}</small>}
          </span>
        </div>
      )}
    </div>
    {children}
  </div>
);
BilahAnak.propTypes = { daftar: PropTypes.array.isRequired, anak: PropTypes.object.isRequired, pilih: PropTypes.func.isRequired, children: PropTypes.node };

export default BilahAnak;
