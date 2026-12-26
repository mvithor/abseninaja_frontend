// Tabel izin rancangan (.ip-tb): ketuk baris atau nama untuk rincian; di lebar sempit tiap baris menjadi kartu.
import PropTypes from 'prop-types';
import { KeadaanGagal } from '../../../../components/ui/Keadaan.jsx';
import { Inisial, NamaGelar } from '../../data-sekolah/bagian.jsx';
import { teksHari, teksLama, teksRentang } from '../aturanIzin.js';

export const StatusIzin = ({ status }) => <span className={`ds-st ${String(status).toLowerCase()}`}>{status}</span>;
StatusIzin.propTypes = { status: PropTypes.string.isRequired };

const PerizinanPegawaiTable = ({ perizinan, hariIni, galat, onUlang, bacaSaja = false, onRinci, onTinjau }) => (galat ? (
  <KeadaanGagal judul="Daftar izin gagal dimuat" pesan={galat} onUlang={onUlang} />
) : (
  <table className="ds-tb ds-izin">
    <thead>
      <tr>
        <th scope="col">Nama</th>
        <th scope="col">Jabatan</th>
        <th scope="col">Jenis izin</th>
        <th scope="col">Tanggal</th>
        <th scope="col">Lama</th>
        <th scope="col">Diajukan</th>
        <th scope="col">Status</th>
        {!bacaSaja && <th scope="col">Aksi</th>}
      </tr>
    </thead>
    <tbody>
      {perizinan.map((p) => (
        <tr key={p.id} onClick={() => onRinci(p)}>
          <td className="c-nm">
            <span className="ds-orang">
              <Inisial nama={p.nama} />
              <button type="button" className="ds-nama" onClick={(e) => { e.stopPropagation(); onRinci(p); }}>
                <NamaGelar nama={p.nama} />
              </button>
            </span>
          </td>
          <td>{p.jabatan}</td>
          <td>{p.jenis}</td>
          <td>{teksRentang(p, hariIni)}</td>
          <td>{teksLama(p)}</td>
          <td>{teksHari(p.diajukan, hariIni)}</td>
          <td className="c-st"><StatusIzin status={p.status} /></td>
          {!bacaSaja && (
            <td className="c-aksi">
              <button
                type="button"
                className="dabt lunak ds-kecil"
                aria-label={`${p.status === 'Menunggu' ? 'Tinjau' : 'Ubah'} izin ${p.nama}`}
                onClick={(e) => { e.stopPropagation(); onTinjau(p.id); }}
              >
                {p.status === 'Menunggu' ? 'Tinjau' : 'Ubah'}
              </button>
            </td>
          )}
          <td className="c-rk">{p.jenis}, {teksRentang(p, hariIni)}, {teksLama(p)}</td>
        </tr>
      ))}
    </tbody>
  </table>
));

PerizinanPegawaiTable.propTypes = {
  perizinan: PropTypes.array.isRequired,
  hariIni: PropTypes.string.isRequired,
  galat: PropTypes.string,
  onUlang: PropTypes.func,
  bacaSaja: PropTypes.bool,
  onRinci: PropTypes.func.isRequired,
  onTinjau: PropTypes.func.isRequired,
};

export default PerizinanPegawaiTable;
