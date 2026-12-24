// Kartu satu guru di daftar (.wgk).
import { memo } from 'react';
import PropTypes from 'prop-types';
import { AvatarGuru } from '../../tampilan/Alat.jsx';
import IkonWaka from '../../tampilan/IkonWaka.jsx';
import TombolIngatkan from '../../pengingat/TombolIngatkan.jsx';
import { grupKartu, rincianJenis } from './daftarGuru.js';
import { BatangLengkap, Segmen } from './SegmenStatus.jsx';

const KartuGuru = ({ guru, petaJenis, bisaValidasi, onBuka, onIngatkan, terkirim = false, sibuk = false }) => {
  const { r } = guru;
  const grup = grupKartu(guru);
  const validasi = bisaValidasi && r.menunggu_validasi > 0;
  const buka = () => onBuka(guru.id);

  return (
    <li className="wgk">
      <div className="wgk-h">
        <AvatarGuru nama={guru.nama} />
        <span className="wbt">
          <b><button type="button" className="wnm" onClick={buka}>{guru.nama}</button></b>
          <span>{guru.mapel.join(', ') || 'Belum ada mapel'}</span>
          <small>NIP {guru.nip || '-'}</small>
        </span>
        <span className="wgp"><b>{guru.persen}%</b></span>
      </div>
      <div className="wgk-p">
        <BatangLengkap r={r} />
        <p>{r.ada} dari {r.total} dokumen diunggah, {r.disetujui} disetujui</p>
      </div>
      <div className="wgs">
        {grup.map((g) => (
          <div className="wgr" key={g.huruf}>
            <span className="wgh">
              <Segmen huruf={[g.huruf]} />
              <span>{g.label}</span>
              <b>{g.jumlah}</b>
            </span>
            <div className="wchs">
              {g.jenis.map((j) => {
                const jenis = petaJenis.get(j.kode);
                return (
                  <span className="wch" key={j.kode} title={rincianJenis(jenis?.label || j.kode, j.rincian)}>
                    {jenis?.label_singkat || jenis?.label || j.kode}
                    {j.jumlah > 1 && <small>×{j.jumlah}</small>}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
        {grup.length === 0 && (
          <p className="wsem">
            <IkonWaka nama="check" s={16} w={2} />
            {r.total ? 'Semua dokumen sudah disetujui.' : 'Belum ada dokumen yang diwajibkan.'}
          </p>
        )}
      </div>
      <div className="wgk-f">
        {validasi && (
          <button type="button" className="dabt lunak tetap" onClick={buka} aria-label={`Validasi ${r.menunggu_validasi} dokumen ${guru.nama}`}>
            Validasi {r.menunggu_validasi}
          </button>
        )}
        {!validasi && onIngatkan && r.belum_unggah > 0 && (
          <TombolIngatkan
            kelas="dabt polos tetap"
            label={`Ingatkan ${guru.nama}`}
            terkirim={terkirim}
            sibuk={sibuk}
            onKirim={() => onIngatkan(guru)}
          />
        )}
        <button type="button" className="dabt polos tetap" onClick={buka} aria-label={`Rincian ${guru.nama}`}>Rincian</button>
      </div>
    </li>
  );
};

KartuGuru.propTypes = {
  guru: PropTypes.object.isRequired,
  petaJenis: PropTypes.instanceOf(Map).isRequired,
  bisaValidasi: PropTypes.bool.isRequired,
  onBuka: PropTypes.func.isRequired,
  onIngatkan: PropTypes.func,
  terkirim: PropTypes.bool,
  sibuk: PropTypes.bool,
};

export default memo(KartuGuru);
