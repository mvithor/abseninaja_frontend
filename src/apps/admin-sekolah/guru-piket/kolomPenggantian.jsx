// Kolom daftar penggantian. Isian yang tidak dikirim server tampil "-" atau tidak digambar.
import { Typography } from '@mui/material';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
import {
  LABEL_ALASAN, LABEL_FASE, LABEL_PERAN, LABEL_SEBAB_BATAL, LABEL_STATUS, label, rentangJam,
} from './aturan.js';
import { Keterangan, Penanda, Utama } from './Teks.jsx';

// `dipilih_oleh` boleh null menurut kontrak: cukup perannya.
const teksPemilih = (p) => {
  if (p.dipilih_oleh) return `Dipilih ${p.dipilih_oleh} (${label(LABEL_PERAN, p.peran_pemilih)})`;
  return LABEL_PERAN[p.peran_pemilih] ? `Dipilih oleh ${LABEL_PERAN[p.peran_pemilih].toLowerCase()}` : '';
};

export const KOLOM_PENGGANTIAN = Object.freeze([
  {
    judul: 'Waktu',
    lebar: '16%',
    isi: (p) => (
      <>
        <Utama>{formatTanggal(p.tanggal)}</Utama>
        <Typography variant="body2">{rentangJam(p)}</Typography>
        {p.jumlah_jam > 0 && <Keterangan>{`${p.jumlah_jam} jam pelajaran`}</Keterangan>}
      </>
    ),
  },
  {
    judul: 'Kelas',
    lebar: '14%',
    isi: (p) => (
      <>
        <Typography variant="body2">{p.kelas || '-'}</Typography>
        <Keterangan>{p.mata_pelajaran || '-'}</Keterangan>
      </>
    ),
  },
  {
    judul: 'Guru yang digantikan',
    lebar: '22%',
    isi: (p) => (
      <>
        <Typography variant="body2">{p.guru_asal?.nama || '-'}</Typography>
        <Keterangan>{p.alasan ? `${label(LABEL_ALASAN, p.alasan_jenis)}: ${p.alasan}` : label(LABEL_ALASAN, p.alasan_jenis)}</Keterangan>
        {p.status === 'DIKONFIRMASI' && p.alasan_jenis === 'BERHALANGAN' && p.jumlah_berhalangan_guru_asal > 1 && (
          <Keterangan>{`Guru ini berhalangan pada ${p.jumlah_berhalangan_guru_asal} penggantian aktif di rentang ini`}</Keterangan>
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
        {p.status === 'DIBATALKAN' && p.sebab_batal && <Keterangan>{label(LABEL_SEBAB_BATAL, p.sebab_batal)}</Keterangan>}
        {p.status === 'DIKONFIRMASI' && p.fase && <Keterangan>{label(LABEL_FASE, p.fase)}</Keterangan>}
        {p.status === 'DIKONFIRMASI' && !p.fase && p.terisi && <Keterangan>{LABEL_FASE.TERISI}</Keterangan>}
        {p.izin_tidak_berlaku === true && <Penanda>Izin guru asal tidak berlaku lagi</Penanda>}
        {p.pengganti_tidak_tersedia === true && <Penanda>Pengganti tidak tersedia</Penanda>}
      </>
    ),
  },
]);
