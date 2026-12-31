// Kalender satu bulan dan keterangan warnanya. Sabtu dan hari libur tidak dinonaktifkan: tidak ada data kalender
// sekolah, hanya Minggu yang diredupkan.
import PropTypes from 'prop-types';
import { IconAlertTriangle, IconChevronLeft, IconChevronRight, IconClock, IconFileText, IconMedicalCross, IconX } from '@tabler/icons-react';
import { namaBulan, selBulan, tanggalPanjang } from './dataKalender';

const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const JENIS = [
  ['izin', IconFileText, 'Izin'],
  ['sakit', IconMedicalCross, 'Sakit'],
  ['tunggu', IconClock, 'Menunggu'],
  ['tolak', IconX, 'Ditolak'],
  ['tk', IconAlertTriangle, 'Tanpa keterangan'],
];
const IKON = Object.fromEntries(JENIS.map(([kode, ikon]) => [kode, ikon]));

const labelSel = (s) => {
  if (s.izin) return `${tanggalPanjang(s.iso)}, ${s.izin.jenis.toLowerCase()} ${s.izin.status.toLowerCase()}`;
  return `${tanggalPanjang(s.iso)}, ${s.jenis === 'tk' ? 'tanpa keterangan' : 'belum ada pengajuan'}`;
};

const KalenderIzin = ({ bulan, batas = null, daftar, tk, hariIni, terpilih, onPilih, onBulan }) => {
  const { kosongAwal, sel, jumlah } = selBulan({ bulan, daftar, tk, hariIni });
  return (
    <section className="kt izkal" aria-labelledby="h-izkal">
      <div className="izcal-h">
        <button type="button" className="ib" aria-label="Bulan sebelumnya" disabled={Boolean(batas) && bulan <= batas.awal} onClick={() => onBulan(-1)}>
          <IconChevronLeft size={20} stroke={1.8} aria-hidden="true" />
        </button>
        <h2 id="h-izkal" aria-live="polite">{`${namaBulan(bulan)} ${bulan.slice(0, 4)}`}</h2>
        <button type="button" className="ib" aria-label="Bulan berikutnya" disabled={Boolean(batas) && bulan >= batas.akhir} onClick={() => onBulan(1)}>
          <IconChevronRight size={20} stroke={1.8} aria-hidden="true" />
        </button>
      </div>
      <div className="izgrid izdow" aria-hidden="true">{HARI.map((h) => <span key={h}>{h}</span>)}</div>
      <div className="izgrid">
        {Array.from({ length: kosongAwal }, (_, i) => <span key={`k${i}`} />)}
        {sel.map((s) => {
          const Ikon = IKON[s.jenis];
          return (
            <button
              type="button"
              key={s.iso}
              className={['izd', s.jenis, s.minggu && !s.jenis && 'off', s.hariIni && 'hari'].filter(Boolean).join(' ')}
              aria-pressed={s.iso === terpilih}
              aria-label={labelSel(s)}
              onClick={() => onPilih(s.iso)}
            >
              <span>{s.tgl}</span>
              {Ikon && <Ikon size={13} stroke={2.2} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <div className="izket">
        <h3>{`Hari di bulan ${namaBulan(bulan)}`}</h3>
        <ul className="izleg">
          {JENIS.map(([kode, ikon, nama]) => {
            const Ikon = ikon;
            return (
              <li key={kode} className={`${kode}${jumlah[kode] ? '' : ' nol'}`}>
                <span className="ik" aria-hidden="true"><Ikon size={14} stroke={2.2} /></span>
                <span className="nm">{nama}</span>
                <b>{jumlah[kode]}<small> hari</small></b>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
};
KalenderIzin.propTypes = {
  bulan: PropTypes.string.isRequired,
  daftar: PropTypes.array.isRequired,
  tk: PropTypes.array.isRequired,
  hariIni: PropTypes.string.isRequired,
  terpilih: PropTypes.string.isRequired,
  batas: PropTypes.shape({ awal: PropTypes.string, akhir: PropTypes.string }),
  onPilih: PropTypes.func.isRequired,
  onBulan: PropTypes.func.isRequired,
};

export default KalenderIzin;
