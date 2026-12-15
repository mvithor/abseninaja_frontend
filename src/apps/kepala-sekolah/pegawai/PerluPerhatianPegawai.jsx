// "Perlu perhatian" (rancangan `pgPerhatian`): belum presensi, lalu "Terlambat N kali dalam 14 hari". Satu bacaan
// terlambat 14 hari untuk seluruh sekolah (bukan per pegawai); gagal atau belum ada: baris terlambat tidak tampil dan
// halaman tetap jalan. Kepala sekolah tidak mengingatkan, jadi tidak ada tombol itu.
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import Ikon from '../desain/Ikon.jsx';
import '../desain/ph.css';
import '../desain/pg.css';
import { inisialNama } from '../../admin-sekolah/sesi/aturan.js';
import { opsiTerlambat } from '../../presensi-pegawai/kueriPresensi.js';
import { susunPerhatian, susunTerlambat } from './aturanPegawai.js';

const TAMPIL = 4;
// Baris dan tombolnya memakai kisi yang sama dengan `.pg-pl li` rancangan; tombol menutupi seluruh baris.
const GAYA_ISI = { gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', alignItems: 'center', gap: 12, minHeight: 52, width: '100%' };

const isiBaris = (b) => (
  <>
    <span className="ph-av xs" aria-hidden="true">{inisialNama(b.nama)}</span>
    <span className="nm"><b>{b.nama}</b><small>{b.teks}</small></span>
  </>
);

const PerluPerhatianPegawai = ({ userId, daftar, onBuka }) => {
  // Hanya dirender sesudah rekap berhasil dimuat, jadi tidak ada bacaan tambahan saat sakelar presensi mati atau rekap gagal.
  const terlambat = useQuery({ ...opsiTerlambat(axiosInstance, userId), gcTime: 0 });
  const baris = susunPerhatian(daftar, terlambat.isError ? [] : susunTerlambat(terlambat.data));
  return (
    <section className="kt ph-in pg-card">
      <div className="kx-hd"><div><h2>Perlu perhatian</h2><p className="kx-sb">Belum presensi hari ini, atau terlambat berulang.</p></div></div>
      {baris.length === 0 ? (
        <div className="kx-ok" style={{ padding: 12 }}><span className="ico"><Ikon nama="ok" s={22} w={2} /></span><b>Tidak ada yang perlu perhatian</b></div>
      ) : (
        <ul className="pg-pl">
          {baris.slice(0, TAMPIL).map((b) => (
            <li key={`${b.jenis}-${b.pegawai_id}`}>
              {b.baris ? (
                <button
                  type="button" aria-label={`Riwayat ${b.nama}`} onClick={(ev) => onBuka(b.baris, ev.currentTarget)}
                  style={{ ...GAYA_ISI, padding: 0, border: 0, background: 'none', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit' }}
                >
                  {isiBaris(b)}
                </button>
              ) : (
                <div style={GAYA_ISI}>{isiBaris(b)}</div>
              )}
            </li>
          ))}
        </ul>
      )}
      {baris.length > TAMPIL && <p className="pg-more">{`Dan ${baris.length - TAMPIL} pegawai lain.`}</p>}
    </section>
  );
};

PerluPerhatianPegawai.propTypes = { userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), daftar: PropTypes.array.isRequired, onBuka: PropTypes.func.isRequired };

export default PerluPerhatianPegawai;
