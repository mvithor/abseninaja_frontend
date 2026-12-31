// Tabel kelas rancangan (.kls-tb); di lebar sempit tiap baris menjadi kartu. Admin Sekolah mendapat kolom Aksi.
import PropTypes from 'prop-types';
import { muridKelas, namaWali, teksAngka } from '../../data-sekolah/aturan.js';
import { BelumAda, NamaGelar, TombolIkon } from '../../data-sekolah/bagian.jsx';

const MATA = 'M10 12a2 2 0 1 0 4 0a2 2 0 0 0-4 0M21 12c-2.4 4-5.4 6-9 6s-6.6-2-9-6c2.4-4 5.4-6 9-6s6.600 2 9 6';

const Wali = ({ peta, kelas }) => {
  const nama = namaWali(peta, kelas);
  if (nama === null) return '-';
  return nama ? <NamaGelar nama={nama} /> : <BelumAda />;
};
Wali.propTypes = { peta: PropTypes.instanceOf(Map), kelas: PropTypes.object.isRequired };

const KelasTable = ({
  kelas, peta = null, tampilJurusan = false, bacaSaja = false, onJadwal, onDetail, onEdit, onLulus, onHapus,
}) => (
  <table className="ds-tb ds-kls">
    <thead>
      <tr>
        <th scope="col">Kelas</th>
        {tampilJurusan && <th scope="col">Jurusan</th>}
        <th scope="col">Wali kelas</th>
        <th scope="col">Jumlah murid</th>
        {onJadwal && <th scope="col">Jadwal</th>}
        {!bacaSaja && <th scope="col">Aksi</th>}
      </tr>
    </thead>
    <tbody>
      {kelas.map((k) => {
        const murid = teksAngka(muridKelas(k));
        const jurusan = k.Jurusan?.nama ?? '-';
        return (
          <tr key={k.id}>
            <td className="c-nm"><b>{k.nama_kelas}</b></td>
            {tampilJurusan && <td>{jurusan}</td>}
            <td><Wali peta={peta} kelas={k} /></td>
            <td>{murid}</td>
            {onJadwal && (
              <td className="c-ak">
                <button type="button" className="dabt lunak ds-kecil" aria-label={`Lihat jadwal ${k.nama_kelas}`} onClick={() => onJadwal(k.id)}>
                  Lihat jadwal
                </button>
              </td>
            )}
            {!bacaSaja && (
              <td className="c-aksi">
                <div className="ds-aksi">
                  <TombolIkon d={MATA} label={`Detail ${k.nama_kelas}`} onClick={() => onDetail(k.id)} />
                  <TombolIkon nama="revisi" label={`Ubah ${k.nama_kelas}`} onClick={() => onEdit(k.id)} />
                  <TombolIkon
                    nama="cakup"
                    label={k.jumlah_siswa === 0 ? `Tidak ada murid di ${k.nama_kelas} untuk diluluskan` : `Tandai lulus ${k.nama_kelas}`}
                    disabled={k.jumlah_siswa === 0}
                    onClick={() => onLulus(k.id, k.nama_kelas)}
                  />
                  <TombolIkon nama="hapus" bahaya label={`Hapus ${k.nama_kelas}`} onClick={() => onHapus(k.id)} />
                </div>
                {k.jumlah_siswa === 0 && <small className="ds-sebab">Tidak ada murid untuk diluluskan</small>}
              </td>
            )}
            <td className="c-rk">
              <span>{tampilJurusan ? `${jurusan}, ${murid} murid` : `${murid} murid`}</span>
              <span>Wali kelas: <Wali peta={peta} kelas={k} /></span>
            </td>
          </tr>
        );
      })}
    </tbody>
  </table>
);

KelasTable.propTypes = {
  kelas: PropTypes.array.isRequired,
  peta: PropTypes.instanceOf(Map),
  tampilJurusan: PropTypes.bool,
  bacaSaja: PropTypes.bool,
  onJadwal: PropTypes.func,
  onDetail: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  onLulus: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
};

export default KelasTable;
