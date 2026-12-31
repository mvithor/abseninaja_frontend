// Rincian satu penilaian dari judulnya: tanggal, KKTP, nilai maksimal, jumlah dinilai, rata-rata kelas, lalu lembar
// nilai (tempat komentar). Isian kolom itu juga dapat dibatalkan sendiri dari sini.
import PropTypes from 'prop-types';
import DialogLaporan from 'src/apps/kepala-sekolah/laporan/DialogLaporan';
import { tampilAngka } from '../../guru-lad/rentang';
import { statusNilai } from '../desain/aturanKotakNilai';
import { rataKelas } from '../desain/rataRata';
import { tanggalTampil } from '../penilaian/aturanSesi';
import { jenisSel, tanggalKolom } from './aturanMatriks';

const DialogRincian = ({ kolom, baris, isian, zona, semesterTerkunci, judulKelas, onTutup, onLembar }) => {
  const sasaran = baris.map((m) => isian.sel(kolom.id, m.siswa_id))
    .filter((sel) => ['isian', 'baca'].includes(jenisSel(kolom, sel, semesterTerkunci)));
  const terisi = sasaran.filter((sel) => statusNilai(sel.teks, { maks: kolom.maks }).angka !== null).map((sel) => sel.teks);
  const rata = rataKelas(terisi, { maks: kolom.maks });
  const tanggal = tanggalKolom(kolom, zona);
  const butir = [
    [kolom.tugas ? 'Batas pengumpulan' : 'Tanggal pelaksanaan', tanggal ? tanggalTampil(tanggal, zona) : 'Tanpa tanggal'],
    ['KKTP', kolom.asalBatas ?? kolom.kkm ?? '-'],
    ['Nilai maksimal', kolom.maks],
    // Tugas saat semester terkunci: murid bukan sasaran tidak dapat dibedakan, jadi tanpa penyebut.
    ['Sudah dinilai', semesterTerkunci && kolom.tugas ? `${terisi.length} murid` : `${terisi.length} dari ${sasaran.length} murid`],
    ['Rata-rata kelas', rata === null ? '-' : tampilAngka(rata)],
  ];
  const berubah = isian.tertunda.some((t) => t.id === kolom.id);
  return (
    <DialogLaporan
      buka onTutup={onTutup} judul={kolom.judul || kolom.nama} keterangan={[kolom.nama, judulKelas].filter(Boolean).join(' · ')}
      kaki={(
        <>
          <button type="button" className="btn-t" onClick={onTutup}>Tutup</button>
          {berubah && (
            <button type="button" className="btn-s" disabled={isian.mengirim} onClick={() => { isian.batalkan(kolom.id); onTutup(); }}>
              Batalkan isian ini
            </button>
          )}
          <button type="button" className="btn-p" onClick={onLembar}>Buka lembar nilai</button>
        </>
      )}
    >
      <dl className="nl-info">
        {butir.map(([label, nilai]) => <div key={label}><dt>{label}</dt><dd>{nilai}</dd></div>)}
      </dl>
    </DialogLaporan>
  );
};

DialogRincian.propTypes = {
  kolom: PropTypes.object.isRequired,
  baris: PropTypes.array.isRequired,
  isian: PropTypes.object.isRequired,
  zona: PropTypes.string,
  semesterTerkunci: PropTypes.bool.isRequired,
  judulKelas: PropTypes.string.isRequired,
  onTutup: PropTypes.func.isRequired,
  onLembar: PropTypes.func.isRequired,
};

export default DialogRincian;
