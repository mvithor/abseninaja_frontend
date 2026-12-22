// Tabel "Daftar pegawai" (rancangan `pgRowA`): avatar, lencana status, jam, lokasi, dan tombol ikon riwayat dan koreksi.
import PropTypes from 'prop-types';
import Ikon from '../desain/Ikon.jsx';
import '../desain/kg.css';
import '../desain/ph.css';
import {
  LABEL_TANPA_PULANG, adalahTanpaKeterangan, adalahTanpaPulang, barisTampilan, labelStatusBaris,
} from '../../presensi-pegawai/aturanPresensi.js';
import { inisialNama } from '../../admin-sekolah/sesi/aturan.js';
import { RUPA_STATUS, menitTerlambat } from './aturanPegawai.js';

export const LencanaPegawai = ({ status, tanpaKeterangan = false }) => {
  const rupa = RUPA_STATUS[status] ?? RUPA_STATUS.LIBUR;
  const gaya = rupa.nada === 'libur' ? { background: 'var(--kb)', color: 'var(--t7)' } : { background: `var(--${rupa.nada}-l)`, color: `var(--${rupa.nada}-t)` };
  return <span className="ph-tg" style={gaya}><Ikon nama={rupa.ikon} s={14} w={2} />{labelStatusBaris({ status, tanpa_keterangan: tanpaKeterangan })}</span>;
};
LencanaPegawai.propTypes = { status: PropTypes.string, tanpaKeterangan: PropTypes.bool };

/** Penanda di samping status; tidak merender apa pun bila server tidak menandai baris itu. */
export const PenandaTanpaPulang = ({ baris }) => (adalahTanpaPulang(baris) ? <span className="ph-tg w">{LABEL_TANPA_PULANG}</span> : null);
PenandaTanpaPulang.propTypes = { baris: PropTypes.object.isRequired };

export const Baris = ({ baris, zona, onRiwayat, onKoreksi }) => {
  const t = barisTampilan(baris, zona);
  const lokasi = [t.lokasi, ...t.tanda].filter(Boolean).join(', ');
  return (
    <div className="kg-r" role="row">
      <span className="who" role="cell">
        <span className="ph-av" aria-hidden="true">{inisialNama(baris.nama)}</span>
        <span><b>{baris.nama}</b><small>{baris.jabatan ?? baris.kategori}</small></span>
      </span>
      <span className="st" role="cell">
        {baris.status ? <LencanaPegawai status={baris.status} tanpaKeterangan={adalahTanpaKeterangan(baris)} /> : '-'}
        <PenandaTanpaPulang baris={baris} />
      </span>
      <span className="n" role="cell" data-l="Masuk">{t.masuk ?? '-'}</span>
      <span className="n" role="cell" data-l="Pulang">{t.pulang ?? '-'}</span>
      <span className="n" role="cell" data-l="Terlambat">{menitTerlambat(baris)}</span>
      <span className={`lc${lokasi ? '' : ' nil'}`} role="cell">
        {lokasi ? <span className="loc"><Ikon nama="pin" s={14} w={1.8} />{lokasi}</span> : '-'}
        {t.dikoreksi && <small className="kor">Dikoreksi</small>}
      </span>
      <span className="pg-ac" role="cell">
        {onRiwayat && (
          <button type="button" className="ib" title="Riwayat presensi" aria-label={`Riwayat ${baris.nama}`} onClick={(e) => onRiwayat(baris, e.currentTarget)}>
            <Ikon nama="riwayat" s={18} w={1.8} />
          </button>
        )}
        <button type="button" className="ib" title="Koreksi presensi" aria-label={`Koreksi ${baris.nama}`} onClick={(e) => onKoreksi(baris, e.currentTarget)}>
          <Ikon nama="ubah" s={18} w={1.8} />
        </button>
      </span>
    </div>
  );
};
Baris.propTypes = { baris: PropTypes.object.isRequired, zona: PropTypes.string.isRequired, onRiwayat: PropTypes.func, onKoreksi: PropTypes.func.isRequired };

const KOLOM = ['Pegawai', 'Status', 'Masuk', 'Pulang', 'Terlambat', 'Lokasi dan tanda', ''];

const TabelPegawai = ({ daftar, zona, onRiwayat, onKoreksi }) => (
  <div className="kg-t kg-t-pg" role="table" aria-label="Kehadiran pegawai">
    <div className="kg-h" role="row">{KOLOM.map((k) => <span key={k || 'aksi'} role="columnheader">{k}</span>)}</div>
    {daftar.map((b) => <Baris key={b.pegawai_id} baris={b} zona={zona} onRiwayat={onRiwayat} onKoreksi={onKoreksi} />)}
  </div>
);
TabelPegawai.propTypes = { daftar: PropTypes.array.isRequired, zona: PropTypes.string.isRequired, onRiwayat: PropTypes.func, onKoreksi: PropTypes.func.isRequired };

export default TabelPegawai;
