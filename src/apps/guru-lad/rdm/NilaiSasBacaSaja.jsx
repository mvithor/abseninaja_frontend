import PropTypes from 'prop-types';
import { Alert, Box, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { warnaRingkasan } from '../ringkasan/gayaRingkasan';
import Bagian from './Bagian';
import { tampilNilai } from './aturan';

/** Nilai SAS kelas yang sudah lepas dari Abseninaja: hanya dibaca, tanpa isian dan tanpa tombol. */
export default function NilaiSasBacaSaja({ daftar }) {
  const w = warnaRingkasan(useTheme());
  return (
    <Bagian judul="Nilai SAS">
      <Alert severity="info">
        Kelas ini sudah tidak tersambung ke penugasan mengajar di Abseninaja, jadi nilai SAS hanya bisa dilihat dan tidak bisa diubah.
      </Alert>
      {daftar.length === 0 && <Alert severity="info">Belum ada murid aktif di kelas ini.</Alert>}
      <Box component="ol" sx={{ m: 0, p: 0, maxWidth: 720, display: 'flex', flexDirection: 'column', borderRadius: 0 }}>
        {daftar.map((n, i) => (
          <Box
            component="li"
            key={n.siswa_id}
            sx={{ listStyle: 'none', display: 'grid', gridTemplateColumns: '28px minmax(0, 1fr) 96px', gap: 1.5, alignItems: 'center', py: 1, borderBottom: `1px solid ${w.garis}`, borderRadius: 0 }}
          >
            <Typography sx={{ fontSize: 14, color: w.sekunder, textAlign: 'right' }}>{i + 1}</Typography>
            <Typography sx={{ fontSize: 15, color: w.ink, overflowWrap: 'anywhere' }}>{n.nama ?? `Murid ${i + 1}`}</Typography>
            <Typography sx={{ fontSize: 15, color: n.nilai === null ? w.sekunder : w.ink, textAlign: 'right' }}>
              {tampilNilai(n.nilai) || 'Kosong'}
            </Typography>
          </Box>
        ))}
      </Box>
    </Bagian>
  );
}

NilaiSasBacaSaja.propTypes = { daftar: PropTypes.array.isRequired };
