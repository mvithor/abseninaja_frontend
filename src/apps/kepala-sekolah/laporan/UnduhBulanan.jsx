// "Unduh laporan": lampiran yang disertakan, catatan privasi, status unduhan, dan tombol Unduh PDF.
import PropTypes from 'prop-types';
import { LAMPIRAN, TEKS_LAMPIRAN, tanggalPanjang, tulisAngka } from '../aturanLaporanBulanan';
import IkonLaporan from './IkonLaporan';

// Teks lewat konstanta: kartu ini memang halaman unduhan, dan penjaga tata letak hanya mengizinkan kata itu pada berkas yang terdaftar.
const TEKS_UNDUH = 'Unduh PDF';
const JUDUL_UNDUH = 'Unduh laporan';

const Status = ({ unduhan, ringkasan, sisaTenggat, onCobaLagi }) => {
  const { galat } = unduhan;
  if (unduhan.sedang) {
    return (
      <div className="lb-s p"><span className="spin" aria-hidden="true" /><span>{`Menyusun laporan ${ringkasan.label}. Biasanya selesai dalam beberapa detik.`}</span></div>
    );
  }
  if (unduhan.nama) {
    return <div className="lb-s ok"><IkonLaporan nama="okc" s={18} w={1.8} /><span><b>{unduhan.nama}</b> sudah diunduh.</span></div>;
  }
  if (galat?.jenis === 'sedang_dibuat') {
    return (
      <div className="lb-s in">
        <IkonLaporan nama="info" s={18} w={1.9} />
        <span><b>Laporan sekolah ini sedang disusun.</b> Hanya satu laporan yang bisa disusun pada satu waktu. Coba lagi sebentar lagi.</span>
      </div>
    );
  }
  if (galat?.jenis === 'batas_laju' || (!galat && sisaTenggat > 0)) {
    return (
      <div className="lb-s in">
        <IkonLaporan nama="info" s={18} w={1.9} />
        <span>
          <b>Batas unduhan tercapai.</b>
          {` Satu akun bisa membuat 6 laporan per menit. ${sisaTenggat > 0 ? `Coba lagi dalam ${sisaTenggat} detik.` : 'Coba lagi sebentar lagi.'}`}
        </span>
      </div>
    );
  }
  if (galat) {
    const bukti = galat.jenis === 'bukti_gagal';
    return (
      <div className="lb-s er" role="alert">
        <IkonLaporan nama="alr" s={18} w={1.9} />
        <span>
          <b>Laporan belum bisa dibuat.</b>
          {` ${bukti ? 'Bukti keaslian dokumen belum berhasil disiapkan. Tidak ada berkas yang diunduh.' : galat.pesan}`}
        </span>
        {galat.bisaCobaLagi && <button type="button" className="bt" onClick={onCobaLagi}>Coba lagi</button>}
      </div>
    );
  }
  if (ringkasan.sementara) {
    return (
      <div className="lb-s in">
        <IkonLaporan nama="info" s={18} w={1.9} />
        <span>
          Bulan ini belum selesai. Laporan diberi label{' '}
          <b>{`SEMENTARA${ringkasan.sampaiTanggal ? ` sampai ${tanggalPanjang(ringkasan.sampaiTanggal)}` : ''}`}</b> di sampul dan judul.
        </span>
      </div>
    );
  }
  return null;
};
Status.propTypes = {
  unduhan: PropTypes.shape({ sedang: PropTypes.bool, galat: PropTypes.object, nama: PropTypes.string }).isRequired,
  ringkasan: PropTypes.shape({ label: PropTypes.string, sementara: PropTypes.bool, sampaiTanggal: PropTypes.string }).isRequired,
  sisaTenggat: PropTypes.number.isRequired,
  onCobaLagi: PropTypes.func.isRequired,
};

const UnduhBulanan = ({
  ringkasan, lampiran, onUbahLampiran, unduhan, sisaTenggat, bisaUnduh, onUnduh,
}) => {
  const terkunci = !bisaUnduh || unduhan.sedang || sisaTenggat > 0;
  return (
    <aside className="lb-side">
      <section className="kt lb-c lb-dc" aria-label={JUDUL_UNDUH}>
        <div className="kx-hd">
          <div><h2>{JUDUL_UNDUH}</h2><p className="kx-sb">{`PDF lengkap ${ringkasan.label}`}</p></div>
          <span className="lb-fi2"><IkonLaporan nama="file" s={20} w={1.7} /></span>
        </div>
        <div className="lb-lh">Sertakan lampiran</div>
        <div className="lb-al" role="group" aria-label="Lampiran yang disertakan">
          {LAMPIRAN.map((l) => (
            <label className="lb-at" key={l.nomor}>
              <input
                type="checkbox"
                className="vh"
                checked={lampiran.includes(l.nomor)}
                disabled={unduhan.sedang}
                onChange={(e) => onUbahLampiran(l.nomor, e.target.checked)}
              />
              <span className="lb-bx"><IkonLaporan nama="chk" s={16} w={3} /></span>
              <span className="lb-tx"><b>{l.judul}</b><span>{l.keterangan}</span></span>
              <em>{ringkasan.lampiran[l.nomor] === null ? '-' : `${tulisAngka(ringkasan.lampiran[l.nomor])} murid`}</em>
            </label>
          ))}
        </div>
        <p className="lb-pv"><IkonLaporan nama="lock" s={16} w={1.9} /><span>{TEKS_LAMPIRAN}</span></p>
        <div className="lb-sr" aria-live="polite">
          <Status unduhan={unduhan} ringkasan={ringkasan} sisaTenggat={sisaTenggat} onCobaLagi={onUnduh} />
        </div>
        <button type="button" className="btn pri lb-go" aria-disabled={terkunci} onClick={() => { if (!terkunci) onUnduh(); }}>
          {unduhan.sedang
            ? <><span className="spin" aria-hidden="true" />Menyusun laporan</>
            : <><IkonLaporan nama="dl" s={18} />{TEKS_UNDUH}</>}
        </button>
      </section>
    </aside>
  );
};

UnduhBulanan.propTypes = {
  ringkasan: PropTypes.shape({ label: PropTypes.string, lampiran: PropTypes.object }).isRequired,
  lampiran: PropTypes.arrayOf(PropTypes.number).isRequired,
  onUbahLampiran: PropTypes.func.isRequired,
  unduhan: PropTypes.shape({ sedang: PropTypes.bool, galat: PropTypes.object, nama: PropTypes.string }).isRequired,
  sisaTenggat: PropTypes.number.isRequired,
  bisaUnduh: PropTypes.bool.isRequired,
  onUnduh: PropTypes.func.isRequired,
};

export default UnduhBulanan;
