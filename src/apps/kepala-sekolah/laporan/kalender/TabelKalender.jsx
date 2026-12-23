// Tabel rincian Laporan Kalender (bulan, pekan, guru, kelas, murid) dan potongan kecilnya. Hanya menata; angka dari aturan.
import PropTypes from 'prop-types';
import { AMBANG_RENDAH, angkaTampil, persenKal } from '../../aturanLaporanKalender';
import IkonLaporan from '../IkonLaporan';
import TagKalender from './TagKalender';

export const Bar = ({ persen }) => (
  <span className={`lk-pb${persen < AMBANG_RENDAH ? ' w' : ''}`} role="img" aria-label={`${persenKal(persen)} persen`}>
    <i style={{ width: `${Math.max(0, Math.min(100, persen)).toFixed(1)}%` }} />
  </span>
);
Bar.propTypes = { persen: PropTypes.number.isRequired };

const SelPersen = ({ persen, bar }) => (
  <td className="lk-n pc">
    {persen === null ? <span className="v">-</span> : <><span className="v">{`${persenKal(persen)}%`}</span>{bar ?? <Bar persen={persen} />}</>}
  </td>
);
SelPersen.propTypes = { persen: PropTypes.number, bar: PropTypes.node };

const Tumpuk = ({ t }) => (
  <span
    className="lk-sk"
    role="img"
    aria-label={`Hadir ${t.hadir}, terlambat ${t.terlambat}, izin ${t.izin}, sakit ${t.sakit}, alpa ${t.alpa}`}
  >
    {[['hadir', t.hadir], ['terlambat', t.terlambat], ['izin', t.izin], ['sakit', t.sakit], ['alpa', t.alpa]]
      .map(([nama, nilai]) => (nilai ? <i key={nama} style={{ flex: nilai, background: `var(--${nama})` }} /> : null))}
  </span>
);
Tumpuk.propTypes = { t: PropTypes.object.isRequired };

export const TabelBulan = ({ baris }) => (
  <div className="lk-tw">
    <table className="lk-tb">
      <caption className="vh">Ringkasan per bulan</caption>
      <thead>
        <tr>
          <th scope="col">Bulan</th>
          {['Jumlah pekan', 'Pekan efektif', 'Tidak efektif', 'Tatap muka', 'Hari efektif'].map((t) => <th scope="col" className="lk-n" key={t}>{t}</th>)}
        </tr>
      </thead>
      <tbody>
        {baris.map((b) => (
          <tr key={b.kunci}>
            <th scope="row">{b.label}</th>
            {[b.jumlahPekan, b.pekanEfektif, b.tidakEfektif, b.tatapMuka, b.hariEfektif].map((n, i) => <td className="lk-n" key={i}>{angkaTampil(n)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
TabelBulan.propTypes = { baris: PropTypes.array.isRequired };

export const TabelPekan = ({ baris }) => (
  <div className="lk-tw">
    <table className="lk-tb">
      <caption className="vh">Daftar pekan</caption>
      <thead>
        <tr>
          <th scope="col">Pekan (Senin sampai Minggu)</th>
          <th scope="col" className="lk-n">Pekan efektif ke</th>
          <th scope="col" className="lk-n">Hari efektif</th>
          <th scope="col">Penggunaan pekan</th>
          <th scope="col">Keterangan</th>
        </tr>
      </thead>
      <tbody>
        {baris.map((b) => (
          <tr key={b.n}>
            <th scope="row">{b.rentang}{b.terpotong && <small>sebagian di luar semester</small>}</th>
            <td className="lk-n">{b.nomorEfektif ?? '-'}</td>
            <td className="lk-n">{angkaTampil(b.hariEfektif)}</td>
            <td><TagKalender tag={b.penggunaan} /></td>
            <td className="kt2">{b.keterangan}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
TabelPekan.propTypes = { baris: PropTypes.array.isRequired };

/** `tanpaGuru`: portal guru hanya memuat barisnya sendiri, jadi kolom nama tidak perlu. */
export const TabelGuru = ({ baris, tanpaGuru = false }) => (
  <div className="lk-tw">
    <table className="lk-tb">
      <caption className="vh">{tanpaGuru ? 'Realisasi mengajar saya per mata pelajaran dan kelas' : 'Rincian per guru, mata pelajaran, dan kelas'}</caption>
      <thead>
        <tr>
          {!tanpaGuru && <th scope="col">Guru</th>}<th scope="col">Mata pelajaran</th><th scope="col">Kelas</th>
          {['JP terjadwal', 'JP jatuh tempo', 'JP terlaksana', 'Terlaksana'].map((t) => <th scope="col" className="lk-n" key={t}>{t}</th>)}
        </tr>
      </thead>
      <tbody>
        {baris.map((b) => (
          <tr key={b.kunci}>
            {!tanpaGuru && <th scope="row">{b.guru}</th>}
            {tanpaGuru ? <th scope="row">{b.mapel}</th> : <td>{b.mapel}</td>}
            <td>{b.kelas}</td>
            <td className="lk-n">{angkaTampil(b.jpTerjadwal)}</td>
            <td className="lk-n">{angkaTampil(b.jpJatuhTempo)}</td>
            <td className="lk-n">{angkaTampil(b.jpTerealisasi)}</td>
            <SelPersen persen={b.persen} />
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
TabelGuru.propTypes = { baris: PropTypes.array.isRequired, tanpaGuru: PropTypes.bool };

// Kolom tambahan portal guru (halaman lama sudah menampilkannya).
const KOLOM_LENGKAP = ['Lainnya', 'Tanpa catatan'];

export const TabelKelas = ({ baris, terpilih, onLihat, lengkap = false }) => (
  <div className="lk-tw">
    <table className="lk-tb">
      <caption className="vh">Rekap per kelas</caption>
      <thead>
        <tr>
          <th scope="col">Kelas</th>
          {['Murid', 'Hari wajib', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', ...(lengkap ? KOLOM_LENGKAP : []), 'Persen hadir'].map((t) => <th scope="col" className="lk-n" key={t}>{t}</th>)}
          <th scope="col"><span className="vh">Rincian</span></th>
        </tr>
      </thead>
      <tbody>
        {baris.map((b) => (
          <tr key={b.id ?? b.kelas} className={terpilih === b.id ? 'on' : undefined}>
            <th scope="row">{b.kelas}</th>
            {[b.murid, b.hariWajib, b.hadirTepatWaktu, b.terlambat, b.izin, b.sakit, b.alpa, ...(lengkap ? [b.lainnya, b.tanpaCatatan] : [])].map((n, i) => <td className="lk-n" key={i}>{angkaTampil(n)}</td>)}
            <SelPersen persen={b.persen} bar={<Tumpuk t={b.tumpuk} />} />
            <td className="lk-n">
              {b.id !== null && <button type="button" className="bt" aria-label={`Lihat murid kelas ${b.kelas}`} onClick={() => onLihat(b.id)}>Lihat murid</button>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
TabelKelas.propTypes = {
  baris: PropTypes.array.isRequired, terpilih: PropTypes.number, onLihat: PropTypes.func.isRequired, lengkap: PropTypes.bool,
};

export const TabelMurid = ({ baris, lengkap = false }) => (
  <div className="lk-tw">
    <table className="lk-tb">
      <caption className="vh">Rincian per murid</caption>
      <thead>
        <tr>
          <th scope="col">Nama murid</th><th scope="col">Kelas</th>
          {['Hari wajib', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', ...(lengkap ? KOLOM_LENGKAP : []), 'Persen hadir'].map((t) => <th scope="col" className="lk-n" key={t}>{t}</th>)}
        </tr>
      </thead>
      <tbody>
        {baris.map((b) => (
          <tr key={b.id}>
            <th scope="row">{b.nama}</th>
            <td>{b.kelas}</td>
            {[b.hariWajib, b.hadirTepatWaktu, b.terlambat, b.izin, b.sakit, b.alpa, ...(lengkap ? [b.lainnya, b.tanpaCatatan] : [])].map((n, i) => <td className="lk-n" key={i}>{angkaTampil(n)}</td>)}
            <SelPersen persen={b.persen} />
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
TabelMurid.propTypes = { baris: PropTypes.array.isRequired, lengkap: PropTypes.bool };

export const Selanjutnya = ({ teks, onKlik, dikunci = false }) => (
  <button type="button" className="lk-mo" disabled={dikunci} onClick={onKlik}>{teks}<IkonLaporan nama="chev" s={16} w={2} /></button>
);
Selanjutnya.propTypes = { teks: PropTypes.string.isRequired, onKlik: PropTypes.func.isRequired, dikunci: PropTypes.bool };

export const Kosong = ({ teks }) => (
  <div className="lk-em"><IkonLaporan nama="search" s={18} w={1.8} /><span>{teks}</span></div>
);
Kosong.propTypes = { teks: PropTypes.string.isRequired };

export const Catatan = ({ children }) => <p className="lk-fn">{children}</p>;
Catatan.propTypes = { children: PropTypes.node.isRequired };

