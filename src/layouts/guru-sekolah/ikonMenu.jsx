// Ikon menu rancangan guru (guru.html, sidebar). Tujuh butir menu rancangan memakai goresan sendiri yang berbeda dari
// Tabler; goresannya disalin dari rancangan. Ukuran dan tebal garis diatur MenuAdmin (20 dan 1,6).
import PropTypes from 'prop-types';

const Gambar = ({ d, size = 24, stroke = 2, ...lain }) => (
  <svg
    width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
    strokeLinecap="round" strokeLinejoin="round" {...lain}
  >
    <path d={d} />
  </svg>
);
Gambar.propTypes = { d: PropTypes.string.isRequired, size: PropTypes.number, stroke: PropTypes.number };

const buat = (d) => {
  const Ikon = (props) => <Gambar {...props} d={d} />;
  return Ikon;
};

export const IkonDasbor = buat('M12 13m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M13.5 11.5L15.5 9.5M6.4 20a9 9 0 1 1 11.2 0z');
export const IkonPerangkatAjar = buat('M14 3v4a1 1 0 0 0 1 1h4M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2zM9 13h6M9 17h4');
// Tugas, Penilaian, dan Nilai tidak ada di rancangan; goresannya mengikuti gaya ikon di atas.
export const IkonTugas = buat('M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2zM9 12h6M9 16h4');
export const IkonPenilaian = buat('M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M12 6h8M12 12h8M12 18h8');
export const IkonNilai = buat('M4 5h16v14H4zM4 10h16M10 10v9M4 15h16');
export const IkonArsip = buat('M4 7h16v3H4zM5 10v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9M10 14h4');
export const IkonKelasSaya = buat('M4 20V10M10 20V4M16 20v-8M22 20H2');
export const IkonProfilLaporan = buat('M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 11a2 2 0 1 0 0.01 0M6 16a3 3 0 0 1 6 0M14 10h4M14 14h4');
export const IkonPresensiHariIni = buat('M12 11a3 3 0 0 0-3 3c0 2 .5 4 1.5 6M12 7a7 7 0 0 0-7 7c0 2 .4 3.4 1 5M12 3a11 11 0 0 1 9 11c0 1.5-.2 3-.6 4M9 21c-.5-1.5-.8-3-.8-4.5a3.8 3.8 0 0 1 7.6 0c0 1.4.2 3 .8 4.2');
export const IkonRiwayat = buat('M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2');
export const IkonUnduh = buat('M12 4v12M7 11l5 5l5-5M5 20h14');
export const IkonPiket = buat('M8 7a4 4 0 1 0 8 0a4 4 0 0 0-8 0M6 21v-2a4 4 0 0 1 4-4h3M15 19l2 2l4-4');
