import PropTypes from 'prop-types';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { formatTanggal, geserBulan, NAMA_BULAN } from 'src/components/wali-mobile/mobileConfig';
import Info from 'src/apps/wali/dasbor/Info';
import { KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { KEPALA_HARI, NAMA_STATUS, susunKalender, urutanBulan } from './dataKehadiran';
import { GAYA_STATUS } from './gayaStatus';
import { PENJELASAN } from './penjelasan';

const LEGENDA = ['hadir', 'telat', 'izin', 'sakit', 'tk'];

const Sel = ({ sel, hariIni, pilih, onPilih }) => {
  const { iso, tanggal, jenis, catatan } = sel;
  const gaya = catatan && GAYA_STATUS[catatan.kode];
  const isi = (
    <>
      <span className="top">
        <span className="n">{tanggal}</span>
        {gaya && <span className="ci"><gaya.Ikon size={14} stroke={2} aria-hidden="true" /></span>}
      </span>
      {catatan && <span className="cs"><i>{catatan.label}</i></span>}
    </>
  );
  // Hanya hari bercatatan dan hari ini yang bisa dipilih di kalender; tanggal lain lewat pemilih tanggal.
  if (!catatan && iso !== hariIni) return <div className={`cl c-${jenis}`} aria-hidden="true">{isi}</div>;
  const keterangan = catatan ? catatan.label : 'belum ada catatan';
  return (
    <button
      type="button"
      className={`cl c-${jenis}${iso === pilih ? ' sel' : ''}${iso === hariIni ? ' today' : ''}`}
      aria-pressed={iso === pilih}
      aria-label={`${formatTanggal(iso, { hari: true })}: ${keterangan}`}
      onClick={() => onPilih(iso)}
    >
      {isi}
    </button>
  );
};
Sel.propTypes = { sel: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired, pilih: PropTypes.string, onPilih: PropTypes.func.isRequired };

export const KartuKalender = ({ query, bulan, peta, hariIni, pilih, awal, onBulan, onPilih }) => {
  const kalender = susunKalender(bulan, peta, hariIni);
  const akhir = { year: Number(hariIni.slice(0, 4)), month: Number(hariIni.slice(5, 7)) };
  return (
    <section className="kt has-inf cal" aria-labelledby="h-cal">
      <Info {...PENJELASAN.kalender} />
      <div className="kt-h">
        <h2 id="h-cal">Kalender kehadiran</h2>
        <div className="mnav">
          <button type="button" className="ib" aria-label="Bulan sebelumnya" disabled={urutanBulan(bulan) <= urutanBulan(awal)} onClick={() => onBulan(geserBulan(bulan, -1))}>
            <IconChevronLeft size={18} stroke={1.8} aria-hidden="true" />
          </button>
          <span className="mn" aria-live="polite">{`${NAMA_BULAN[bulan.month - 1]} ${bulan.year}`}</span>
          <button type="button" className="ib" aria-label="Bulan berikutnya" disabled={urutanBulan(bulan) >= urutanBulan(akhir)} onClick={() => onBulan(geserBulan(bulan, 1))}>
            <IconChevronRight size={18} stroke={1.8} aria-hidden="true" />
          </button>
        </div>
      </div>
      <KeadaanPantau query={query} tinggi={420}>
        {() => (
          <>
            <div className="cal-h" aria-hidden="true">{KEPALA_HARI.map((h) => <span key={h}>{h}</span>)}</div>
            <div className="cal-g">
              {Array.from({ length: kalender.geser }, (_, i) => <div key={`x${i}`} className="cl x" aria-hidden="true" />)}
              {kalender.sel.map((s) => <Sel key={s.iso} sel={s} hariIni={hariIni} pilih={pilih} onPilih={onPilih} />)}
            </div>
            <ul className="leg">
              {LEGENDA.map((k) => {
                const { Ikon } = GAYA_STATUS[k];
                return (
                  <li key={k} className={`lg-${k}`}>
                    <span><Ikon size={13} stroke={2} aria-hidden="true" /></span>
                    {NAMA_STATUS[k]}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </KeadaanPantau>
    </section>
  );
};
KartuKalender.propTypes = {
  query: PropTypes.object.isRequired, bulan: PropTypes.object.isRequired, peta: PropTypes.object.isRequired,
  hariIni: PropTypes.string.isRequired, pilih: PropTypes.string, awal: PropTypes.object.isRequired,
  onBulan: PropTypes.func.isRequired, onPilih: PropTypes.func.isRequired,
};
