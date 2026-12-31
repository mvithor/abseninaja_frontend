// Ringkasan rekap pegawai menurut rancangan (.kh-sp): lingkaran hadir dan empat angka yang sekaligus menyaring daftar.
// Angka yang tidak dikirim server tampil "-", bukan 0. Hari libur ditampilkan sebagai keterangan, tanpa angka.
import PropTypes from 'prop-types';
import Ikon from './desain/Ikon.jsx';
import './desain/kx2.css';
import { LABEL_TANPA_KETERANGAN, LABEL_TANPA_PULANG, formatTanggal, jumlahPositif } from '../presensi-pegawai/aturanPresensi.js';
import { angkaRekap as angka, susunHadirPegawai } from './aturanRekapPegawai.js';

const tulis = (nilai) => (nilai === null ? '-' : nilai.toLocaleString('id-ID'));
const R = 30;
const KELILING = 2 * Math.PI * R;

const UBIN = [
  ['TERLAMBAT', 'Terlambat', 'clock', 'terlambat'],
  ['IZIN', 'Izin', 'dok', 'izin'],
  ['SAKIT', 'Sakit', 'plus', 'sakit'],
  ['BELUM_PRESENSI', 'Belum presensi', 'tanya', 'alpa'],
];

const RingkasanPegawai = ({ ringkasan, tanggal, libur, status, onStatus, keterangan, tanpaPulang }) => {
  if (libur) {
    const jumlah = angka(ringkasan, 'total');
    return (
      <div className="kx-hol" role="status">
        <span className="ico"><Ikon nama="cal" s={22} /></span>
        <div>
          <b>Tanggal ini hari libur.</b>
          <span>{`${formatTanggal(tanggal)}. ${jumlah === null ? 'Pegawai' : `${jumlah} pegawai`} libur, tidak ada catatan presensi.`}</span>
        </div>
      </div>
    );
  }
  const h = susunHadirPegawai(ringkasan);
  const bagian = h.persen === null ? 0 : h.persen / 100;
  const alih = (kunci) => onStatus(status === kunci ? '' : kunci);
  // Keduanya bagian dari angka yang sudah tampil (Belum presensi dan hadir), jadi tidak dijumlahkan ke total.
  const tanpaKeterangan = jumlahPositif(ringkasan?.TANPA_KETERANGAN);
  const tidakPulang = jumlahPositif(tanpaPulang);
  return (
    <div className="kh-sp va">
      <button type="button" className="kh-hero" aria-pressed={status === 'MASUK'} onClick={() => alih('MASUK')}>
        <svg className="kh-rg" width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
          <circle cx="38" cy="38" r={R} fill="none" stroke="var(--m100)" strokeWidth="8" />
          {h.persen > 0 && <circle cx="38" cy="38" r={R} fill="none" stroke="var(--m500)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${KELILING * bagian} ${KELILING}`} transform="rotate(-90 38 38)" />}
        </svg>
        <span className="tx">
          <small>Pegawai hadir</small>
          <b>{tulis(h.hadir)}<em>{` dari ${tulis(h.total)}`}</em></b>
          <span>
            {h.persen === null
              ? keterangan ?? 'Belum ada data kehadiran'
              : `${h.persen.toLocaleString('id-ID')}% hadir${h.terlambat === null ? '' : `, ${h.terlambat} di antaranya terlambat`}${tidakPulang ? `, ${tidakPulang} ${LABEL_TANPA_PULANG.toLowerCase()}` : ''}`}
          </span>
        </span>
      </button>
      <div className="kh-side">
        {UBIN.map(([kunci, label, ikon, nada]) => (
          <button type="button" className="kh-it" key={kunci} aria-pressed={status === kunci} onClick={() => alih(kunci)}>
            <span className="kh-ti" style={{ background: `var(--${nada}-l)`, color: `var(--${nada}-t)` }}><Ikon nama={ikon} s={18} w={1.9} /></span>
            <span className="tx">
              <small>{label}</small>
              <b>
                {tulis(angka(ringkasan, kunci))}
                {kunci === 'BELUM_PRESENSI' && tanpaKeterangan && <em>{` termasuk ${tanpaKeterangan} ${LABEL_TANPA_KETERANGAN.toLowerCase()}`}</em>}
              </b>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

RingkasanPegawai.propTypes = {
  ringkasan: PropTypes.object, tanggal: PropTypes.string.isRequired, libur: PropTypes.bool.isRequired,
  status: PropTypes.string.isRequired, onStatus: PropTypes.func.isRequired, keterangan: PropTypes.string, tanpaPulang: PropTypes.number,
};

export default RingkasanPegawai;
