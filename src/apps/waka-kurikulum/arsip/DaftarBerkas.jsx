// Daftar berkas arsip (.ar-fs). Arsip bersifat baca-saja: satu tombol "Lihat" membuka pratinjau, rincian, unduhan,
// dan riwayat versi.
import PropTypes from 'prop-types';
import LabelStatus from '../tampilan/LabelStatus.jsx';
import { formatUkuran, tanggalDokumen, ukuranDokumen } from './aturanArsip.js';
import LembarPdf from './LembarPdf.jsx';

/** `denganJenis` di luar folder jenis; `denganSemester` saat lingkupnya lebih dari satu semester. */
const DaftarBerkas = ({ dokumen, zona, denganJenis = false, denganSemester = false, onLihat }) => (
  <ul className="ar-fs">
    {dokumen.map((d) => {
      const jenis = d.jenis?.label_singkat || d.jenis?.label || 'Dokumen';
      const lingkup = [d.mapel?.nama, d.kelas?.nama].filter(Boolean).join(' ');
      const ket = [
        d.guru?.nama || '-', lingkup, denganJenis && jenis, denganSemester && d.semester?.label?.split(' ')[0],
      ].filter(Boolean).join(' · ');
      return (
        <li key={d.dokumen_id}>
          <span className="ar-tp" role="img" aria-label={d.word ? 'PDF dan lampiran Word' : 'PDF'}>
            <LembarPdf />
            {d.word && <LembarPdf word />}
          </span>
          <span className="ar-fn">
            <b>{d.file?.nama || `${jenis} ${lingkup}`}</b>
            <small>{ket}</small>
          </span>
          <span className="ar-ds">
            <LabelStatus status={d.status} />
            {d.terlambat && <LabelStatus nada="l" teks="Terlambat" />}
          </span>
          <span className="ar-dv">
            <b>{`v${d.versi_terakhir} · ${formatUkuran(ukuranDokumen(d))}`}</b>
            <small>{tanggalDokumen(d, zona).teks}</small>
          </span>
          <button
            type="button"
            className="dabt lunak ar-lht"
            aria-label={`Lihat ${jenis} ${lingkup} dari ${d.guru?.nama || '-'}`}
            onClick={() => onLihat(d)}
          >
            Lihat
          </button>
        </li>
      );
    })}
  </ul>
);

DaftarBerkas.propTypes = {
  dokumen: PropTypes.array.isRequired,
  zona: PropTypes.string,
  denganJenis: PropTypes.bool,
  denganSemester: PropTypes.bool,
  onLihat: PropTypes.func.isRequired,
};

export default DaftarBerkas;
