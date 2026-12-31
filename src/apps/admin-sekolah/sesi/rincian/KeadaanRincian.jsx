// Memuat dan gagal di dalam panel. Rancangan tidak menggambarnya: mengikuti rangka (.sx-sk) dan keadaan gagal
// (.sx-em.er) halaman, serta kotak penanda (.sx-bn.pn) bila data lama masih tampil.
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconAlertTriangle } from '@tabler/icons-react';
import { HURUF_JUDUL } from '../../../../theme/admin/token.js';

const Batang = ({ lebar, tinggi = 14, jarak = 0, radius = 6 }) => (
  <Box
    aria-hidden
    sx={(t) => ({
      height: tinggi, width: lebar, mt: `${jarak}px`, borderRadius: `${radius}px`, background: t.admin.warna.kabut,
      '@keyframes denyutRincian': { '50%': { opacity: 0.45 } },
      animation: t.admin.kurangiGerak ? 'none' : 'denyutRincian 1.3s ease-in-out infinite',
    })}
  />
);
Batang.propTypes = { lebar: PropTypes.string.isRequired, tinggi: PropTypes.number, jarak: PropTypes.number, radius: PropTypes.number };

export const Memuat = () => (
  <Box role="status" aria-label="Memuat rincian sesi">
    <Batang lebar="100%" tinggi={52} radius={12} />
    <Batang lebar="40%" jarak={28} />
    <Batang lebar="100%" tinggi={40} jarak={14} radius={10} />
    <Batang lebar="100%" tinggi={40} jarak={8} radius={10} />
    <Batang lebar="70%" jarak={28} />
    <Batang lebar="85%" jarak={8} />
  </Box>
);

const TombolUlang = ({ sibuk, onUlang }) => (
  <ButtonBase
    disabled={sibuk}
    onClick={onUlang}
    sx={(t) => ({
      minHeight: 44, p: '0 16px', borderRadius: '12px', border: `1px solid ${t.admin.warna.garis}`, background: t.admin.warna.kertas,
      color: t.admin.warna.tinta900, fontFamily: 'inherit', fontWeight: 600, fontSize: '13px', lineHeight: 1,
      '&:hover': { background: t.admin.warna.kabut, borderColor: t.admin.warna.garisKontrol },
      '&.Mui-disabled': { opacity: 0.55 },
    })}
  >
    Coba lagi
  </ButtonBase>
);
TombolUlang.propTypes = { sibuk: PropTypes.bool, onUlang: PropTypes.func.isRequired };

/** Tidak ada yang bisa ditampilkan. `galat`: hasil `galatRincian`. */
export const Gagal = ({ galat, sibuk, onUlang }) => (
  <Box role="alert" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', p: '48px 0', textAlign: 'center' }}>
    <Box
      aria-hidden
      sx={(t) => ({
        width: 64, height: 64, borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: t.admin.penanda, color: t.admin.status.terlambat,
      })}
    >
      <IconAlertTriangle size={28} stroke={1.5} />
    </Box>
    <Box component="h3" sx={{ m: '16px 0 4px', fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: '16px', lineHeight: 1.4 }}>
      {galat.judul}
    </Box>
    <Box component="p" sx={(t) => ({ m: 0, maxWidth: 460, color: t.admin.warna.tinta500 })}>{galat.pesan}</Box>
    {galat.bisaUlang && <Box sx={{ mt: '20px' }}><TombolUlang sibuk={sibuk} onUlang={onUlang} /></Box>}
  </Box>
);

/** Penyegaran gagal selagi data lama masih tampil. */
export const PesanSegar = ({ galat, sibuk, onUlang }) => (
  <Box
    role="alert"
    sx={(t) => ({
      display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px', p: '14px 12px 14px 16px', mb: '12px',
      borderRadius: '12px', background: t.admin.penanda, color: t.admin.warna.tinta700, fontSize: '15px', lineHeight: 1.5,
    })}
  >
    <Box component="span" sx={{ flex: '1 1 200px', minWidth: 0 }}>{galat.pesan}</Box>
    {galat.bisaUlang && <TombolUlang sibuk={sibuk} onUlang={onUlang} />}
  </Box>
);

const bentukGagal = PropTypes.shape({ judul: PropTypes.string.isRequired, pesan: PropTypes.string.isRequired, bisaUlang: PropTypes.bool });
Gagal.propTypes = { galat: bentukGagal.isRequired, sibuk: PropTypes.bool, onUlang: PropTypes.func.isRequired };
PesanSegar.propTypes = { galat: bentukGagal.isRequired, sibuk: PropTypes.bool, onUlang: PropTypes.func.isRequired };
