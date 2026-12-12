import PropTypes from 'prop-types';
import { Alert, Box, Typography } from '@mui/material';
import { WARNA_SIFAT, formatTanggal } from '../../agenda-akademik/aturanAgenda';
import {
  PESAN_SEMESTER_BELUM_DIATUR, keadaanBlok, labelHari, labelPekanEfektif, labelSemester, teksDiperbarui,
} from '../aturanKepalaSekolah';
import ChipTema from './ChipTema';

const KEPALA_JABATAN = 'Kepala Sekolah';

/**
 * Kepala halaman Ringkasan: tanggal, status hari (`hari.sifat` dan `hari.label`), semester aktif, pekan efektif, dan waktu
 * pembaruan. Nama sekolah belum ada di konteks web, jadi tidak ditampilkan.
 */
const KepalaRingkasan = ({ data, meta, memuat = false }) => {
  const hari = data?.hari;
  const semester = data?.semester;
  const keadaanHari = keadaanBlok(hari);
  const semesterBelum = keadaanBlok(semester) === 'belum_diatur' || keadaanBlok(data?.pekan_efektif) === 'belum_diatur';
  const tanggal = keadaanHari === 'ok' && hari.tanggal ? formatTanggal(hari.tanggal) : null;
  const diperbarui = teksDiperbarui(meta);
  const info = [labelSemester(semester), labelPekanEfektif(data?.pekan_efektif)].filter(Boolean);

  return (
    <Box component="header" sx={{ mb: 2.5 }}>
      <Typography component="h1" variant="h4" fontWeight={700}>Ringkasan</Typography>
      <Typography variant="body2" color="text.secondary">{`Dashboard ${KEPALA_JABATAN}`}</Typography>
      {!memuat && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.5 }}>
          {tanggal && <Typography variant="body1" fontWeight={500}>{tanggal}</Typography>}
          {keadaanHari === 'ok' && <ChipTema label={labelHari(hari)} warna={WARNA_SIFAT[hari.sifat] ?? 'grey.500'} />}
          {keadaanHari === 'galat' && <Typography variant="body2">Status hari belum dapat dimuat.</Typography>}
          {info.map((teks) => <Typography key={teks} variant="body2">{teks}</Typography>)}
          {diperbarui && <Typography variant="caption" color="text.secondary">{diperbarui}</Typography>}
        </Box>
      )}
      {!memuat && semesterBelum && (
        <Alert severity="info" sx={{ mt: 1.5 }}>{PESAN_SEMESTER_BELUM_DIATUR}</Alert>
      )}
    </Box>
  );
};

KepalaRingkasan.propTypes = {
  data: PropTypes.object,
  meta: PropTypes.object,
  memuat: PropTypes.bool,
};

export default KepalaRingkasan;
