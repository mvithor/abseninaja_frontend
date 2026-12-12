import PropTypes from 'prop-types';
import { Alert, Box, Button, Typography } from '@mui/material';
import { WARNA_SIFAT, formatTanggal } from '../../agenda-akademik/aturanAgenda';
import {
  PESAN_BLOK_GALAT, PESAN_SEMESTER_BELUM_DIATUR, blokKepalaGalat, keadaanBlok, labelHari, labelPekanEfektif, labelSemester, teksDiperbarui,
} from '../aturanKepalaSekolah';
import ChipTema from './ChipTema';

const JABATAN_BAWAAN = 'Kepala Sekolah';

/**
 * Kepala halaman Ringkasan: nama sekolah (dari sesi; satu baris, disembunyikan bila tidak ada), tanggal, status hari
 * (`hari.sifat` dan `hari.label`), semester aktif, pekan efektif, dan waktu pembaruan. `jabatan` mengikuti bentuk
 * pendidikan ("Kepala Madrasah" untuk madrasah); cadangannya "Kepala Sekolah".
 */
const KepalaRingkasan = ({
  data, meta, memuat = false, onUlang, jabatan = JABATAN_BAWAAN, namaSekolah = null,
}) => {
  const hari = data?.hari;
  const semester = data?.semester;
  const keadaanHari = keadaanBlok(hari);
  const semesterBelum = keadaanBlok(semester) === 'belum_diatur' || keadaanBlok(data?.pekan_efektif) === 'belum_diatur';
  const tanggal = keadaanHari === 'ok' && hari.tanggal ? formatTanggal(hari.tanggal) : null;
  const diperbarui = teksDiperbarui(meta);
  const galatBlok = blokKepalaGalat(data);
  const info = [labelSemester(semester), labelPekanEfektif(data?.pekan_efektif)].filter(Boolean);

  return (
    <Box component="header" sx={{ mb: 2.5, minWidth: 0, maxWidth: '100%' }}>
      <Typography component="h1" variant="h4" fontWeight={700}>Ringkasan</Typography>
      {namaSekolah && (
        // Satu baris: nama panjang dipotong dengan elipsis, tidak pernah membuat gulir mendatar di layar sempit.
        <Typography variant="subtitle1" fontWeight={600} noWrap title={namaSekolah} sx={{ minWidth: 0, maxWidth: '100%' }}>
          {namaSekolah}
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary">{`Dashboard ${jabatan}`}</Typography>
      {!memuat && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.5 }}>
          {tanggal && <Typography variant="body1" fontWeight={500}>{tanggal}</Typography>}
          {keadaanHari === 'ok' && <ChipTema label={labelHari(hari)} warna={WARNA_SIFAT[hari.sifat] ?? 'grey.500'} />}
          {info.map((teks) => <Typography key={teks} variant="body2">{teks}</Typography>)}
          {diperbarui && <Typography variant="caption" color="text.secondary">{diperbarui}</Typography>}
        </Box>
      )}
      {!memuat && galatBlok.map((b) => (
        <Alert
          key={b.kunci}
          severity="error"
          role="alert"
          sx={{ mt: 1.5, alignItems: 'center' }}
          action={onUlang ? <Button color="inherit" size="small" onClick={onUlang}>Coba lagi</Button> : null}
        >
          {`${b.label}: ${PESAN_BLOK_GALAT}`}
        </Alert>
      ))}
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
  onUlang: PropTypes.func,
  jabatan: PropTypes.string,
  namaSekolah: PropTypes.string,
};

export default KepalaRingkasan;
