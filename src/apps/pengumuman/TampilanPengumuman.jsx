// Isi halaman pengumuman portal wali (portal guru memakai pesannya, tampilannya di apps/guru-sekolah/pengumuman).
// Permukaan luarnya (kartu) milik portal; di sini hanya warna tema, tanpa komponen kaca. Isi pengumuman teks polos.
import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, ButtonBase, Pagination, Skeleton, Typography } from '@mui/material';
import { formatWaktu } from 'src/components/wali-mobile/mobileConfig';
import { aksesTertutup, tidakTersedia } from './dataPengumuman';

export const PESAN_BELUM_TERSEDIA = 'Pengumuman belum tersedia.';
export const PESAN_RINCIAN_TIDAK_ADA = 'Pengumuman ini tidak tersedia. Sekolah mungkin sudah menariknya.';

const Memuat = ({ tinggi }) => <Skeleton variant="rounded" height={tinggi} aria-label="Memuat pengumuman" />;
Memuat.propTypes = { tinggi: PropTypes.number.isRequired };

export const PESAN_AKSES_DITUTUP = 'Pengumuman tidak dapat dibuka dengan akun ini.';

const Galat = ({ query, pesan404 }) =>
  aksesTertutup(query.error) ? (
    <Alert severity="info">{tidakTersedia(query.error) ? pesan404 : PESAN_AKSES_DITUTUP}</Alert>
  ) : (
    <Alert severity="error" action={<Button color="inherit" onClick={() => query.refetch()}>Coba lagi</Button>}>
      Pengumuman gagal dimuat.
    </Alert>
  );
Galat.propTypes = { query: PropTypes.object.isRequired, pesan404: PropTypes.string.isRequired };

export const DaftarPengumuman = ({ query, halaman, onHalaman, dasar, timeZone }) => {
  if (query.isPending) return <Memuat tinggi={240} />;
  if (query.isError && (!query.data || aksesTertutup(query.error))) return <Galat query={query} pesan404={PESAN_BELUM_TERSEDIA} />;
  const { butir, jumlahHalaman } = query.data;
  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'minmax(0, 1fr)', opacity: query.isPlaceholderData ? 0.6 : 1 }}>
      {butir.length === 0 ? (
        <Typography color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
          {halaman > 1 ? 'Tidak ada pengumuman di halaman ini.' : 'Belum ada pengumuman.'}
        </Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
          {butir.map((b) => (
            <Box component="li" key={b.id}>
              <ButtonBase
                component={RouterLink}
                to={`${dasar}/${encodeURIComponent(b.id)}`}
                sx={{ width: '100%', display: 'block', textAlign: 'left', p: 1.5, borderRadius: '12px', border: '1px solid', borderColor: 'divider', bgcolor: b.belumDibaca ? 'action.hover' : 'transparent', '&:hover': { bgcolor: 'action.selected' }, '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'primary.main' } }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Typography sx={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: b.belumDibaca ? 700 : 600, overflowWrap: 'anywhere' }}>{b.judul}</Typography>
                  {b.belumDibaca && <Box role="img" aria-label="Belum dibaca" sx={{ width: 10, height: 10, flexShrink: 0, borderRadius: '50%', bgcolor: 'error.main' }} />}
                </Box>
                <Typography sx={{ fontSize: 14, color: 'text.secondary', mt: 0.25, overflowWrap: 'anywhere' }}>{b.ringkas}</Typography>
                <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.75 }}>{formatWaktu(b.terkirimAt, timeZone)}</Typography>
              </ButtonBase>
            </Box>
          ))}
        </Box>
      )}
      {(jumlahHalaman > 1 || halaman > 1) && (
        <Box sx={{ display: 'flex', justifyContent: 'center', pt: 1 }}>
          <Pagination count={jumlahHalaman} page={halaman} onChange={(_, p) => onHalaman(p)} shape="rounded" />
        </Box>
      )}
    </Box>
  );
};
DaftarPengumuman.propTypes = {
  query: PropTypes.object.isRequired,
  halaman: PropTypes.number.isRequired,
  onHalaman: PropTypes.func.isRequired,
  dasar: PropTypes.string.isRequired,
  timeZone: PropTypes.string,
};

export const RincianPengumuman = ({ query, timeZone }) => {
  if (query.isPending) return <Memuat tinggi={240} />;
  if (query.isError && (!query.data || aksesTertutup(query.error))) return <Galat query={query} pesan404={PESAN_RINCIAN_TIDAK_ADA} />;
  const r = query.data;
  return (
    <Box component="article">
      <Typography component="h2" sx={{ fontSize: 20, fontWeight: 700, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{r.judul}</Typography>
      <Typography sx={{ fontSize: 13.5, color: 'text.secondary', mt: 0.5 }}>
        {[r.sekolahNama, formatWaktu(r.terkirimAt, timeZone)].filter(Boolean).join(', ')}
      </Typography>
      <Typography sx={{ fontSize: 15.5, lineHeight: 1.7, mt: 2, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{r.isi}</Typography>
    </Box>
  );
};
RincianPengumuman.propTypes = { query: PropTypes.object.isRequired, timeZone: PropTypes.string };
