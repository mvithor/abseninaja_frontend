// Popover "Cara menghitung" halaman Tugas. Memakai tombol Beranda; teksnya menjelaskan aturan yang benar-benar dipakai.
import PropTypes from 'prop-types';
import Info from 'src/apps/wali/dasbor/Info';
import { jam } from './dataTugas';

const PENJELASAN = Object.freeze({
  daftar: {
    judul: 'Daftar tugas',
    sumber: 'Tugas yang diberikan guru',
    teks: 'Jumlahnya mengikuti tab dan saringan yang dipilih. Urutannya: lewat batas, belum dikumpulkan, menunggu nilai, lalu dinilai.',
  },
  panel: {
    judul: 'Status dan nilai tugas',
    sumber: 'Pengumpulan murid dan penilaian guru',
    teks: 'Status ditentukan dari waktu pengumpulan terhadap tenggat. Nilai di bawah KKTP tugas itu ditandai di bawah KKTP.',
  },
  kirim: {
    judul: 'Pengumpulan anak',
    sumber: 'Pengumpulan murid',
    teks: 'Dikirim sebelum tenggat berarti tepat waktu; sesudahnya berarti terlambat. Tugas luring dicatat guru.',
  },
  nilai: {
    judul: 'Nilai tugas',
    sumber: 'Penilaian guru',
    teks: 'Diisi guru, paling tinggi sebesar nilai maksimal tugas. Di bawah KKTP berarti kurang dari batas ketuntasan tugas itu.',
  },
});

/** `waktu`: kapan data terakhir diambil (milidetik). */
const InfoTugas = ({ jenis, waktu, zona }) => (
  <Info {...PENJELASAN[jenis]} diperbarui={waktu ? `Hari ini, ${jam(new Date(waktu).toISOString(), zona)}` : undefined} />
);
InfoTugas.propTypes = { jenis: PropTypes.oneOf(Object.keys(PENJELASAN)).isRequired, waktu: PropTypes.number, zona: PropTypes.string };

export default InfoTugas;
