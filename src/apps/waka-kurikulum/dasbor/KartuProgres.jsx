// Progres per jenis dokumen (.wprog): kolom bertumpuk (di atas garis sudah diunggah, di bawah belum) dan rincian jenis
// yang dipilih. Legenda membuka Daftar Guru yang tersaring ke status itu.
import PropTypes from 'prop-types';
import Kartu from '../tampilan/Kartu.jsx';
import IkonWaka from '../tampilan/IkonWaka.jsx';
import { KeadaanKosong } from '../tampilan/Keadaan.jsx';
import {
  SEGMEN, persen, ringkasKolom, teksTenggat, terunggah, tinggiSegmen, ukuranKolom,
} from './aturanDasborWaka.js';

const ATAS = ['perlu_revisi', 'menunggu_validasi', 'disetujui'];
const kelasSegmen = Object.fromEntries(SEGMEN.map((s) => [s.kode, s.kelas]));

const Kolom = ({ q, ukuran, dipilih, arsip, onPilih }) => {
  const { atas, bawah, unit } = ukuran;
  const segmen = (kode) => (q.x[kode] ? <i key={kode} className={kelasSegmen[kode]} style={{ height: tinggiSegmen(q.x[kode], unit) }} /> : null);
  const lewat = Boolean(q.x.belum_unggah && q.tenggat?.lewat && !arsip);
  // Ponsel: hanya kata pertama ("Modul", seperti rancangan); nama penuh ada di nama tombol dan kartu rincian.
  const [kata, ...sisaKata] = q.singkat.split(' ');
  return (
    <li>
      <button
        type="button"
        className={dipilih ? 'wcol on' : 'wcol'}
        aria-pressed={dipilih}
        aria-label={ringkasKolom(q)}
        onClick={() => onPilih(q.kode)}
      >
        <span className="wup" style={{ minHeight: atas * unit }}>{ATAS.map(segmen)}</span>
        <span className="wbase" />
        {bawah > 0 && <span className="wdn" style={{ minHeight: bawah * unit }}>{segmen('belum_unggah')}</span>}
      </button>
      <span className="wlb">
        <b>{kata}{sisaKata.length > 0 && <span className="wlx"> {sisaKata.join(' ')}</span>}</b>
        <span>
          {lewat && <em title="Tenggat lewat"><IkonWaka nama="alert" s={13} w={2} /></em>}
          <span>{terunggah(q.x)}/<wbr />{q.x.total}</span>
        </span>
      </span>
      <span className="wtip" aria-hidden="true">
        <span className="wtt"><b>{q.singkat}</b><b>{q.x.total}</b></span>
        {SEGMEN.map((s) => (
          <span key={s.kode}><i className={s.kelas} />{s.label}<b>{q.x[s.kode] || 0}</b></span>
        ))}
      </span>
    </li>
  );
};

Kolom.propTypes = {
  q: PropTypes.object.isRequired, ukuran: PropTypes.object.isRequired, dipilih: PropTypes.bool.isRequired,
  arsip: PropTypes.bool, onPilih: PropTypes.func.isRequired,
};

const KartuProgres = ({
  ringkasan, daftar, dipilih, onPilih, arsip, semester, diperbarui, onBukaStatus, onBukaJenis,
}) => {
  const total = ringkasan?.total || 0;
  const info = {
    teks: 'Satu batang untuk satu jenis dokumen. Di atas garis dokumen yang sudah diunggah (disetujui, menunggu '
      + 'validasi, atau perlu revisi), di bawah garis yang belum. Tiap penugasan guru (satu mata pelajaran di satu kelas) '
      + 'wajib punya semua jenisnya.',
    sumber: 'Penugasan mata pelajaran dan unggahan guru',
    diperbarui,
  };
  const sub = semester ? `Semester ${semester}` : undefined;

  if (!total || daftar.length === 0) {
    return (
      <Kartu judul="Progres per jenis dokumen" sub={sub} info={info}>
        <KeadaanKosong
          ikon="buku"
          judul="Belum ada dokumen perangkat ajar"
          teks="Dokumen muncul otomatis setelah guru memiliki penugasan mapel di semester ini."
        />
      </Kartu>
    );
  }

  const ukuran = ukuranKolom(daftar);
  const terpilih = daftar.find((q) => q.kode === dipilih) ?? daftar[0];
  const belum = terpilih.x.belum_unggah || 0;

  return (
    <div className="wg2 wprog">
      <Kartu judul="Progres per jenis dokumen" sub={sub} info={info} kelas="wgraf">
        <p className="wbig"><b>{terunggah(ringkasan)}</b><span>dari {total} dokumen diunggah</span></p>
        <ul className="wcols" style={{ gridTemplateColumns: `repeat(${daftar.length}, minmax(0, 1fr))` }}>
          {daftar.map((q) => (
            <Kolom key={q.kode} q={q} ukuran={ukuran} dipilih={q.kode === terpilih.kode} arsip={arsip} onPilih={onPilih} />
          ))}
        </ul>
        <ul className="wlg" aria-label="Keterangan warna, buka daftar guru per status">
          {SEGMEN.map((s) => (
            <li key={s.kode}>
              <button type="button" onClick={() => onBukaStatus(s.kode)}>
                <i className={s.kelas} aria-hidden="true" />
                <span>{s.label}</span>
                <b>{ringkasan[s.kode] || 0}</b>
              </button>
            </li>
          ))}
        </ul>
        <p className="wcap">
          {ukuran.bawah
            ? 'Di atas garis sudah diunggah, di bawah garis belum. Ketuk batang untuk melihat rinciannya.'
            : 'Semua dokumen sudah diunggah. Ketuk batang untuk melihat rinciannya.'}
        </p>
      </Kartu>

      <Kartu judul={terpilih.label} sub={teksTenggat(terpilih, { arsip })} kelas="wsrc" aria-live="polite">
        <ul className="wsl">
          {SEGMEN.slice(0, 3).map((s) => (
            <li key={s.kode}>
              <span className="wsr"><i className={s.kelas} /><span>{s.label}</span><b>{terpilih.x[s.kode] || 0}</b></span>
              <span className="wsg" aria-hidden="true">
                <i className={s.kelas} style={{ width: `${persen(terpilih.x[s.kode] || 0, terpilih.x.total)}%` }} />
              </span>
            </li>
          ))}
        </ul>
        <p className="wsr wsb">
          <i className="sB" /><span>Belum diunggah</span>
          <b>{belum} <small>({persen(belum, terpilih.x.total)}%)</small></b>
        </p>
        <button type="button" className="dabt lunak" onClick={() => onBukaJenis(terpilih.kode)}>
          Buka daftar guru
          <IkonWaka nama="panah" s={16} />
        </button>
      </Kartu>
    </div>
  );
};

KartuProgres.propTypes = {
  ringkasan: PropTypes.object,
  daftar: PropTypes.array.isRequired,
  dipilih: PropTypes.string,
  onPilih: PropTypes.func.isRequired,
  arsip: PropTypes.bool,
  semester: PropTypes.string,
  diperbarui: PropTypes.string,
  onBukaStatus: PropTypes.func.isRequired,
  onBukaJenis: PropTypes.func.isRequired,
};

export default KartuProgres;
