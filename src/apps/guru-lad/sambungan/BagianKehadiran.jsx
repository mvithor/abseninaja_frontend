import PropTypes from 'prop-types';
import {
  Alert, Box, Button, Stack, Typography,
} from '@mui/material';
import { BARIS_PER_TAHAP } from './kehadiranSambung';

const Teks = ({ children }) => <Typography sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>{children}</Typography>;
Teks.propTypes = { children: PropTypes.node.isRequired };

const Judul = ({ children }) => (
  <Typography component="h4" sx={{ fontSize: 14, fontWeight: 700, mb: 0.5 }}>{children}</Typography>
);
Judul.propTypes = { children: PropTypes.node.isRequired };

/** Daftar baris dalam kotak bergulir yang dapat difokus, supaya terbaca juga dengan papan ketik. */
const DaftarBaris = ({ label, baris }) => (
  <Box component="ul" tabIndex={0} aria-label={label} sx={{ m: 0, mt: 0.5, pl: 2.5, maxHeight: 220, overflowY: 'auto' }}>
    {baris.map((b) => (
      <Typography component="li" key={b.kunci} sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>{b.teks}</Typography>
    ))}
  </Box>
);
DaftarBaris.propTypes = { label: PropTypes.string.isRequired, baris: PropTypes.array.isRequired };

const gayaTombolBaris = { textTransform: 'none', minHeight: 40 };

/**
 * Kehadiran pada layar persetujuan (28.5.1). `ringkas` hasil `ringkasKehadiran`; `batas`: banyak baris isian guru yang
 * sudah ditampilkan per kelompok; `onTampilkan(kelompok, banyak)` menambahnya. Tanpa hook.
 */
export default function BagianKehadiran({ ringkas, batas, onTampilkan }) {
  const {
    kosong, kelompok, tanggalDipulihkan, lain, ringkasAngka, tertahan,
  } = ringkas;
  return (
    <Stack spacing={1.5}>
      {kosong && <Teks>Tidak ada perbedaan kehadiran.</Teks>}
      {ringkasAngka && <Teks>{ringkasAngka}</Teks>}
      {tertahan && <Alert severity="error">{tertahan}</Alert>}
      {kelompok.map((k) => {
        const tampil = batas[k.kunci] ?? BARIS_PER_TAHAP;
        const sisa = k.baris.length - tampil;
        const judul = `${k.judul} (${k.baris.length} isian)`;
        return (
          <Box key={k.kunci}>
            <Alert severity={k.severity}>
              <b>{`${judul}. `}</b>
              {k.keterangan}
            </Alert>
            <DaftarBaris label={judul} baris={k.baris.slice(0, tampil)} />
            {sisa > 0 && (
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center" sx={{ mt: 0.5 }}>
                <Teks>{`${tampil} dari ${k.baris.length} ditampilkan.`}</Teks>
                <Button variant="outlined" onClick={() => onTampilkan(k.kunci, tampil + BARIS_PER_TAHAP)} sx={gayaTombolBaris}>
                  {`Tampilkan ${Math.min(sisa, BARIS_PER_TAHAP)} berikutnya`}
                </Button>
                <Button onClick={() => onTampilkan(k.kunci, k.baris.length)} sx={gayaTombolBaris}>
                  {`Tampilkan semua (${k.baris.length})`}
                </Button>
              </Stack>
            )}
          </Box>
        );
      })}
      {tanggalDipulihkan.length > 0 && (
        <Box>
          <Judul>{`Tanggal pertemuan dipulihkan (${tanggalDipulihkan.length})`}</Judul>
          <Teks>Tanggal yang diubah di sini kembali mengikuti Abseninaja.</Teks>
          <DaftarBaris label="Tanggal pertemuan yang dipulihkan" baris={tanggalDipulihkan} />
        </Box>
      )}
      {lain && (
        <Box>
          <Judul>Perubahan kehadiran lainnya</Judul>
          <Teks>{lain.ringkasan}</Teks>
          {lain.baris.length > 0 && <DaftarBaris label="Rincian perubahan kehadiran lainnya" baris={lain.baris} />}
          {lain.terpotong && <Alert severity="info" sx={{ mt: 1 }}>{lain.terpotong}</Alert>}
        </Box>
      )}
    </Stack>
  );
}

BagianKehadiran.propTypes = {
  ringkas: PropTypes.object.isRequired,
  batas: PropTypes.object.isRequired,
  onTampilkan: PropTypes.func.isRequired,
};
