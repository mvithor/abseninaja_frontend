// Kartu dasbor dan keadaan bloknya (memuat, belum tersedia, galat, semester kosong).
import PropTypes from 'prop-types';
import { Box, Button, Paper, Skeleton, Typography } from '@mui/material';
import SemesterKosong from 'src/components/semester-kosong/SemesterKosong';
import { adalahTanpaSemesterAktif } from 'src/utils/semesterKosong';
import { adalahBelumTersedia, PESAN_BELUM_TERSEDIA } from '../sumber/muat.js';
import { PONSEL } from './layar.js';
import { HURUF_JUDUL } from '../../../../theme/admin/token.js';

// Judul kartu kolom kanan menurut rancangan: Poppins 14/400 abu.
const JUDUL_KECIL = { fontFamily: HURUF_JUDUL, fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.4, color: 'text.secondary' };

/** `kecil`: judul kartu kolom kanan. */
const Kartu = ({ judul, idJudul, aksi, kecil, children, sx }) => (
  <Paper
    variant="outlined"
    component="section"
    aria-labelledby={idJudul}
    sx={{ borderRadius: '12px', p: '24px 28px', minWidth: 0, [PONSEL]: { p: '18px 16px' }, ...sx }}
  >
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
      <Typography
        id={idJudul}
        variant="h5"
        component="h2"
        sx={kecil ? JUDUL_KECIL : undefined}
      >
        {judul}
      </Typography>
      {aksi}
    </Box>
    {children}
  </Paper>
);

Kartu.propTypes = {
  judul: PropTypes.string.isRequired,
  idJudul: PropTypes.string.isRequired,
  aksi: PropTypes.node,
  kecil: PropTypes.bool,
  children: PropTypes.node.isRequired,
  sx: PropTypes.object,
};

export const Keterangan = ({ children, tinggi = 96 }) => (
  <Box role="status" sx={{ minHeight: tinggi, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
    <Typography variant="body2" color="text.secondary">{children}</Typography>
  </Box>
);
Keterangan.propTypes = { children: PropTypes.node.isRequired, tinggi: PropTypes.number };

export const GalatMuat = ({ onUlang, tinggi = 96 }) => (
  <Box role="alert" sx={{ minHeight: tinggi, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
    <Typography variant="body2" color="text.secondary">Data gagal dimuat. Periksa koneksi lalu coba lagi.</Typography>
    <Button size="small" variant="outlined" onClick={() => onUlang?.()}>Coba lagi</Button>
  </Box>
);
GalatMuat.propTypes = { onUlang: PropTypes.func, tinggi: PropTypes.number };

/** Muat ulang gagal tetapi data lama masih ada: dinyatakan, bukan diam-diam ditampilkan sebagai terbaru. */
export const DataUsang = ({ onUlang }) => (
  <Box role="status" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, px: 1, pb: 1 }}>
    <Typography variant="body2" color="text.secondary">Gagal memuat ulang. Data mungkin belum terbaru.</Typography>
    <Button size="small" variant="text" onClick={() => onUlang?.()}>Coba lagi</Button>
  </Box>
);
DataUsang.propTypes = { onUlang: PropTypes.func };

/**
 * `children` = fungsi penggambar data; hanya dipanggil bila datanya ada. `hariIni`: jawaban bertanggal lain tidak
 * ditampilkan sebagai data hari ini. `tanpaSemester`: pengganti keadaan semester kosong (sekolah baru).
 */
export const IsiKueri = ({ kueri, tinggi = 96, hariIni, tanpaSemester, children }) => {
  const { data, error, refetch } = kueri;
  if (adalahBelumTersedia(data)) return <Keterangan tinggi={tinggi}>{PESAN_BELUM_TERSEDIA}</Keterangan>;
  if (data !== undefined && data !== null) {
    if (hariIni && data.tanggal && data.tanggal !== hariIni) return <Keterangan tinggi={tinggi}>Menunggu data hari ini.</Keterangan>;
    return (
      <>
        {error && <DataUsang onUlang={refetch} />}
        {children(data)}
      </>
    );
  }
  if (adalahTanpaSemesterAktif(error)) return tanpaSemester ?? <SemesterKosong peran="admin" ringkas />;
  if (error) return <GalatMuat tinggi={tinggi} onUlang={refetch} />;
  return <Skeleton variant="rounded" height={tinggi} aria-label="Memuat" />;
};
IsiKueri.propTypes = {
  kueri: PropTypes.object.isRequired, tinggi: PropTypes.number, hariIni: PropTypes.string, tanpaSemester: PropTypes.node,
  children: PropTypes.func.isRequired,
};

export default Kartu;
