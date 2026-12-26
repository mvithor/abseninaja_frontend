// Baris bertanggal khusus (data lama) di bawah kartu hari (rancangan .hr-tb); di layar sempit jadi daftar kartu.
import PropTypes from 'prop-types';
import { TombolIkon } from '../../data-sekolah/bagian.jsx';
import { tanggalPanjang } from '../../kalender-waktu/aturan.js';
import { tanggalLamaKeYMD } from '../aturanHari.js';

const HariTable = ({ hari, bacaSaja = false, handleEdit, handleDelete }) => (
  <table className="ds-tb ds-kls">
    <thead>
      <tr>
        <th scope="col">Tanggal</th>
        <th scope="col">Hari</th>
        <th scope="col">Kategori</th>
        <th scope="col">Keterangan</th>
        {!bacaSaja && <th scope="col">Tipe</th>}
        {!bacaSaja && <th scope="col">Status</th>}
        {!bacaSaja && <th scope="col">Aksi</th>}
      </tr>
    </thead>
    <tbody>
      {hari.map((h) => {
        const tanggal = tanggalPanjang(tanggalLamaKeYMD(h.tanggal_khusus)) || '-';
        const keterangan = h.deskripsi_hari || 'Tanpa keterangan';
        const status = h.is_aktif ? 'Aktif' : 'Nonaktif';
        return (
          <tr key={h.id}>
            <td className="c-nm"><b>{tanggal}</b></td>
            <td className="c-lb">{h.nama_hari}</td>
            <td className="c-ak">{h.kategori_hari || '-'}</td>
            <td className="c-lb">{keterangan}</td>
            {!bacaSaja && <td className="c-lb">{h.tipe_hari || '-'}</td>}
            {!bacaSaja && <td className="c-lb">{status}</td>}
            <td className="c-rk">
              <span>{`${h.nama_hari}, ${keterangan}`}</span>
              {!bacaSaja && <span>{`${h.tipe_hari || '-'}, ${status}`}</span>}
            </td>
            {!bacaSaja && (
              <td className="c-aksi">
                <div className="ds-aksi">
                  <TombolIkon nama="revisi" label={`Ubah hari ${tanggal}`} onClick={() => handleEdit(h.id)} />
                  <TombolIkon nama="hapus" bahaya label={`Hapus hari ${tanggal}`} onClick={() => handleDelete(h.id)} />
                </div>
              </td>
            )}
          </tr>
        );
      })}
    </tbody>
  </table>
);

HariTable.propTypes = {
  hari: PropTypes.array.isRequired,
  bacaSaja: PropTypes.bool,
  handleEdit: PropTypes.func.isRequired,
  handleDelete: PropTypes.func.isRequired,
};

export default HariTable;
