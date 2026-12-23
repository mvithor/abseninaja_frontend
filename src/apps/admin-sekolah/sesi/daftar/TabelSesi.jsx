// Tabel per pasangan jam dengan jeda, penanda "Sekarang", ringkasan kelompok, dan batas 8 baris pada "Semua status".
// Peran ARIA ditulis eksplisit karena tata letaknya bukan `display: table`.
import PropTypes from 'prop-types';
import { IconCoffee } from '@tabler/icons-react';
import { jamTampil, kelompokkanPerJam } from '../aturan.js';
import { bentukMeta, bentukSesi } from '../bentuk.js';
import PenandaStatus from '../PenandaStatus.jsx';
import BarisSesi from './BarisSesi.jsx';
import { BATAS_PER_KELOMPOK, batasiKelompok } from './aturanDaftar.js';

const KOLOM = ['Kelas', 'Mata pelajaran', 'Guru', 'Status', 'Hadir'];

/** Sesudah "Tampilkan n sesi lagi" hilang, fokus pindah ke baris pertama yang baru muncul. */
const bukaLalu = (tombol, buka) => {
  const badan = tombol.closest?.('tbody');
  buka();
  globalThis.requestAnimationFrame?.(() => badan?.querySelectorAll('.sx-ib')[BATAS_PER_KELOMPOK]?.focus({ preventScroll: true }));
};

const Jeda = ({ butir }) => {
  const waktu = `${jamTampil(butir.jamMulai)} sampai ${jamTampil(butir.jamSelesai)}`;
  return (
    <tbody className="sx-bk" role="rowgroup">
      <tr role="row">
        <td colSpan={6} role="cell" aria-colspan={6}>
          <div className="sx-br" role="separator" aria-label={`${butir.nama} ${waktu}`}>
            <IconCoffee size={16} stroke={1.7} aria-hidden="true" />
            <span>{butir.nama}</span>
            <span className="sx-tt">{waktu}</span>
          </div>
        </td>
      </tr>
    </tbody>
  );
};

Jeda.propTypes = {
  butir: PropTypes.shape({ nama: PropTypes.string, jamMulai: PropTypes.string, jamSelesai: PropTypes.string }).isRequired,
};

const TabelSesi = ({ daftar, meta, status, terbuka, onBukaKelompok, onBuka }) => (
  <div className="sx-tw">
    <table className="sx-t" role="table" aria-label="Sesi mengajar per jam">
      <thead role="rowgroup">
        <tr role="row">
          {KOLOM.map((k) => (
            <th key={k} scope="col" role="columnheader" className={k === 'Hadir' ? 'sx-n' : undefined}>{k}</th>
          ))}
          <th scope="col" role="columnheader" aria-label="Aksi" />
        </tr>
      </thead>
      {kelompokkanPerJam(daftar, meta).map((butir) => {
        if (butir.jenis === 'jeda') return <Jeda key={butir.kunci} butir={butir} />;
        const { tampil, sisa } = batasiKelompok(butir.baris, status, terbuka.has(butir.kunci));
        return (
          <tbody key={butir.kunci} role="rowgroup">
            <tr className="sx-g" role="row">
              <th colSpan={6} scope="colgroup" role="columnheader" aria-colspan={6}>
                <div className="sx-gh">
                  <div className="sx-gt">
                    <b>{`${jamTampil(butir.jamMulai)} sampai ${jamTampil(butir.jamSelesai)}`}</b>
                    <span className="sx-jk">{butir.teksJamKe}</span>
                    {butir.sekarang && <PenandaStatus status="berlangsung" teks={`Sekarang, ${jamTampil(meta.jamServer)}`} kecil />}
                  </div>
                  <span className="sx-gn2">{butir.ringkasan.teks}</span>
                </div>
              </th>
            </tr>
            {tampil.map((s) => <BarisSesi key={s.sesiId} sesi={s} meta={meta} onBuka={onBuka} />)}
            {sisa > 0 && (
              <tr className="sx-mr" role="row">
                <td colSpan={6} role="cell" aria-colspan={6}>
                  <button type="button" className="sx-lk" onClick={(e) => bukaLalu(e.currentTarget, () => onBukaKelompok(butir.kunci))}>
                    {`Tampilkan ${sisa} sesi lagi`}
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        );
      })}
    </table>
  </div>
);

TabelSesi.propTypes = {
  daftar: PropTypes.arrayOf(bentukSesi).isRequired,
  meta: bentukMeta.isRequired,
  status: PropTypes.string.isRequired,
  terbuka: PropTypes.instanceOf(Set).isRequired,
  onBukaKelompok: PropTypes.func.isRequired,
  onBuka: PropTypes.func.isRequired,
};

export default TabelSesi;
