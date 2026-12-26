import { alpha } from '@mui/material/styles';
import { HURUF_ISI, HURUF_JUDUL, MEREK, PERMUKAAN, STATUS_LATAR, STATUS_TEKS, TINTA } from 'src/theme/admin/token';

export { HURUF_ISI, HURUF_JUDUL };

const PASANGAN_STATUS = (kunci) => [STATUS_TEKS[kunci], STATUS_LATAR[kunci]];

// Warna nada status [teks, latar] untuk mode terang, menurut tag rancangan. Mode gelap memakai teks putih di atas teks
// berwarna 38%. `ungu` hanya dipakai untuk status Sakit (nadaKehadiran), jadi warnanya mengikuti Sakit di rancangan.
export const WARNA = {
  hadir: PASANGAN_STATUS('hadir'),
  sukses: PASANGAN_STATUS('sakit'),
  sakit: PASANGAN_STATUS('sakit'),
  ungu: PASANGAN_STATUS('sakit'),
  peringatan: PASANGAN_STATUS('terlambat'),
  info: PASANGAN_STATUS('izin'),
  galat: PASANGAN_STATUS('alpa'),
  primer: [MEREK[800], MEREK[100]],
  netral: [TINTA[700], PERMUKAAN.kabut],
};

export const warnaNada = (nada) => WARNA[nada] || WARNA.netral;

/**
 * Warna netral dan merek rancangan. Rancangan hanya terang; mode gelap memakai warna tema supaya halaman yang belum
 * memakai tema desain tetap terbaca.
 */
export const warnaDesain = (theme) => {
  if (theme.palette.mode === 'dark') {
    return {
      kertas: theme.palette.background.paper,
      kabut: alpha('#fff', 0.06),
      garis: theme.palette.divider,
      garisKontrol: alpha('#fff', 0.35),
      teks: theme.palette.text.primary,
      teksKuat: theme.palette.text.primary,
      redup: theme.palette.text.secondary,
      merek50: alpha(MEREK[500], 0.18),
      merek100: alpha(MEREK[500], 0.32),
      merekTeks: MEREK[200],
      merek: MEREK[400],
      galatLatar: alpha(STATUS_TEKS.alpa, 0.3),
      galatTeks: '#FFB3B8',
    };
  }
  return {
    kertas: PERMUKAAN.kertas,
    kabut: PERMUKAAN.kabut,
    garis: PERMUKAAN.garis,
    garisKontrol: PERMUKAAN.garisKontrol,
    teks: TINTA[900],
    teksKuat: TINTA[700],
    redup: TINTA[500],
    merek50: MEREK[50],
    merek100: MEREK[100],
    merekTeks: MEREK[800],
    merek: MEREK[500],
    galatLatar: STATUS_LATAR.alpa,
    galatTeks: STATUS_TEKS.alpa,
  };
};
