// Daftar tahun ajaran untuk Admin Sekolah (menu Tahun Ajaran); di layar sempit jadi daftar kartu.
import PropTypes from 'prop-types';
import { TombolIkon } from '../../data-sekolah/bagian.jsx';
import { teksKunci } from '../../kalender-waktu/aturan.js';

const TahunAjaranTable = ({ tahun, handleEdit }) => (
  <table className="ds-tb ds-kls">
    <thead>
      <tr>
        <th scope="col">Tahun ajaran</th>
        <th scope="col">Status</th>
        <th scope="col">Penguncian</th>
        <th scope="col">Aksi</th>
      </tr>
    </thead>
    <tbody>
      {tahun.map((t) => (
        <tr key={t.id}>
          <td className="c-nm"><b>{t.tahun_ajaran || '-'}</b></td>
          <td className="c-ak">{t.is_aktif ? 'Aktif' : 'Nonaktif'}</td>
          <td className="c-lb">{teksKunci(t.is_locked)}</td>
          <td className="c-rk"><span>{`Penguncian: ${teksKunci(t.is_locked).toLowerCase()}`}</span></td>
          <td className="c-aksi">
            <div className="ds-aksi">
              <TombolIkon nama="revisi" label={`Ubah tahun ajaran ${t.tahun_ajaran}`} onClick={() => handleEdit(t.id)} />
            </div>
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);

TahunAjaranTable.propTypes = {
  tahun: PropTypes.array.isRequired,
  handleEdit: PropTypes.func.isRequired,
};

export default TahunAjaranTable;
