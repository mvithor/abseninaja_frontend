// Semester per tahun ajaran (rancangan .thn-tb); di layar sempit jadi daftar kartu. Admin Sekolah: ubah, isi tanggal, dan
// salin. Portal Waka (`hanyaPratinjau`): hanya tombol pratinjau salin, `handleEdit` tidak diberikan.
import PropTypes from 'prop-types';
import { TombolIkon } from '../../data-sekolah/bagian.jsx';
import { namaSemester, periodeSemester, statusSemester, teksKunci } from '../../kalender-waktu/aturan.js';
import { bolehSalinKe } from '../salin/salinSemester.js';
import { statusBarisSemester } from './barisSemester.js';

const SemesterAjaranTable = ({
  kelompok, hariIni, handleEdit, handleSalin, adaSemesterLain = false, hanyaPratinjau = false,
}) => (
  <table className="ds-tb thn-tb">
    <thead>
      <tr>
        <th scope="col">Semester</th>
        <th scope="col">Periode</th>
        <th scope="col">Status</th>
        <th scope="col">Penguncian</th>
        <th scope="col">Aksi</th>
      </tr>
    </thead>
    {kelompok.map((tahun) => (
      <tbody key={tahun.id}>
        <tr className="thn-grup">
          <th scope="rowgroup" colSpan={5}>
            <b>{`Tahun ajaran ${tahun.tahun_ajaran ?? '-'}`}</b>
            <span>{`${tahun.is_aktif ? 'Aktif' : 'Nonaktif'}, ${teksKunci(tahun.is_locked).toLowerCase()}`}</span>
          </th>
        </tr>
        {tahun.semester.length === 0 && (
          <tr><td className="c-nm thn-tanpa" colSpan={5}>Belum ada semester</td></tr>
        )}
        {tahun.semester.map((item) => {
          const status = statusBarisSemester(item);
          const periode = periodeSemester(item);
          const nama = `${namaSemester(item.semester)} ${tahun.tahun_ajaran ?? ''}`.trim();
          const kunci = teksKunci(status.terkunci);
          const bolehSalin = bolehSalinKe(item);
          const isiTanggal = periode.perluDiisi && handleEdit && (
            <button type="button" className="dabt lunak ds-kecil thn-isi" onClick={() => handleEdit(item.id)}>Isi tanggal</button>
          );
          const tombolSalin = bolehSalin && (
            <button
              type="button"
              className="dabt lunak"
              aria-label={hanyaPratinjau ? `Pratinjau salin ke semester ${nama}` : `Salin dari semester lain ke ${nama}`}
              title={adaSemesterLain ? undefined : 'Belum ada semester lain untuk disalin'}
              disabled={!adaSemesterLain}
              onClick={() => handleSalin(item.id)}
            >
              {hanyaPratinjau ? 'Pratinjau salin' : 'Salin semester'}
            </button>
          );
          return (
            <tr key={item.id}>
              <td className="c-nm"><b>{namaSemester(item.semester)}</b></td>
              <td className="c-lb">{periode.teks}{isiTanggal}</td>
              <td className="c-ak">{statusSemester(item, hariIni)}</td>
              <td className="c-lb">{kunci}</td>
              <td className="c-rk">
                <span>{periode.teks}</span>
                <span>{`Penguncian: ${kunci.toLowerCase()}`}</span>
                {isiTanggal}
              </td>
              <td className={handleEdit || bolehSalin ? 'c-btn' : 'c-btn thn-tanpa'}>
                {handleEdit || bolehSalin ? (
                  <div className="thn-aksi">
                    {tombolSalin}
                    {handleEdit && <TombolIkon nama="revisi" label={`Ubah semester ${nama}`} onClick={() => handleEdit(item.id)} />}
                  </div>
                ) : 'Tidak tersedia'}
              </td>
            </tr>
          );
        })}
      </tbody>
    ))}
  </table>
);

SemesterAjaranTable.propTypes = {
  /** Dari `susunAjaran`. */
  kelompok: PropTypes.array.isRequired,
  hariIni: PropTypes.string.isRequired,
  handleEdit: PropTypes.func,
  handleSalin: PropTypes.func.isRequired,
  adaSemesterLain: PropTypes.bool,
  hanyaPratinjau: PropTypes.bool,
};

export default SemesterAjaranTable;
