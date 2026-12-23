// "Temuan" dan "Pertanyaan untuk dikonfirmasi": kalimat server apa adanya. Tidak ada tindak lanjut di rancangan.
import PropTypes from 'prop-types';
import IkonLaporan from './IkonLaporan';
import TagLaporan from './TagLaporan';
import { ID_PERTANYAAN, ID_TEMUAN } from './idBagian';

const awalKecil = (teks) => (teks ? teks.charAt(0).toLowerCase() + teks.slice(1) : teks);

const TemuanBulanan = ({ ringkasan }) => (
  <section className="kt lb-c" id={ID_TEMUAN} aria-label="Temuan dan pertanyaan">
    <div className="kx-hd">
      <div><h2>Temuan</h2><p className="kx-sb">Disusun otomatis dari angka. Sistem tidak menebak penyebab.</p></div>
    </div>
    {ringkasan.temuan.length ? (
      <ul className="lb-fl">
        {ringkasan.temuan.map((t, i) => {
          const perhatian = t.tingkat === 'perhatian';
          return (
            <li key={`${t.kode}-${i}`}>
              <span className={`lb-fi ${perhatian ? 'w' : 'i'}`}><IkonLaporan nama={perhatian ? 'alr' : 'info'} s={18} w={1.9} /></span>
              <span className="lb-ft">{t.kalimat}</span>
              <TagLaporan jenis={perhatian ? 'w' : 'i'} teks={perhatian ? 'Perlu perhatian' : 'Informasi'} />
            </li>
          );
        })}
      </ul>
    ) : <p className="lb-emp">Tidak ada temuan bulan ini.</p>}
    <div className="kx-hd lb-h2" id={ID_PERTANYAAN}>
      <div><h2>Pertanyaan untuk dikonfirmasi</h2><p className="kx-sb">Jawaban pihak sekolah menentukan angka mana yang dipakai.</p></div>
    </div>
    {ringkasan.pertanyaan.length ? (
      <ol className="lb-ql">
        {ringkasan.pertanyaan.map((p) => (
          <li key={p.no}>
            <span className="lb-qn" aria-hidden="true">{p.no}</span>
            <div>
              <b>{p.pertanyaan}</b>
              {p.pengaruh && <small>{`Berpengaruh pada: ${awalKecil(p.pengaruh)}`}</small>}
            </div>
          </li>
        ))}
      </ol>
    ) : (
      <div className="lb-qok"><IkonLaporan nama="okc" s={18} w={1.8} /><span>Tidak ada pertanyaan yang perlu dijawab bulan ini.</span></div>
    )}
  </section>
);

TemuanBulanan.propTypes = {
  ringkasan: PropTypes.shape({ temuan: PropTypes.array, pertanyaan: PropTypes.array }).isRequired,
};

export default TemuanBulanan;
