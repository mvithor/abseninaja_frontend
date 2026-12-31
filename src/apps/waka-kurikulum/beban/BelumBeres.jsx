// Tab Belum beres: mapel per kelas tanpa pengampu dan tanpa jadwal. Tombol atur hanya ada bila akun ini boleh menulis
// pada semester yang ditampilkan.
import PropTypes from 'prop-types';
import { KeadaanKosong } from '../tampilan/Keadaan.jsx';

const Bagian = ({ judul, keterangan, butir }) => (
  <div className="bm-bb">
    <h3>{judul}</h3>
    <p>{keterangan}</p>
    {butir.length ? (
      <ul className="bm-ul" aria-label={judul}>
        {butir.map((b) => (
          <li key={b.kunci}>
            <span>
              <b>{b.utama}</b>
              <small>{b.kecil}</small>
            </span>
            {b.aksi && (
              <button type="button" className="dabt lunak bm-kc" aria-label={`${b.aksi.label} ${b.utama} ${b.kecil}`} onClick={b.aksi.jalankan}>
                {b.aksi.label}
              </button>
            )}
          </li>
        ))}
      </ul>
    ) : <p className="wcat">Tidak ada.</p>}
  </div>
);
Bagian.propTypes = {
  judul: PropTypes.string.isRequired, keterangan: PropTypes.string.isRequired, butir: PropTypes.arrayOf(PropTypes.object).isRequired,
};

const BelumBeres = ({ tanpaPengampu, tanpaJadwal, onPengampu, onJadwal }) => {
  if (!tanpaPengampu.length && !tanpaJadwal.length) {
    return <KeadaanKosong judul="Semua sudah beres" teks="Setiap mapel per kelas punya pengampu dan jadwal." />;
  }
  return (
    <div className="bm-bl">
      <Bagian
        judul="Tanpa pengampu"
        keterangan="Belum ada guru untuk mapel di kelas ini."
        butir={tanpaPengampu.map((b) => ({
          kunci: b.kunci,
          utama: b.mapel,
          kecil: `Kelas ${b.kelas}`,
          aksi: onPengampu && b.offeringId !== null ? { label: 'Atur pengampu', jalankan: () => onPengampu(b) } : null,
        }))}
      />
      <Bagian
        judul="Tanpa jadwal"
        keterangan="Sudah ada pengampu, belum masuk jadwal."
        butir={tanpaJadwal.map((b) => ({
          kunci: b.kunci,
          utama: b.mapel,
          kecil: `Kelas ${b.kelas} · ${b.guru}`,
          aksi: onJadwal && b.offeringId !== null && b.kelasId !== null && b.guruId !== null
            ? { label: 'Atur jadwal', jalankan: () => onJadwal(b) } : null,
        }))}
      />
    </div>
  );
};

BelumBeres.propTypes = {
  tanpaPengampu: PropTypes.arrayOf(PropTypes.object).isRequired,
  tanpaJadwal: PropTypes.arrayOf(PropTypes.object).isRequired,
  // Kosong = akun atau semester ini hanya bisa membaca.
  onPengampu: PropTypes.func,
  onJadwal: PropTypes.func,
};

export default BelumBeres;
