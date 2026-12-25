// Lembar satu murid: nama, pindah murid, rata-rata per kategori (hanya ringkasan layar), lalu satu kartu per kategori
// berisi kotak nilai. Enter atau panah bawah pindah ke penilaian berikutnya milik murid yang sama.
import PropTypes from 'prop-types';
import { tampilAngka } from '../../guru-lad/rentang';
import { statusNilai } from '../desain/aturanKotakNilai';
import IkonGuru from '../desain/IkonGuru';
import KotakNilai from '../desain/KotakNilai';
import { tanggalTampil } from '../penilaian/aturanSesi';
import { jenisSel, labelKategori, sudahLewat, tanggalKolom, URUTAN_KARTU } from './aturanMatriks';

const BarisNilai = ({ kolom, sel, jenis, murid, isian, konteks, onRincian }) => {
  const status = statusNilai(sel.teks, { kktp: kolom.kkm, maks: kolom.maks });
  const tanggal = tanggalKolom(kolom, konteks.zona);
  const batas = kolom.tugas && tanggal >= konteks.hariIni ? 'batas ' : '';
  const keterangan = [kolom.nama, tanggal && `${batas}${tanggalTampil(tanggal, konteks.zona)}`].filter(Boolean).join(' · ');
  return (
    <li className={(!status.sah && 'salah') || (status.bawah ? 'bawah' : '')}>
      <button type="button" className="nl-kol" aria-haspopup="dialog" onClick={() => onRincian(kolom.id)}>
        <b>{kolom.judul || kolom.nama}</b>
        <small>
          {keterangan}
          {jenis !== 'bukan' && status.pesan && <em>{status.pesan}</em>}
        </small>
      </button>
      {jenis === 'bukan'
        ? <span className="nl-bukan">Bukan sasaran</span>
        : (
          <KotakNilai
            value={sel.teks} onUbah={(teks) => isian.ubah(kolom.id, murid.siswa_id, teks)} label={`Nilai ${kolom.nama}, ${murid.nama}`}
            kktp={kolom.kkm} maks={kolom.maks} berubah={sel.berubah} garisPutus={sudahLewat(kolom, konteks.hariIni, konteks.zona)}
            disabled={sel.terkunci || isian.mengirim}
          />
        )}
    </li>
  );
};

BarisNilai.propTypes = {
  kolom: PropTypes.object.isRequired, sel: PropTypes.object.isRequired, jenis: PropTypes.string.isRequired,
  murid: PropTypes.object.isRequired, isian: PropTypes.object.isRequired, konteks: PropTypes.object.isRequired,
  onRincian: PropTypes.func.isRequired,
};

/** Kategori yang belum punya kolom: pintasan ke tempat kolomnya dibuat (menu Tugas, atau halaman buat penilaian). */
const KartuKosong = ({ kategori, onBuka }) => {
  const tugas = kategori === 'TUGAS_HARIAN';
  const menu = tugas ? 'Buka menu Tugas' : 'Buat penilaian';
  return (
    <section className="kt nl-sek nl-sek-kosong">
      <h2>{labelKategori(kategori)}</h2>
      <p>{tugas ? 'Belum ada tugas harian yang terbit.' : 'Belum ada penilaian.'}</p>
      <button type="button" className="btn-s" aria-label={`${menu} untuk ${labelKategori(kategori)}`} onClick={() => onBuka(kategori)}>{menu}</button>
    </section>
  );
};

KartuKosong.propTypes = { kategori: PropTypes.string.isRequired, onBuka: PropTypes.func.isRequired };

const LembarMurid = ({
  kemRef, kolom, murid, nomor, jumlah, judulKelas, rata, isian, konteks, onDaftar, onGeser, onRincian, kosong = [], onBuka,
}) => {
  const kartu = URUTAN_KARTU.map((kategori) => ({
    kategori,
    butir: kolom.filter((k) => k.kategori === kategori)
      .map((k) => {
        const sel = isian.sel(k.id, murid.siswa_id);
        return { kolom: k, sel, jenis: jenisSel(k, sel, konteks.semesterTerkunci) };
      })
      .filter((b) => b.jenis),
  })).filter((k) => k.butir.length > 0 || kosong.includes(k.kategori));
  return (
    <div className="nl-kanan">
      <button type="button" className="nl-kem" ref={kemRef} onClick={onDaftar}>
        <IkonGuru nama="cl" s={16} w={2} />Daftar murid
      </button>
      <section className="kt nl-ringkas">
        <div className="nl-mh">
          <div>
            <h2>{murid.nama}</h2>
            <p className="nl-ket">{[judulKelas, `murid ${nomor + 1} dari ${jumlah}`].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="nl-geser">
            <button type="button" className="btn-s" disabled={nomor === 0} onClick={() => onGeser(-1)}>
              <IkonGuru nama="cl" s={18} />Sebelumnya
            </button>
            <button type="button" className="btn-s" disabled={nomor === jumlah - 1} onClick={() => onGeser(1)}>
              Berikutnya<IkonGuru nama="cr" s={18} />
            </button>
          </div>
        </div>
        <div className="nl-rata">
          <p className="nl-cap">
            <span>Rata-rata tiap kategori. Nilai TP dan rapor dilihat di LAD.</span>
            {!konteks.semesterTerkunci && <span>Tekan Enter untuk ke penilaian berikutnya</span>}
          </p>
          <dl className="nl-stat">
            {rata.map((r) => (
              <div key={r.label}>
                <dt>{r.label}</dt>
                <dd>{r.rata === null ? '-' : tampilAngka(r.rata)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <div className="nl-seks" data-kn-grup="">
        {kartu.map(({ kategori, butir }) => (butir.length === 0 ? <KartuKosong key={kategori} kategori={kategori} onBuka={onBuka} /> : (
          <section className="kt nl-sek" key={kategori}>
            <h2>{labelKategori(kategori)}</h2>
            <ul>
              {butir.map((b) => (
                <BarisNilai
                  key={b.kolom.id} kolom={b.kolom} sel={b.sel} jenis={b.jenis} murid={murid} isian={isian} konteks={konteks}
                  onRincian={onRincian}
                />
              ))}
            </ul>
          </section>
        )))}
      </div>
    </div>
  );
};

LembarMurid.propTypes = {
  kemRef: PropTypes.shape({ current: PropTypes.any }).isRequired,
  kolom: PropTypes.array.isRequired,
  murid: PropTypes.object.isRequired,
  nomor: PropTypes.number.isRequired,
  jumlah: PropTypes.number.isRequired,
  judulKelas: PropTypes.string.isRequired,
  rata: PropTypes.array.isRequired,
  isian: PropTypes.object.isRequired,
  konteks: PropTypes.object.isRequired,
  onDaftar: PropTypes.func.isRequired,
  onGeser: PropTypes.func.isRequired,
  onRincian: PropTypes.func.isRequired,
  kosong: PropTypes.arrayOf(PropTypes.string),
  onBuka: PropTypes.func,
};

export default LembarMurid;
