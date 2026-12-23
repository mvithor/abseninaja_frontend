// Cacah status satu bulan presensi, dipakai kartu Riwayat dan halaman Unduh. Dipanggil sebagai fungsi (bukan komponen) supaya
// daftarnya menjadi bagian dari pohon pemanggil.
import IkonGuru from '../desain/IkonGuru';

const CACAH = [
  ['hadir', 'Hadir', 'chk'], ['terlambat', 'Terlambat', 'clk'], ['izin', 'Izin', 'doc'], ['sakit', 'Sakit', 'pls'], ['belum', 'Belum presensi', 'dash'],
];

export const cacahStatus = (ringkas, tanpaAngka) => (
  <ul className="ps-cn">
    {CACAH.map(([kunci, teks, ikon]) => (
      <li key={kunci}><b>{tanpaAngka ? '-' : ringkas[kunci]}</b><span className="l"><IkonGuru nama={ikon} s={16} w={2} />{teks}</span></li>
    ))}
  </ul>
);
