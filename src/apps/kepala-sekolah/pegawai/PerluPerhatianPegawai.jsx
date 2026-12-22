// "Perlu perhatian" (rancangan `pgPerhatian`): belum presensi, lalu "Terlambat N kali dalam 14 hari". Satu bacaan
// terlambat 14 hari untuk seluruh sekolah (bukan per pegawai). Bacaan itu gagal: butir terlambat dinyatakan tidak tersedia
// (dengan Coba lagi) dan TIDAK pernah menjadi centang hijau; butir belum presensi dari rekap tetap tampil. 403 (kepala
// dicabut) memakai penjaga akses kepsek. Kepala sekolah tidak mengingatkan, jadi tidak ada tombol itu.
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import Ikon from '../desain/Ikon.jsx';
import '../desain/ph.css';
import '../desain/pg.css';
import { inisialNama } from '../../admin-sekolah/sesi/aturan.js';
import { opsiTerlambat } from '../../presensi-pegawai/kueriPresensi.js';
import { cakupanBacaPresensi } from '../../presensi-pegawai/tenggatPresensi.js';
import useSisaTenggatPresensi from '../../presensi-pegawai/useSisaTenggatPresensi.js';
import { keteranganPresensiMulai } from '../../presensi-pegawai/presensiMulai.js';
import { useArahkanBilaTerlarang } from '../usePenggunaKepsek.js';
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

const PerluPerhatianPegawai = ({
  userId, daftar, tanggal, hariIni, onBuka,
}) => {
  // Hanya dirender sesudah rekap berhasil dimuat, jadi tidak ada bacaan tambahan saat sakelar presensi mati atau rekap gagal.
  // Cache dibuang saat layar ditinggalkan (KehadiranPegawai); hasilnya tidak bergantung pada tanggal yang dilihat.
  const terlambat = useQuery(opsiTerlambat(axiosInstance, userId));
  useArahkanBilaTerlarang(terlambat.error);
  const sisaTenggat = useSisaTenggatPresensi(cakupanBacaPresensi(userId));
  const gagal = terlambat.isError && !terlambat.error?.info?.tanpaAkses;
  const baris = susunPerhatian(daftar, susunTerlambat(terlambat.data), terlambat.data);
  const lampau = Boolean(tanggal && hariIni && tanggal !== hariIni);
  // Jendela terlambat yang sebagian sebelum presensi pertama sekolah dijelaskan di keterangan kartu.
  const sebagian = keteranganPresensiMulai(terlambat.data?.presensi_mulai, terlambat.data?.dari);
  return (
    <section className="kt ph-in pg-card">
      <div className="kx-hd">
        <div>
          <h2>Perlu perhatian</h2>
          <p className="kx-sb">
            {lampau
              ? 'Belum presensi pada tanggal ini. Terlambat berulang selalu menghitung 14 hari terakhir sampai hari ini.'
              : 'Belum presensi hari ini, atau terlambat berulang.'}
            {sebagian && ` ${sebagian}`}
          </p>
        </div>
      </div>
      {baris.length === 0 && !gagal && (
        <div className="kx-ok" style={{ padding: 12 }}><span className="ico"><Ikon nama="ok" s={22} w={2} /></span><b>Tidak ada yang perlu perhatian</b></div>
      )}
      {baris.length > 0 && (
        <ul className="pg-pl">
          {baris.slice(0, TAMPIL).map((b) => (
            <li key={`${b.jenis}-${b.pegawai_id}`}>
              <button
                type="button" aria-label={`Riwayat ${b.nama}`} onClick={(ev) => onBuka(b.baris, ev.currentTarget)}
                style={{ ...GAYA_ISI, padding: 0, border: 0, background: 'none', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit' }}
              >
                {isiBaris(b)}
              </button>
            </li>
          ))}
        </ul>
      )}
      {baris.length > TAMPIL && <p className="pg-more">{`Dan ${baris.length - TAMPIL} pegawai lain.`}</p>}
      {gagal && (
        <div style={{ marginTop: baris.length ? 12 : 0 }}>
          <div className="kx-s" role="alert">Terlambat berulang belum dapat dimuat.</div>
          <button type="button" className="kx-lk" disabled={sisaTenggat > 0 || terlambat.isFetching} onClick={() => terlambat.refetch()}>
            {sisaTenggat > 0 ? `Coba lagi dalam ${sisaTenggat} detik` : 'Coba lagi'}
          </button>
        </div>
      )}
    </section>
  );
};

PerluPerhatianPegawai.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  daftar: PropTypes.array.isRequired,
  tanggal: PropTypes.string,
  hariIni: PropTypes.string,
  onBuka: PropTypes.func.isRequired,
};

export default PerluPerhatianPegawai;
