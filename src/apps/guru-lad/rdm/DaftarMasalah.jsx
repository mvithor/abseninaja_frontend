import PropTypes from 'prop-types';
import { Alert, Box, Typography } from '@mui/material';
import {
  TINGKAT, kelompokMasalah, namaMurid, teksUntuk,
} from './aturan';

const RUPA = {
  menghalangi: { severity: 'error', judul: 'Harus dilengkapi dulu' },
  perlu_setuju: { severity: 'warning', judul: 'Perlu disetujui saat mengunduh' },
  info: { severity: 'info', judul: 'Untuk diketahui' },
};

/** Masalah dari server, dikelompokkan menurut tingkatnya. `pesan` dari server; nama dan nomor kolom ditambahkan. */
export default function DaftarMasalah({ masalah, petaMurid, judul = {} }) {
  const kelompok = kelompokMasalah(masalah);
  return TINGKAT.filter((t) => kelompok[t].length > 0).map((t) => (
    // Bukan pengumuman mendadak: daftar ini bagian dari isi halaman.
    <Alert key={t} severity={RUPA[t].severity} role="group" aria-label={judul[t] ?? RUPA[t].judul}>
      <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{judul[t] ?? RUPA[t].judul}</Typography>
      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5, borderRadius: 0 }}>
        {kelompok[t].map((m, i) => {
          const nama = namaMurid(petaMurid, m.siswa_ids);
          const tambahan = [
            `Berkas ${teksUntuk(m.untuk)}`,
            m.lembar?.length ? `kolom ${m.lembar.join(', ')}` : null,
          ].filter(Boolean).join('; ');
          return (
            <Typography component="li" key={`${m.kode}-${m.untuk ?? 'semua'}-${i}`} sx={{ fontSize: 14, lineHeight: 1.6, overflowWrap: 'anywhere' }}>
              {m.pesan}
              {nama && `: ${nama}`}
              <Box component="span" sx={{ opacity: 0.8 }}>{` (${tambahan})`}</Box>
            </Typography>
          );
        })}
      </Box>
    </Alert>
  ));
}

DaftarMasalah.propTypes = {
  masalah: PropTypes.arrayOf(PropTypes.object),
  petaMurid: PropTypes.instanceOf(Map).isRequired,
  /** Judul pengganti per tingkat, untuk layar yang bukan unduhan. */
  judul: PropTypes.object,
};
