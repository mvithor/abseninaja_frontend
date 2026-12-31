// Tab Ujian: kalender ujian dan daftar ujian anak terpilih. Server belum mengirim jam, ruang, mata pelajaran, atau guru,
// jadi tiap ujian memakai keadaan "Jadwal per mata pelajaran menyusul". "Ingatkan saya" tidak punya data dan tidak tampil.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { IconArrowRight, IconChevronDown, IconChevronLeft, IconChevronRight, IconClock, IconFileText } from '@tabler/icons-react';
import { formatTanggal, geserBulan, NAMA_BULAN } from 'src/components/wali-mobile/mobileConfig';
import Info from 'src/apps/wali/dasbor/Info';
import { URL_WALI } from 'src/apps/wali/navWali';
import BilahAnak from 'src/apps/wali/kehadiran/BilahAnak';
import { bulanDari, KEPALA_HARI, urutanBulan } from 'src/apps/wali/kehadiran/dataKehadiran';
import { susunPekan, tanggalPendek } from './dataJadwal';
import { batasBulan, hitungLagi, kalenderUjian, ujianAnak } from './dataUjianPiket';
import { useUjianAnak } from './useUjianPiket';
import KartuKosong from './KartuKosong';
import KeadaanAnak from './KeadaanAnak';
import Pekan from './Pekan';
import { PENJELASAN } from './penjelasan';

const Sel = ({ sel, hariIni }) => {
  const { iso, tanggal, ujian } = sel;
  let jenis = 'hadir0';
  if (ujian) jenis = 'uj';
  else if (sel.akhirPekan) jenis = 'akhirpekan';
  const tanda = ujian ? { role: 'img', 'aria-label': `${formatTanggal(iso, { hari: true })}: ${ujian.join(', ')}` } : {};
  return (
    <div className={`cl c-${jenis}${iso === hariIni ? ' today' : ''}`} {...tanda}>
      <span className="top">
        <span className="n">{tanggal}</span>
        {ujian && <span className="ci"><IconFileText size={14} stroke={2} aria-hidden="true" /></span>}
      </span>
      {ujian && <span className="cs"><i>Ujian</i></span>}
    </div>
  );
};
Sel.propTypes = { sel: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired };

const KalenderUjian = ({ ujian, hariIni }) => {
  const [bulan, setBulan] = useState(() => bulanDari(hariIni));
  const { awal, akhir } = batasBulan(ujian, hariIni);
  const kalender = kalenderUjian(bulan, ujian);
  return (
    <section className="kt has-inf cal" aria-labelledby="h-jc">
      <Info {...PENJELASAN.kalenderUjian} />
      <div className="kt-h">
        <h2 id="h-jc">Kalender ujian</h2>
        <div className="mnav">
          <button type="button" className="ib" aria-label="Bulan sebelumnya" disabled={urutanBulan(bulan) <= urutanBulan(awal)} onClick={() => setBulan(geserBulan(bulan, -1))}>
            <IconChevronLeft size={18} stroke={1.8} aria-hidden="true" />
          </button>
          <span className="mn" aria-live="polite">{`${NAMA_BULAN[bulan.month - 1]} ${bulan.year}`}</span>
          <button type="button" className="ib" aria-label="Bulan berikutnya" disabled={urutanBulan(bulan) >= urutanBulan(akhir)} onClick={() => setBulan(geserBulan(bulan, 1))}>
            <IconChevronRight size={18} stroke={1.8} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="cal-h" aria-hidden="true">{KEPALA_HARI.map((h) => <span key={h}>{h}</span>)}</div>
      <div className="cal-g">
        {Array.from({ length: kalender.geser }, (_, i) => <div key={`x${i}`} className="cl x" aria-hidden="true" />)}
        {kalender.sel.map((s) => <Sel key={s.iso} sel={s} hariIni={hariIni} />)}
      </div>
      <ul className="leg">
        <li className="lg-uj">
          <span><IconFileText size={13} stroke={2} aria-hidden="true" /></span>
          Hari ujian
        </li>
      </ul>
    </section>
  );
};
KalenderUjian.propTypes = { ujian: PropTypes.array.isRequired, hariIni: PropTypes.string.isRequired };

const BarisUjian = ({ ujian, hariIni, lalu, anakId }) => {
  const [bulan, tanggal] = [tanggalPendek(ujian.mulai).split(' ')[1], Number(ujian.mulai.slice(8))];
  return (
    <li className={`uj${lalu ? ' lalu' : ''}`}>
      <span className="db" aria-hidden="true"><i>{bulan}</i><b>{tanggal}</b></span>
      <div className="tx">
        <div className="tt">{ujian.judul}</div>
        <div className="mt">
          <span>{ujian.rentang}</span>
          {!lalu && (
            <span>
              <IconClock size={14} stroke={1.8} aria-hidden="true" />
              Jadwal per mata pelajaran menyusul
            </span>
          )}
          {ujian.perkiraan && <span className="tg">Tanggal perkiraan</span>}
        </div>
        {ujian.jenis && ujian.jenis !== ujian.judul && <div className="mt"><span>{ujian.jenis}</span></div>}
      </div>
      <div className="ur">
        {lalu ? (
          <Link className="lnk" to={`${URL_WALI}/nilai?${new URLSearchParams({ anak: anakId })}`} aria-label={`Lihat nilai: ${ujian.judul}`}>
            Lihat nilai
            <IconArrowRight size={16} stroke={1.8} aria-hidden="true" />
          </Link>
        ) : (
          <span className="tg next">{hitungLagi(ujian.mulai, hariIni)}</span>
        )}
      </div>
    </li>
  );
};
BarisUjian.propTypes = { ujian: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired, lalu: PropTypes.bool, anakId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired };

const DaftarUjian = ({ akan, lalu, hariIni, anakId }) => {
  const [buka, setBuka] = useState(false);
  return (
    <section className="kt has-inf" aria-labelledby="h-uj">
      <Info {...PENJELASAN.ujian} />
      <div className="kt-h">
        <div>
          <h2 id="h-uj">Jadwal ujian</h2>
          <div className="ket">{akan.length ? `${akan.length} ujian akan datang` : 'Belum ada ujian yang akan datang'}</div>
        </div>
      </div>
      {akan.length ? (
        <ul className="rl ujl">
          {akan.map((u) => <BarisUjian key={u.id} ujian={u} hariIni={hariIni} anakId={anakId} />)}
        </ul>
      ) : (
        <div className="kosong sm">
          <span className="ki"><IconFileText size={22} stroke={1.8} aria-hidden="true" /></span>
          <b>Tidak ada ujian dalam waktu dekat</b>
          <span>Jadwal berikutnya muncul setelah sekolah menerbitkannya.</span>
        </div>
      )}
      {lalu.length > 0 && (
        <>
          <div className="kt-f">
            <button type="button" className="lnk ujl-buka" aria-expanded={buka} onClick={() => setBuka(!buka)}>
              {`Sudah lewat (${lalu.length})`}
              <IconChevronDown size={16} stroke={1.8} aria-hidden="true" />
            </button>
          </div>
          {buka && (
            <ul className="rl ujl">
              {lalu.map((u) => <BarisUjian key={u.id} ujian={u} hariIni={hariIni} anakId={anakId} lalu />)}
            </ul>
          )}
        </>
      )}
    </section>
  );
};
DaftarUjian.propTypes = {
  akan: PropTypes.array.isRequired, lalu: PropTypes.array.isRequired, hariIni: PropTypes.string.isRequired, anakId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
};

const TabUjian = ({ daftar, anak, pilih, hariIni }) => {
  const q = useUjianAnak(anak.id);
  return (
    <>
      <BilahAnak daftar={daftar} anak={anak} pilih={pilih}>
        <Pekan pekan={susunPekan(hariIni)} />
      </BilahAnak>
      <KeadaanAnak query={q} panggil={anak.panggil}>
        {(data) => {
          const ujian = ujianAnak(data, anak.id, hariIni);
          if (!ujian) return <KartuKosong ikon={IconFileText} judul="Ujian belum bisa ditampilkan" teks={`Data ujian ${anak.panggil} belum tersedia di halaman ini.`} />;
          if (!ujian.akan.length && !ujian.lalu.length) {
            return <KartuKosong ikon={IconFileText} judul="Belum ada jadwal ujian" teks="Jadwal ujian muncul di sini setelah sekolah menerbitkannya." />;
          }
          return (
            <div className="jg2">
              <KalenderUjian ujian={[...ujian.akan, ...ujian.lalu]} hariIni={hariIni} />
              <DaftarUjian akan={ujian.akan} lalu={ujian.lalu} hariIni={hariIni} anakId={anak.id} />
            </div>
          );
        }}
      </KeadaanAnak>
    </>
  );
};
TabUjian.propTypes = {
  daftar: PropTypes.array.isRequired, anak: PropTypes.object.isRequired, pilih: PropTypes.func.isRequired, hariIni: PropTypes.string.isRequired,
};

export default TabUjian;
