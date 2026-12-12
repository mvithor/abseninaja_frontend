import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Chip, Skeleton, Typography, useTheme } from '@mui/material';
import Grid from '@mui/material/Grid';
import { IconAlertTriangle, IconX } from '@tabler/icons-react';
import KartuDasbor, { TombolPil } from 'src/components/glass/KartuDasbor';
import GrafikKolom, { BarisTooltip } from 'src/components/glass/GrafikKolom';
import GaugeRuas from 'src/components/glass/GaugeRuas';
import { ORANYE, permukaanGlassPil, UNGU } from 'src/components/glass/gayaDasbor';
import { masukBertahap } from 'src/components/glass/glassGaya';
import { DIMENSI } from 'src/components/pemetaan-siswa/pemetaanConfig';

const persen = (n, total) => (total ? Math.round((n / total) * 100) : 0);
const JARAK = { xs: 2, md: 2.5 };

// Pemilih dimensi berbentuk bilah pil (seperti menu atas referensi) + grafik kolom distribusi kategori +
// gauge "perlu perhatian". Klik kolom kategori = filter tabel; klik lagi = batal. Props sama seperti sebelumnya.
const DistribusiDimensiPanel = ({ ringkasan, isLoading, dimensi, kategori, onPilihDimensi, onPilihKategori, onLihatPerhatian }) => {
  const theme = useTheme();
  const mode = theme.palette.mode;
  const [sorot, setSorot] = useState('');
  const dataDimensi = ringkasan?.dimensi?.find((d) => d.kode === dimensi);
  const meta = DIMENSI.find((d) => d.kode === dimensi);
  const total = ringkasan?.total_siswa || 0;
  const perhatian = dataDimensi?.jumlah_perhatian ?? 0;
  const daftarKategori = dataDimensi?.kategori || [];
  const terbanyak = daftarKategori.reduce((a, b) => (b.jumlah > (a?.jumlah ?? -1) ? b : a), null);
  const kategoriAktif = daftarKategori.find((k) => k.kode === kategori);
  const aktif = sorot || kategori || terbanyak?.kode || '';

  return (
    <Box sx={{ mb: 3 }}>
      {/* Pemilih dimensi: bilah pil, tab aktif = pil putih berbayang */}
      <Box
        role="tablist"
        aria-label="Dimensi pemetaan"
        sx={(t) => ({
          ...permukaanGlassPil(t),
          display: 'grid',
          gridAutoFlow: 'column',
          gridAutoColumns: { xs: 'minmax(140px, 1fr)', md: '1fr' },
          gap: 0.5,
          p: 0.75,
          mb: JARAK,
          overflowX: 'auto',
          ...masukBertahap(60),
        })}
      >
        {DIMENSI.map((d) => {
          const Icon = d.icon;
          const jumlah = ringkasan?.dimensi?.find((x) => x.kode === d.kode)?.jumlah_perhatian ?? 0;
          const dipilih = d.kode === dimensi;
          return (
            <ButtonBase
              key={d.kode}
              role="tab"
              aria-selected={dipilih}
              aria-label={`${d.label}: ${isLoading ? 'memuat' : `${jumlah} siswa perlu perhatian`}`}
              title={d.keterangan}
              onClick={() => onPilihDimensi(d.kode)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1,
                minHeight: 48,
                px: 2,
                borderRadius: '999px',
                fontSize: '0.9375rem',
                fontWeight: dipilih ? 600 : 500,
                color: dipilih ? 'text.primary' : 'text.secondary',
                bgcolor: dipilih ? (mode === 'dark' ? 'rgba(255,255,255,0.14)' : '#fff') : 'transparent',
                boxShadow: dipilih && mode !== 'dark' ? '0 4px 14px rgba(76,84,180,0.14)' : 'none',
                transition: 'background-color .2s, color .2s, box-shadow .2s',
                '&:hover': { color: 'text.primary' },
                '&.Mui-focusVisible': { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
              }}
            >
              <Icon size={18} stroke={1.7} aria-hidden />
              <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{d.label}</Box>
              {!isLoading && jumlah > 0 && (
                <Box
                  component="span"
                  aria-hidden
                  sx={{ minWidth: 22, height: 22, px: 0.75, borderRadius: '999px', display: 'inline-grid', placeItems: 'center', fontSize: '0.75rem', fontWeight: 600, color: '#fff', bgcolor: '#F0623A' }}
                >
                  {jumlah}
                </Box>
              )}
            </ButtonBase>
          );
        })}
      </Box>

      <Grid container spacing={JARAK}>
        {/* Distribusi kategori (grafik kolom) */}
        <Grid size={{ xs: 12, lg: 8 }} sx={masukBertahap(140)}>
          <KartuDasbor title={`Distribusi ${meta?.label || ''}`} subtitle={meta?.keterangan}>
            {isLoading || !dataDimensi ? (
              <Skeleton variant="rounded" height={360} sx={{ borderRadius: '20px' }} />
            ) : (
              <>
                <Box sx={{ mb: 3 }}>
                  <Typography variant="body1" color="text.secondary" sx={{ mb: 0.5 }}>
                    Kategori terbanyak · {terbanyak?.label || '-'}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
                    <Typography component="p" sx={{ fontSize: { xs: '2rem', sm: '2.5rem' }, lineHeight: 1.1, fontWeight: 600, letterSpacing: '-0.02em' }}>
                      {terbanyak?.jumlah ?? 0}
                      <Box component="span" sx={{ color: 'text.disabled', fontWeight: 500 }}>/{total}</Box>
                    </Typography>
                    <Box
                      component="span"
                      sx={{ px: 1, py: 0.25, borderRadius: '8px', fontSize: '0.8125rem', fontWeight: 600, color: '#fff', bgcolor: terbanyak?.perhatian ? '#F0623A' : '#4CAF50' }}
                    >
                      {persen(terbanyak?.jumlah ?? 0, total)}%
                    </Box>
                  </Box>
                </Box>

                <GrafikKolom
                  key={dimensi}
                  ariaLabel={`Distribusi siswa menurut kategori ${meta?.label || ''}`}
                  aktif={aktif}
                  dipilih={kategori}
                  onSorot={setSorot}
                  onPilih={(kode) => onPilihKategori(kode === kategori ? '' : kode)}
                  lebarMin={daftarKategori.length > 5 ? 76 : 88}
                  kolom={daftarKategori.map((k) => ({
                    kode: k.kode,
                    label: k.perhatian ? `⚠ ${k.label}` : k.label,
                    nada: k.perhatian ? 'perhatian' : 'primer',
                    ariaLabel: `${k.label}: ${k.jumlah} siswa, ${persen(k.jumlah, total)} persen${k.perhatian ? ', perlu perhatian' : ''}. ${kategori === k.kode ? 'Hapus filter' : 'Filter tabel'}`,
                    segmen: [{ nilai: k.jumlah, peran: 'utama' }],
                  }))}
                  renderTooltip={(kol) => {
                    const k = daftarKategori.find((x) => x.kode === kol.kode);
                    return (
                      <>
                        <BarisTooltip warna={k.perhatian ? ORANYE : UNGU} nilai={k.jumlah} teks="siswa" />
                        <BarisTooltip warna={k.perhatian ? ORANYE : UNGU} nilai={`${persen(k.jumlah, total)}%`} teks={k.perhatian ? 'perlu perhatian' : 'dari siswa'} />
                      </>
                    );
                  }}
                />

                <Box sx={{ mt: 2.5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                  {kategoriAktif ? (
                    <Chip
                      label={`Filter tabel: ${kategoriAktif.label}`}
                      onDelete={() => onPilihKategori('')}
                      deleteIcon={<IconX size={14} />}
                      sx={{ fontWeight: 500, bgcolor: mode === 'dark' ? 'rgba(255,255,255,0.1)' : '#fff', boxShadow: '0 2px 8px rgba(76,84,180,0.10)' }}
                    />
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Arahkan kursor untuk menyorot, klik kolom untuk memfilter tabel di bawah. Kolom oranye bertanda ⚠ = kategori yang perlu perhatian BK.
                    </Typography>
                  )}
                </Box>
              </>
            )}
          </KartuDasbor>
        </Grid>

        {/* Perlu perhatian pada dimensi ini (gauge) */}
        <Grid size={{ xs: 12, lg: 4 }} sx={masukBertahap(220)}>
          <KartuDasbor title="Perlu Perhatian" subtitle={`Siswa dengan faktor perhatian di dimensi ${meta?.label?.toLowerCase() || ''}`}>
            {isLoading ? (
              <Skeleton variant="rounded" height={300} sx={{ borderRadius: '20px' }} />
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
                <GaugeRuas nada="perhatian" persen={persen(perhatian, total)} keterangan={`${perhatian} dari ${total} siswa`} />
                <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', mt: 2, maxWidth: 320 }}>
                  {perhatian
                    ? `${perhatian} siswa masuk kategori yang perlu ditindaklanjuti BK pada dimensi ini.`
                    : 'Tidak ada siswa yang perlu perhatian pada dimensi ini.'}
                </Typography>
                <Box sx={{ width: '100%', mt: 'auto', pt: 3 }}>
                  <TombolPil onClick={onLihatPerhatian} disabled={!perhatian} startIcon={<IconAlertTriangle size={18} />}>
                    Tampilkan siswa
                  </TombolPil>
                </Box>
              </Box>
            )}
          </KartuDasbor>
        </Grid>
      </Grid>
    </Box>
  );
};

DistribusiDimensiPanel.propTypes = {
  ringkasan: PropTypes.object,
  isLoading: PropTypes.bool,
  dimensi: PropTypes.string.isRequired,
  kategori: PropTypes.string,
  onPilihDimensi: PropTypes.func.isRequired,
  onPilihKategori: PropTypes.func.isRequired,
  onLihatPerhatian: PropTypes.func.isRequired,
};

export default DistribusiDimensiPanel;
