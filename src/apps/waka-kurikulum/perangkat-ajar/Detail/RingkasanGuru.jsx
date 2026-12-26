// Kolom kiri rincian guru (.wds): ringkasan kelengkapan dan pemilih penugasan.
import PropTypes from 'prop-types';
import LabelStatus from '../../tampilan/LabelStatus.jsx';
import { BatangLengkap, LegendaSegmen, Segmen } from '../List/SegmenStatus.jsx';
import { ringkasPenugasan } from './detailGuru.js';

const RingkasanGuru = ({ persen, ringkasan, penugasanList, dipilih, onPilih, aksi }) => {
  const r = ringkasan || {};
  const ada = (r.total || 0) - (r.belum_unggah || 0);
  const mapel = [...new Set(penugasanList.map((p) => p.mapel?.nama).filter(Boolean))];

  return (
    <aside className="wds" aria-label="Ringkasan guru">
      <section className="kt wsum">
        <div className="wsum-h">
          <span className="wdh-t">Kelengkapan</span>
          {r.terlambat > 0 && <LabelStatus nada="l" teks={`${r.terlambat} dokumen terlambat`} />}
        </div>
        <div className="wsum-p">
          <b>{Math.round(Number(persen) || 0)}%</b>
          <small>{ada} dari {r.total || 0} dokumen sudah diunggah</small>
        </div>
        <BatangLengkap r={r} />
        <LegendaSegmen r={r} />
        {mapel.length > 0 && (
          <div className="wsum-m">
            <span className="wdh-t">Mengampu</span>
            <div className="wtags">
              {mapel.map((nama) => <span className="wmp" key={nama}>{nama}</span>)}
            </div>
          </div>
        )}
        {aksi}
      </section>

      {penugasanList.length > 0 && (
        <section className="kt wpl-w">
          <h2 className="wdh-t">Penugasan</h2>
          <div className="wpl" role="group" aria-label="Pilih penugasan">
            <button type="button" className="wpn" aria-pressed={dipilih === null} onClick={() => onPilih(null)}>
              <span className="wpn-t">
                <b>Semua penugasan</b>
                <small>{penugasanList.length} kelas</small>
              </span>
              <span className="wpn-c">{ada}/{r.total || 0}</span>
            </button>
            {penugasanList.map((p) => {
              const x = ringkasPenugasan(p);
              return (
                <button type="button" className="wpn" key={p.id} aria-pressed={dipilih === p.id} onClick={() => onPilih(p.id)}>
                  <span className="wpn-t">
                    <b>{p.kelas?.nama || p.tingkat?.nama || p.tingkat || '-'}</b>
                    <small>{p.mapel?.nama || '-'}</small>
                    <Segmen huruf={x.huruf} />
                  </span>
                  <span className="wpn-c">{x.ada}/{x.total}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </aside>
  );
};

RingkasanGuru.propTypes = {
  persen: PropTypes.number,
  ringkasan: PropTypes.object,
  penugasanList: PropTypes.array.isRequired,
  dipilih: PropTypes.number,
  onPilih: PropTypes.func.isRequired,
  aksi: PropTypes.node,
};

export default RingkasanGuru;
