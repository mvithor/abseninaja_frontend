// Kolom kiri halaman Kehadiran: rekap semester dan hal yang perlu perhatian.
import PropTypes from 'prop-types';
import Info from 'src/apps/wali/dasbor/Info';
import { KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { NAMA_STATUS, ringkasRekap } from './dataKehadiran';
import { PENJELASAN } from './penjelasan';
import { GAYA_STATUS } from './gayaStatus';
import TagHadir from './TagHadir';

const URUTAN = ['hadir', 'telat', 'izin', 'sakit', 'tk', 'lain'];

const IsiRekap = ({ respons }) => {
  const r = ringkasRekap(respons);
  if (!r.total) return <p className="catatan">Belum ada data kehadiran pada semester ini.</p>;
  // 'Lainnya' (status buatan sekolah) hanya tampil bila memang ada.
  const baris = URUTAN.filter((k) => k !== 'lain' || r.lain);
  return (
    <>
      <div className="rk-big">
        <span className="big3">{`${r.persen}%`}</span>
        <span>{`kehadiran dari ${r.total} hari sekolah`}</span>
      </div>
      <div className="stk" role="img" aria-label={baris.map((k) => `${NAMA_STATUS[k]} ${r[k]} hari`).join(', ')}>
        {baris.map((k) => (r[k] ? <i key={k} className={k} style={{ flex: `${r[k]} 1 0` }} title={`${NAMA_STATUS[k]} ${r[k]} hari`} /> : null))}
      </div>
      <ul className="rk-l">
        {baris.map((k) => (
          <li key={k}>
            <TagHadir kode={k} />
            <span><b>{r[k]}</b> hari</span>
          </li>
        ))}
      </ul>
    </>
  );
};
IsiRekap.propTypes = { respons: PropTypes.object };

export const KartuRekap = ({ query }) => (
  <section className="kt has-inf rk" aria-labelledby="h-rk">
    <div className="kt-h"><h2 id="h-rk">Rekap semester ini</h2></div>
    <Info {...PENJELASAN.rekap} />
    <KeadaanPantau query={query} tinggi={260}>
      {(d) => <IsiRekap respons={d} />}
    </KeadaanPantau>
  </section>
);
KartuRekap.propTypes = { query: PropTypes.object.isRequired };

export const KartuPerhatian = ({ butir, panggil, onLihat }) => {
  if (!butir.length) return null;
  return (
    <section className="kt has-inf" aria-labelledby="h-ph">
      <Info {...PENJELASAN.perhatian} />
      <div className="kt-h">
        <div>
          <h2 id="h-ph">Perlu perhatian</h2>
          <div className="ket">{`Ringkasan semester ${panggil}`}</div>
        </div>
      </div>
      <ul className="rl">
        {butir.map((b) => {
          const { Ikon } = GAYA_STATUS[b.ikon];
          return (
            <li key={b.id} className="row">
              <span className={`ico${b.buruk ? ' bad' : ''}`} aria-hidden="true"><Ikon size={18} stroke={1.8} /></span>
              <div className="tx">
                <div className="tt">{b.judul}</div>
                <div className="mt"><span>{b.rinci}</span></div>
              </div>
              {b.hari && (
                <button type="button" className="lnk" onClick={() => onLihat(b.hari)}>Lihat</button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
KartuPerhatian.propTypes = { butir: PropTypes.array.isRequired, panggil: PropTypes.string.isRequired, onLihat: PropTypes.func.isRequired };
