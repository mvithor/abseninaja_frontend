// Strip rancangan `kgSum`: rata-rata gabungan bercincin dan empat angka dari empat endpoint tab (kunci yang sama dengan
// tabnya, jadi tidak ada permintaan tambahan saat tab dibuka). Angka yang belum ada ditulis "-".
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import Ikon from 'src/apps/kepala-sekolah/desain/Ikon';
import { infoGalatKinerja, opsiKepatuhan, opsiPerangkatAjar, opsiPeringkat, opsiTugasPenilaian } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { susunKepatuhan, susunPerangkatAjar, susunPeringkat, susunTugasPenilaian } from 'src/apps/kepala-sekolah/aturanKinerjaGuru';
import { tanggalTampil } from 'src/apps/kepala-sekolah/aturanKepalaSekolah';
import { susunGabungan } from 'src/apps/kepala-sekolah/ringkasan/aturanK1';
import { useArahkanAksesKinerjaDitolak } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import { angkaStrip, masukanPeringkat } from './aturanStrip';
import 'src/apps/kepala-sekolah/desain/kh.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';

const R = 30;
const KELILING = 2 * Math.PI * R;
const persen = (nilai) => (nilai === null ? '-' : `${nilai.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
/** Data lama tidak dipakai bersama galat yang menandainya tidak aman (audit gagal, akses dicabut). */
const aman = (kueri) => (kueri.data && (!kueri.isError || infoGalatKinerja(kueri)?.dataLamaAman) ? kueri.data : null);

const RingkasanKinerja = ({ userId, hariIni, zona, jabatanKecil, rentang, onTab }) => {
  // Satu jawaban 403 membuat penjaga membuang kueri Kinerja Guru lainnya. Bila kueri-kueri di sini tetap aktif, dua endpoint
  // yang ditolak saling membuang dan meminta ulang tanpa henti, jadi semuanya dihentikan dan halaman dialihkan.
  const [ditolak, setDitolak] = useState(false);
  const aktif = !ditolak;
  const peringkat = useQuery(opsiPeringkat({ klien: axiosInstance, userId, masukan: masukanPeringkat(rentang), hariIni, aktif }));
  const kepatuhan = useQuery(opsiKepatuhan({ klien: axiosInstance, userId, tanggal: hariIni, hariIni, aktif }));
  const perangkat = useQuery(opsiPerangkatAjar({ klien: axiosInstance, userId, aktif }));
  const tugas = useQuery(opsiTugasPenilaian({ klien: axiosInstance, userId, masukan: rentang, hariIni, aktif }));
  if (!ditolak && [peringkat, kepatuhan, perangkat, tugas].some((q) => q.error?.info?.jenis === 'akses_ditolak')) setDitolak(true);
  useArahkanAksesKinerjaDitolak(jabatanKecil, peringkat.error);
  useArahkanAksesKinerjaDitolak(jabatanKecil, kepatuhan.error);
  useArahkanAksesKinerjaDitolak(jabatanKecil, perangkat.error);
  useArahkanAksesKinerjaDitolak(jabatanKecil, tugas.error);

  const p = aman(peringkat);
  const a = angkaStrip({
    peringkat: p ? susunPeringkat(p, { jabatanKecil }) : null,
    gabungan: p ? susunGabungan(p.meta) : null,
    kepatuhan: aman(kepatuhan) ? susunKepatuhan(aman(kepatuhan)) : null,
    perangkat: aman(perangkat) ? susunPerangkatAjar(aman(perangkat), zona) : null,
    tugas: aman(tugas) ? susunTugasPenilaian(aman(tugas)) : null,
  });
  const ubin = [
    ['kepatuhan', a.kepatuhanSementara ? 'Kepatuhan hari ini (sementara)' : 'Kepatuhan hari ini', a.kepatuhanLibur ? 'Libur' : persen(a.kepatuhan), 'cal', 'izin'],
    ['peringkat', 'Keterisian rata-rata', persen(a.keterisian), 'tbl', 'sakit'],
    ['perangkat-ajar', 'Perangkat ajar terunggah', persen(a.perangkat), 'cal', 'terlambat'],
    ['tugas-penilaian', 'Tugas sudah dinilai', persen(a.tugas), 'chart', 'alpa'],
  ];

  return (
    <div className="kh-sp va">
      <button type="button" className="kh-hero" onClick={() => onTab('peringkat')}>
        <svg className="kh-rg" width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
          <circle cx="38" cy="38" r={R} fill="none" stroke="var(--m100)" strokeWidth="8" />
          {a.rata > 0 && <circle cx="38" cy="38" r={R} fill="none" stroke="var(--m500)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(KELILING * a.rata) / 100} ${KELILING}`} transform="rotate(-90 38 38)" />}
        </svg>
        <span className="tx">
          <small>Nilai rata-rata gabungan</small>
          <b>{a.rata === null ? '-' : a.rata.toLocaleString('id-ID')}<em> dari 100</em></b>
          <span>{a.terperingkat === null ? 'Belum ada data peringkat' : [`${a.terperingkat} guru terperingkat`, a.periode?.dari && a.periode?.sampai && `${tanggalTampil(a.periode.dari)} sampai ${tanggalTampil(a.periode.sampai)}`].filter(Boolean).join(', ')}</span>
        </span>
      </button>
      <div className="kh-side">
        {ubin.map(([tab, label, nilai, ikon, nada]) => (
          <button type="button" className="kh-it" key={tab} onClick={() => onTab(tab)}>
            <span className="kh-ti" style={{ background: `var(--${nada}-l)`, color: `var(--${nada}-t)` }}><Ikon nama={ikon} s={18} w={1.9} /></span>
            <span className="tx"><small>{label}</small><b>{nilai}</b></span>
          </button>
        ))}
      </div>
    </div>
  );
};

RingkasanKinerja.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), hariIni: PropTypes.string.isRequired, zona: PropTypes.string,
  jabatanKecil: PropTypes.string, rentang: PropTypes.object.isRequired, onTab: PropTypes.func.isRequired,
};

export default RingkasanKinerja;
