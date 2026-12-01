import { memo } from 'react';
import PropTypes from 'prop-types';
import {
  Alert, Box, Stack, Typography,
} from '@mui/material';
import DaftarBerhalaman from './DaftarBerhalaman';
import { KALIMAT_KEPUTUSAN } from './kehadiranSambung';

const Teks = ({ children }) => <Typography sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>{children}</Typography>;
Teks.propTypes = { children: PropTypes.node.isRequired };

const Judul = ({ children }) => (
  <Typography component="h4" sx={{ fontSize: 14, fontWeight: 700, mb: 0.5 }}>{children}</Typography>
);
Judul.propTypes = { children: PropTypes.node.isRequired };

/**
 * Kehadiran pada layar persetujuan (28.5.1). `ringkas` hasil `ringkasKehadiran`. Setiap daftar ditampilkan per halaman;
 * di-memo supaya mencentang persetujuan tidak merendernya ulang.
 */
function BagianKehadiran({ ringkas }) {
  const {
    kosong, kelompok, tanggalDipulihkan, pertemuanDibuat, bentrok, lain, ringkasAngka, hitungan, tertahan, muridKeluar,
  } = ringkas;
  return (
    <Stack spacing={1.5}>
      {kosong && <Teks>Tidak ada perbedaan kehadiran.</Teks>}
      {ringkasAngka && <Teks>{ringkasAngka}</Teks>}
      {hitungan && (
        <Box component="ul" aria-label="Hitungan perubahan kehadiran" sx={{ m: 0, pl: 2.5 }}>
          {hitungan.map((h) => (
            <Typography component="li" key={h.judul} sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>
              <b>{`${h.judul}. `}</b>
              {`${h.butir.join(', ')}.`}
            </Typography>
          ))}
        </Box>
      )}
      {tertahan && <Alert severity="error">{tertahan}</Alert>}
      {bentrok.length > 0 && (
        <Box>
          <Alert severity="warning">
            <b>{`Bentrok tanggal (${bentrok.length} tanggal). `}</b>
            {KALIMAT_KEPUTUSAN.bentrok}
          </Alert>
          <DaftarBerhalaman label="Tanggal dengan pertemuan bentrok" baris={bentrok} />
        </Box>
      )}
      {muridKeluar && <Alert severity="info">{muridKeluar}</Alert>}
      {kelompok.map((k) => {
        const judul = `${k.judul} (${k.baris.length} isian)`;
        return (
          <Box key={k.kunci}>
            <Alert severity={k.severity}>
              <b>{`${judul}. `}</b>
              {k.keterangan}
            </Alert>
            <DaftarBerhalaman label={judul} baris={k.baris} />
          </Box>
        );
      })}
      {tanggalDipulihkan.length > 0 && (
        <Box>
          <Judul>{`Tanggal pertemuan dipulihkan (${tanggalDipulihkan.length})`}</Judul>
          <Teks>Tanggal yang diubah di sini kembali mengikuti Abseninaja.</Teks>
          <DaftarBerhalaman label="Tanggal pertemuan yang dipulihkan" baris={tanggalDipulihkan} />
        </Box>
      )}
      {pertemuanDibuat.length > 0 && (
        <Box>
          <Judul>{`Pertemuan yang dibuat dari Abseninaja (${pertemuanDibuat.length})`}</Judul>
          <DaftarBerhalaman label="Pertemuan yang dibuat dari Abseninaja" baris={pertemuanDibuat} />
        </Box>
      )}
      {lain && (
        <Box>
          <Judul>Perubahan kehadiran lainnya</Judul>
          <Teks>{lain.ringkasan}</Teks>
          {lain.dikosongkan && <Teks>{lain.dikosongkan}</Teks>}
          {lain.baris.length > 0 && <DaftarBerhalaman label="Rincian perubahan kehadiran lainnya" baris={lain.baris} />}
          {lain.terpotong && <Alert severity="info" sx={{ mt: 1 }}>{lain.terpotong}</Alert>}
        </Box>
      )}
    </Stack>
  );
}

BagianKehadiran.propTypes = { ringkas: PropTypes.object.isRequired };

export default memo(BagianKehadiran);
