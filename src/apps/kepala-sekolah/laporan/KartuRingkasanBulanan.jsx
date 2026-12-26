// "Ringkasan {bulan}": dua kotak angka (Gerbang dan Mata pelajaran), pintasan ke Temuan dan Pertanyaan, lalu catatan pembacaan.
// Semua angka, selisih, arah, dan kalimat dari server; berkas ini hanya menata.
import PropTypes from 'prop-types';
import {
  labelBulanPanjang, pemisahanHadir, persenTampil, selisihTampil, tulisAngka,
} from '../aturanLaporanBulanan';
import IkonLaporan from './IkonLaporan';
import { ID_PERTANYAAN, ID_TEMUAN } from './idBagian';
import TagLaporan from './TagLaporan';

const IKON_SELISIH = Object.freeze({ up: 'up', dn: 'dn', eq: 'eq' });
const TANPA_PINDAI = 'Belum ada pemindaian di gerbang.';
// Sama dengan PDF: pemindaian hari ini bisa sudah ada tetapi belum dihitung, jadi jangan disebut belum ada.
const MENUNGGU = 'Belum ada hari yang dihitung pada bulan ini; hari ini dihitung sesudah jam pulang.';

const Selisih = ({ selisih, labelLalu }) => {
  const t = selisihTampil(selisih, labelLalu);
  if (!t) return null;
  return <span className={`lb-d ${t.jenis}`}><IkonLaporan nama={IKON_SELISIH[t.jenis]} s={14} w={2.2} />{t.teks}</span>;
};
Selisih.propTypes = { selisih: PropTypes.shape({ poin: PropTypes.number, arah: PropTypes.string }), labelLalu: PropTypes.string };

const Angka = ({
  label, nilai, satuan, bantu, kecil = false, selisih,
}) => (
  <div className={`lb-m${kecil ? ' s' : ''}`}>
    <span className="l">{label}</span>
    <b>{nilai}{satuan && <i className="lb-u">{satuan}</i>}</b>
    {selisih}
    <small>{bantu}</small>
  </div>
);
Angka.propTypes = {
  label: PropTypes.string.isRequired, nilai: PropTypes.string.isRequired, satuan: PropTypes.string, bantu: PropTypes.string.isRequired,
  kecil: PropTypes.bool, selisih: PropTypes.node,
};

const Pintasan = ({ jumlah, judul, bantu, tujuan, onPergi }) => (
  <button type="button" className="lb-ct" onClick={() => onPergi(tujuan)}>
    <span className="n">{jumlah}</span>
    <span className="t"><b>{judul}</b><small>{bantu}</small></span>
    <IkonLaporan nama="chev" s={16} w={2} />
  </button>
);
Pintasan.propTypes = {
  jumlah: PropTypes.number.isRequired, judul: PropTypes.string.isRequired, bantu: PropTypes.string.isRequired,
  tujuan: PropTypes.string.isRequired, onPergi: PropTypes.func.isRequired,
};

const KartuRingkasanBulanan = ({ ringkasan, onPergi }) => {
  const { gerbang, mapel } = ringkasan;
  const labelLalu = ringkasan.bulanSebelumnya ? labelBulanPanjang(ringkasan.bulanSebelumnya) : null;
  const tanpaPindai = gerbang.persen === null;
  const alasanTanpaAngka = ringkasan.hariIniMenunggu ? MENUNGGU : TANPA_PINDAI;
  // Server baru memisahkan Hadir (tepat waktu) dan Terlambat; server lama atau angka tak konsisten memakai tata letak lama.
  const pisah = pemisahanHadir(gerbang);
  const bantuGerbang = pisah
    ? `${tulisAngka(pisah.tepatWaktu)} hadir tepat waktu, ${tulisAngka(pisah.terlambat)} terlambat, dari ${tulisAngka(gerbang.kesempatan)} kesempatan, ${tulisAngka(gerbang.murid)} murid`
    : `${tulisAngka(gerbang.hadir)} hadir dari ${tulisAngka(gerbang.kesempatan)} kesempatan, ${tulisAngka(gerbang.murid)} murid`;
  return (
    <section className="kt lb-c" aria-label={`Ringkasan ${ringkasan.label}`}>
      <div className="kx-hd">
        <div>
          <h2>{`Ringkasan ${ringkasan.label}`}</h2>
          <p className="kx-sb">{labelLalu ? `Dibandingkan dengan ${labelLalu}` : 'Belum bisa dibandingkan dengan bulan lain'}</p>
        </div>
        {ringkasan.sementara && <TagLaporan jenis="w" teks="Sementara" ikon="cal" />}
      </div>
      <div className="lb-sg">
        <div className="lb-tile">
          <div className="lb-th"><span className="lb-ti"><IkonLaporan nama="door" s={18} w={1.8} /></span><h3>Gerbang</h3></div>
          <Angka
            label="Kehadiran di gerbang"
            nilai={persenTampil(gerbang.persen)}
            satuan={tanpaPindai ? undefined : '%'}
            bantu={tanpaPindai ? alasanTanpaAngka : bantuGerbang}
            selisih={<Selisih selisih={ringkasan.selisih.gerbang} labelLalu={labelLalu} />}
          />
          {pisah && !tanpaPindai && (
            <Angka label="Terlambat" kecil nilai={tulisAngka(pisah.terlambat)} bantu={gerbang.keteranganPersen} />
          )}
          <Angka
            label="Hari wajib memindai" kecil nilai={tulisAngka(gerbang.hariWajib)}
            bantu={`Dari ${tulisAngka(gerbang.hariSekolah)} hari sekolah di kalender`}
          />
        </div>
        <div className="lb-tile">
          <div className="lb-th"><span className="lb-ti"><IkonLaporan nama="book" s={18} w={1.8} /></span><h3>Mata pelajaran</h3></div>
          <Angka
            label="Absensi mata pelajaran terisi"
            nilai={persenTampil(mapel.persen)}
            satuan={mapel.persen === null ? undefined : '%'}
            bantu={`${tulisAngka(mapel.slotTerisi)} dari ${tulisAngka(mapel.slotTerjadwal)} jam pelajaran terjadwal`}
            selisih={<Selisih selisih={ringkasan.selisih.mapel} labelLalu={labelLalu} />}
          />
          <Angka
            label="Guru yang jadwalnya terisi absensi" kecil nilai={`${tulisAngka(mapel.guruMengisi)} dari ${tulisAngka(mapel.guruTerjadwal)}`}
            bantu="Guru yang punya jadwal mengajar bulan ini"
          />
        </div>
      </div>
      <div className="lb-cts">
        <Pintasan
          jumlah={ringkasan.jumlahTemuan} judul="Temuan" tujuan={ID_TEMUAN} onPergi={onPergi}
          bantu={ringkasan.jumlahPerhatian ? `${ringkasan.jumlahPerhatian} perlu perhatian` : 'Semua bersifat informasi'}
        />
        <Pintasan
          jumlah={ringkasan.jumlahPertanyaan} judul="Pertanyaan" tujuan={ID_PERTANYAAN} onPergi={onPergi}
          bantu={ringkasan.jumlahPertanyaan ? 'Perlu dijawab pihak sekolah' : 'Tidak ada yang menunggu'}
        />
      </div>
      {ringkasan.catatan.length > 0 && (
        <div className="lb-nts" role="note" aria-label="Catatan pembacaan">
          {ringkasan.catatan.map((c) => (
            <div className="lb-nt" key={c.kode}><IkonLaporan nama="alr" s={18} w={1.9} /><span>{c.kalimat}</span></div>
          ))}
        </div>
      )}
    </section>
  );
};

KartuRingkasanBulanan.propTypes = {
  ringkasan: PropTypes.shape({
    label: PropTypes.string, bulanSebelumnya: PropTypes.string, sementara: PropTypes.bool, gerbang: PropTypes.object,
    mapel: PropTypes.object, selisih: PropTypes.object, jumlahTemuan: PropTypes.number, jumlahPerhatian: PropTypes.number,
    jumlahPertanyaan: PropTypes.number, catatan: PropTypes.array, hariIniMenunggu: PropTypes.bool,
  }).isRequired,
  onPergi: PropTypes.func.isRequired,
};

export default KartuRingkasanBulanan;
