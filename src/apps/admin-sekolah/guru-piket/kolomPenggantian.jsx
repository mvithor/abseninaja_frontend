// Kolom daftar penggantian, "Perlu pengganti", dan pengganti yang tidak tersedia. Isian yang tidak dikirim server tampil "-" atau tidak digambar.
import { Typography } from '@mui/material';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import {
  LABEL_FASE, LABEL_PERAN, LABEL_SEBAB_BATAL, LABEL_STATUS, label, labelAlasan, labelPelaku, rentangJam,
} from './aturan.js';
import { Keterangan, Penanda, Utama } from './Teks.jsx';

const PERAN_DALAM_KALIMAT = Object.freeze({ PIKET: 'guru piket', ADMIN: 'admin sekolah', WAKA: 'Waka Kurikulum' });

// `dipilih_oleh` boleh null menurut kontrak: cukup perannya.
const teksPemilih = (p) => {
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
      <Typography variant="body2">{p.kelas || '-'}</Typography>
      <Keterangan>{p.mata_pelajaran || '-'}</Keterangan>
    </>
  ),
};

export const KOLOM_PERLU = Object.freeze([
  { ...WAKTU, lebar: '26%' },
  {
    judul: 'Guru yang digantikan',
    lebar: '30%',
    isi: (p) => (
      <>
        <Typography variant="body2">{p.guru_asal?.nama || '-'}</Typography>
        <Typography variant="body2" component="p" sx={{ fontWeight: 600 }}>{labelAlasan('IZIN', p.jenis_izin)}</Typography>
      </>
    ),
  },
  { ...KELAS, lebar: '24%' },
]);

export const KOLOM_TIDAK_TERSEDIA = Object.freeze([
  { ...WAKTU, lebar: '26%' },
  { ...KELAS, lebar: '18%' },
  { judul: 'Guru yang digantikan', lebar: '22%', isi: (p) => <Typography variant="body2">{p.guru_asal?.nama || '-'}</Typography> },
  { judul: 'Pengganti', lebar: '20%', isi: (p) => <Typography variant="body2">{p.pengganti?.nama || '-'}</Typography> },
]);

export const KOLOM_PENGGANTIAN = Object.freeze([
  { ...WAKTU, lebar: '16%' },
  { ...KELAS, lebar: '14%' },
  {
    judul: 'Guru yang digantikan',
    lebar: '22%',
    isi: (p) => (
      <>
        <Typography variant="body2">{p.guru_asal?.nama || '-'}</Typography>
        <Keterangan>{[labelAlasan(p.alasan_jenis, p.jenis_izin), p.alasan].filter(Boolean).join(': ')}</Keterangan>
        {p.status === 'DIKONFIRMASI' && p.alasan_jenis === 'BERHALANGAN' && !p.jenis_izin && p.jumlah_berhalangan_guru_asal > 1 && (
          <Keterangan>{`Pengganti ditunjuk mendadak untuk guru ini pada ${p.jumlah_berhalangan_guru_asal} penggantian aktif di rentang ini`}</Keterangan>
        )}
      </>
    ),
  },
  {
    judul: 'Pengganti',
    lebar: '18%',
    isi: (p) => (
      <>
        <Typography variant="body2">{p.pengganti?.nama || '-'}</Typography>
        {teksPemilih(p) && <Keterangan>{teksPemilih(p)}</Keterangan>}
      </>
    ),
  },
  {
    judul: 'Status',
    lebar: '17%',
    isi: (p) => (
      <>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{label(LABEL_STATUS, p.status)}</Typography>
        {p.status === 'DIBATALKAN' && p.sebab_batal && <Keterangan>{labelPelaku(LABEL_SEBAB_BATAL, p.sebab_batal)}</Keterangan>}
        {p.status === 'DIKONFIRMASI' && p.fase && <Keterangan>{label(LABEL_FASE, p.fase)}</Keterangan>}
        {p.status === 'DIKONFIRMASI' && !p.fase && p.terisi && <Keterangan>{LABEL_FASE.TERISI}</Keterangan>}
        {p.izin_tidak_berlaku === true && <Penanda>Izin guru asal tidak berlaku lagi</Penanda>}
        {p.pengganti_tidak_tersedia === true && <Penanda>Pengganti tidak tersedia</Penanda>}
      </>
    ),
  },
]);
