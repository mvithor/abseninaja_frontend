// KartuDashboard rupa rancangan (.kt), dengan kontrak yang sama dengan komponen/KartuDashboard (yang tetap dipakai layar
// laporan): galat menyembunyikan hasil kecuali ada hasil tersimpan, yang dinyatakan sebagai hasil lama.
import { useId } from 'react';
import PropTypes from 'prop-types';
import InfoCaraHitung from '../komponen/InfoCaraHitung.jsx';
import { teksDiperbarui } from '../aturanKepalaSekolah.js';
import { GalatKp, PESAN_TERSIMPAN } from './Kartu.jsx';
import './kx2.css';

const KartuDashboard = ({
  judul, meta, memuat = false, galat = '', onUlang, ulangTerkunci = false, aksi, tinggiMuat = 72, hasilTersimpan = false, refJudul,
  kelas = '', sub, tanpaKepala = false, children,
}) => {
  const idJudul = useId();
  const sumber = typeof meta?.sumber === 'string' && meta.sumber.trim() ? `Sumber: ${meta.sumber.trim()}` : null;
  const keterangan = [sumber, teksDiperbarui(meta)].filter(Boolean).join(' · ');
  return (
    <section className={`kt ${kelas}`.trim()} aria-label={tanpaKepala ? judul : undefined} aria-labelledby={tanpaKepala ? undefined : idJudul} aria-busy={memuat || undefined}>
      {!tanpaKepala && (
      <div className="kx-hd">
        <div>
          <h2 id={idJudul} ref={refJudul} tabIndex={refJudul ? -1 : undefined}>{judul}</h2>
          {sub && <p className="kx-sb">{sub}</p>}
        </div>
        <div className="kx-ct">
          {aksi}
          <InfoCaraHitung judul={judul} teks={meta?.cara_hitung} />
        </div>
      </div>
      )}
      {memuat && <span className="sk" style={{ height: tinggiMuat, borderRadius: 12 }} />}
      {!memuat && galat && <GalatKp judul={`${judul} belum bisa dimuat`} pesan={galat} onUlang={ulangTerkunci ? undefined : onUlang} />}
      {!memuat && galat && hasilTersimpan && <p className="kx-fo" role="status">{PESAN_TERSIMPAN}</p>}
      {!memuat && (!galat || hasilTersimpan) && children}
      {!memuat && keterangan && <p className="kx-fo">{keterangan}</p>}
    </section>
  );
};

KartuDashboard.propTypes = {
  judul: PropTypes.string.isRequired,
  meta: PropTypes.shape({
    sumber: PropTypes.string, diperbarui_pada: PropTypes.string, zona: PropTypes.string, cara_hitung: PropTypes.string,
  }),
  memuat: PropTypes.bool,
  galat: PropTypes.string,
  onUlang: PropTypes.func,
  ulangTerkunci: PropTypes.bool,
  aksi: PropTypes.node,
  tinggiMuat: PropTypes.number,
  hasilTersimpan: PropTypes.bool,
  refJudul: PropTypes.oneOfType([PropTypes.func, PropTypes.shape({ current: PropTypes.any })]),
  kelas: PropTypes.string,
  sub: PropTypes.node,
  tanpaKepala: PropTypes.bool,
  children: PropTypes.node,
};

export default KartuDashboard;
