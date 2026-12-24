// Kolom daftar pengganti yang tidak tersedia dan teks "Dipilih". Isian yang tidak dikirim server tampil "-" atau tidak digambar.
import { Typography } from '@mui/material';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import { LABEL_PERAN, kelasPenggantian, labelPelaku, mapelPenggantian, rentangJam } from './aturan.js';
import { Keterangan, Utama } from './Teks.jsx';

const PERAN_DALAM_KALIMAT = Object.freeze({ PIKET: 'guru piket', ADMIN: 'admin sekolah', WAKA: 'Waka Kurikulum' });

// `dipilih_oleh` boleh null menurut kontrak: cukup perannya.
export const teksPemilih = (p) => {
  if (!p.peran_pemilih) return p.dipilih_oleh ? `Dipilih ${p.dipilih_oleh}` : '';
  if (p.dipilih_oleh) return `Dipilih ${p.dipilih_oleh} (${labelPelaku(LABEL_PERAN, p.peran_pemilih)})`;
  return `Dipilih oleh ${labelPelaku(PERAN_DALAM_KALIMAT, p.peran_pemilih)}`;
};

const WAKTU = {
  judul: 'Waktu',
  isi: (p) => (
    <>
      <Utama>{formatTanggal(p.tanggal)}</Utama>
      <Typography variant="body2">{rentangJam(p)}</Typography>
      {p.jumlah_jam > 0 && <Keterangan>{`${p.jumlah_jam} jam pelajaran`}</Keterangan>}
    </>
  ),
};

const KELAS = {
  judul: 'Kelas',
  isi: (p) => (
    <>
      <Typography variant="body2">{kelasPenggantian(p)}</Typography>
      <Keterangan>{mapelPenggantian(p)}</Keterangan>
    </>
  ),
};

export const KOLOM_TIDAK_TERSEDIA = Object.freeze([
  { ...WAKTU, lebar: '26%' },
  { ...KELAS, lebar: '18%' },
  { judul: 'Guru yang digantikan', lebar: '22%', isi: (p) => <Typography variant="body2">{p.guru_asal?.nama || '-'}</Typography> },
  { judul: 'Pengganti', lebar: '20%', isi: (p) => <Typography variant="body2">{p.pengganti?.nama || '-'}</Typography> },
]);
