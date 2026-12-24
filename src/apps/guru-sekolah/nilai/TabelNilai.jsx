// Tampilan tabel Nilai. Layar lebar: satu baris per murid, satu kolom per penilaian, nama menempel saat digeser.
// Ponsel: satu penilaian dipilih, satu baris per murid. Enter dan panah atas/bawah pindah murid pada kolom yang sama.
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useMediaQuery } from '@mui/material';
import IkonGuru from '../desain/IkonGuru';
import { tanggalTampil } from '../penilaian/aturanSesi';

const diBawah = (teks, kkm) => kkm !== null && /^\d+$/.test(teks.trim()) && Number(teks) < kkm;

const Isian = ({ isian, kolom, murid, baris, semesterTerkunci }) => {
  const s = isian.sel(kolom.id, murid.siswa_id);
  // Sel di luar sasaran tugas: tidak ada yang bisa diisi. Saat semester dikunci, angkanya tetap ditampilkan.
  if (s.terkunci && !semesterTerkunci) return <span className="pn-strip" title="Bukan sasaran penilaian ini">-</span>;
  return (
    <>
      <input
        className={`inp pn-angka${s.berubah ? ' pn-ubah' : ''}`} type="text" inputMode="numeric" autoComplete="off" maxLength={4}
        data-kolom={kolom.id} data-baris={baris} aria-label={`Nilai ${kolom.nama} ${murid.nama}`} aria-invalid={s.salah || undefined}
        value={s.teks} disabled={s.terkunci || Boolean(isian.mengirim)} onChange={(e) => isian.ubah(kolom.id, murid.siswa_id, e.target.value)}
      />
      {s.salah && <small className="pn-bawah" role="alert">{`0 sampai ${kolom.maks}`}</small>}
      {!s.salah && diBawah(s.teks, kolom.kkm) && <small className="pn-bawah">Di bawah batas</small>}
    </>
  );
};

Isian.propTypes = {
  isian: PropTypes.object.isRequired, kolom: PropTypes.object.isRequired, murid: PropTypes.object.isRequired,
  baris: PropTypes.number.isRequired, semesterTerkunci: PropTypes.bool.isRequired,
};

const rincian = (k, zona) => [
  tanggalTampil(k.tanggal, zona), k.kkm !== null ? `Batas ${k.kkm}` : '', k.maks !== 100 ? `Maks ${k.maks}` : '',
].filter(Boolean);

const TabelNilai = ({ kolom, baris, isian, zona, semesterTerkunci = false, onBuka }) => {
  const ponsel = useMediaQuery('(max-width:720px)');
  const [cari, setCari] = useState('');
  const [dipilih, setDipilih] = useState('');
  const wadah = useRef(null);
  const kata = cari.trim().toLowerCase();
  const tampil = kata ? baris.filter((m) => m.nama.toLowerCase().includes(kata)) : baris;
  const aktif = kolom.find((k) => k.id === dipilih) ?? kolom[0];

  const pindah = (e) => {
    const langkah = { Enter: 1, ArrowDown: 1, ArrowUp: -1 }[e.key];
    const { kolom: k, baris: b } = e.target.dataset;
    if (!langkah || k === undefined) return;
    e.preventDefault();
    for (let n = Number(b) + langkah; n >= 0 && n < tampil.length; n += langkah) {
      const sasaran = wadah.current.querySelector(`input[data-kolom="${CSS.escape(k)}"][data-baris="${n}"]`);
      if (sasaran && !sasaran.disabled) { sasaran.focus(); sasaran.select(); return; }
    }
  };

  const cariNama = (
    <label className="kq pn-cari">
      <IkonGuru nama="search" s={16} w={2} />
      <input className="inp" type="search" placeholder="Cari nama murid" aria-label="Cari nama murid" value={cari} onChange={(e) => setCari(e.target.value)} />
    </label>
  );
  const tanpaHasil = tampil.length === 0 && <div className="kx-ok"><span>Tidak ada murid dengan nama itu.</span></div>;

  if (ponsel) {
    return (
      <div className="pn-daftar" ref={wadah} onKeyDown={pindah}>
        <label className="pn-bidang pn-pilih">
          <span>Penilaian</span>
          <select className="sel" value={aktif.id} onChange={(e) => setDipilih(e.target.value)}>
            {kolom.map((k) => <option key={k.id} value={k.id}>{[k.nama, k.judul].filter(Boolean).join(': ')}</option>)}
          </select>
          <small>{rincian(aktif, zona).join(' · ')}</small>
        </label>
        <button type="button" className="btn-t pn-buka" onClick={() => onBuka(aktif)}>Buka dengan komentar</button>
        {cariNama}
        <ul className="pn-ul">
          {tampil.map((m, i) => (
            <li key={m.siswa_id}>
              <div className="pn-nm"><b>{m.nama}</b></div>
              <div className="pn-isi"><Isian isian={isian} kolom={aktif} murid={m} baris={i} semesterTerkunci={semesterTerkunci} /></div>
            </li>
          ))}
        </ul>
        {tanpaHasil}
      </div>
    );
  }

  return (
    <div className="pn-daftar">
      {cariNama}
      {/* Wadah geser bisa difokuskan supaya kolom di luar layar terjangkau papan ketik. */}
      <div className="pn-gulung" ref={wadah} onKeyDown={pindah} role="region" aria-label="Tabel nilai" tabIndex={-1}>
        <table className="pn-tabel">
          <thead>
            <tr>
              <th scope="col">Murid</th>
              {kolom.map((k) => (
                <th scope="col" key={k.id}>
                  <button type="button" className="pn-kolom" title={`Buka ${k.nama} dengan komentar`} onClick={() => onBuka(k)}>{k.nama}</button>
                  {k.judul && <span title={k.judul}>{k.judul}</span>}
                  {rincian(k, zona).map((t) => <small key={t}>{t}</small>)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tampil.map((m, i) => (
              <tr key={m.siswa_id}>
                <th scope="row">{m.nama}</th>
                {kolom.map((k) => <td key={k.id}><Isian isian={isian} kolom={k} murid={m} baris={i} semesterTerkunci={semesterTerkunci} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tanpaHasil}
    </div>
  );
};

TabelNilai.propTypes = {
  kolom: PropTypes.array.isRequired,
  baris: PropTypes.array.isRequired,
  isian: PropTypes.object.isRequired,
  zona: PropTypes.string,
  semesterTerkunci: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
};

export default TabelNilai;
