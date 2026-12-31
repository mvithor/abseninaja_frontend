import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import { IconAlertTriangle } from '@tabler/icons-react';
import { BELUM_DIISI, DIMENSI } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { persen } from 'src/components/dashboard-guru-bk/bkUi';
import {
  FONT_ISI,
  FONT_JUDUL,
  PONSEL_BK,
  RADIUS,
  RADIUS_TAG,
  campurWarna,
  gayaKartu,
  useToken,
} from '../tampilan/tokenBk';

const TINGGI_BATANG = 112;
const TINGGI_AREA = 172;

// Subjudul sebaran menurut rancangan (DSUB); keterangan di pemetaanConfig dipakai halaman lain.
const SUBJUDUL = {
  ekonomi: 'Penghasilan orang tua per bulan',
  geografis: 'Jarak rumah ke sekolah',
  kesehatan: 'Kondisi kesehatan yang perlu diketahui sekolah',
  kendaraan: 'Moda ke sekolah',
  ekskul: 'Keikutsertaan ekstrakurikuler',
};

/**
 * Warna batang kategori (rancangan catColor): kategori perlu perhatian memakai amber, "Belum diisi"
 * abu garis, sisanya gradasi merek dari muda ke tua mengikuti urutan kategori.
 */
const warnaBatang = (t, daftar, kode) => {
  const k = daftar.find((x) => x.kode === kode);
  if (!k) return t.m500;
  if (k.perhatian) return t.telat;
  if (k.kode === BELUM_DIISI) return t.garis;
  const biasa = daftar.filter((x) => !x.perhatian && x.kode !== BELUM_DIISI);
  const i = biasa.findIndex((x) => x.kode === kode);
  const pct = biasa.length > 1 ? Math.round(30 + (i / (biasa.length - 1)) * 70) : 100;
  return campurWarna(t.m700, t.m200, pct);
};

/**
 * Sebaran satu dimensi sebagai penyaring tabel (rancangan .pmt-fct): deretan dimensi di atas,
 * lalu batang per kategori. Menekan satu batang menyaring tabel murid di bawahnya,
 * menekannya lagi melepas saringan.
 */
const SebaranDimensi = ({ ringkasan, isLoading, dimensi, kategori, onPilihDimensi, onPilihKategori }) => {
  const t = useToken();
  const meta = DIMENSI.find((d) => d.kode === dimensi);
  const data = ringkasan?.dimensi?.find((d) => d.kode === dimensi);
  const daftar = data?.kategori || [];
  const total = ringkasan?.total_siswa || 0;
  const maks = daftar.reduce((a, b) => Math.max(a, b.jumlah || 0), 0) || 1;
  const fokus = { '&.Mui-focusVisible': { boxShadow: `0 0 0 2px ${t.m500}` } };

  return (
    <Box
      component="section"
      aria-label={`Sebaran ${meta?.label || ''}`}
      sx={{ ...gayaKartu(t), p: '24px 28px', [PONSEL_BK]: { p: '16px 14px' } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', mb: '14px' }}>
        <Box>
          <Box component="h2" sx={{ m: 0, font: `600 18px/1.4 ${FONT_JUDUL}`, color: t.t9 }}>
            Sebaran {meta?.label || ''}
          </Box>
          <Box sx={{ mt: '2px', fontSize: 15, color: t.t5 }}>{SUBJUDUL[dimensi]}</Box>
        </Box>
        <Box sx={{ fontSize: 15, color: t.t5, [PONSEL_BK]: { display: 'none' } }}>
          Tekan kategori untuk menyaring tabel.
        </Box>
      </Box>

      <Box
        role="tablist"
        aria-label="Dimensi pemetaan"
        sx={{
          display: 'flex',
          gap: '6px',
          mb: '14px',
          flexWrap: 'wrap',
          borderRadius: '0px',
          [PONSEL_BK]: {
            flexWrap: 'nowrap',
            overflowX: 'auto',
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          },
        }}
      >
        {DIMENSI.map((d) => {
          const Icon = d.icon;
          const dipilih = d.kode === dimensi;
          const jumlah = ringkasan?.dimensi?.find((x) => x.kode === d.kode)?.jumlah_perhatian;
          return (
            <ButtonBase
              key={d.kode}
              role="tab"
              aria-selected={dipilih}
              onClick={() => onPilihDimensi(d.kode)}
              sx={{
                display: 'inline-flex',
                flex: '0 0 auto',
                alignItems: 'center',
                gap: '8px',
                minHeight: 44,
                px: '14px',
                borderRadius: `${RADIUS}px`,
                bgcolor: dipilih ? t.m100 : t.kabut,
                color: dipilih ? t.m800 : t.t7,
                font: `600 13px/1 ${FONT_ISI}`,
                whiteSpace: 'nowrap',
                '&:hover': { bgcolor: dipilih ? t.m100 : t.m50 },
                ...fokus,
              }}
            >
              <Icon size={18} stroke={1.7} />
              <span>{d.label}</span>
              {!isLoading && jumlah !== undefined && (
                <Box
                  component="span"
                  aria-label={`${jumlah} murid perlu perhatian`}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    minHeight: 22,
                    px: '7px',
                    borderRadius: `${RADIUS_TAG}px`,
                    bgcolor: t.kertas,
                    color: t.t9,
                    font: `600 12px/1 ${FONT_ISI}`,
                    '& svg': { color: t.telat },
                  }}
                >
                  <IconAlertTriangle size={12} stroke={2.2} />
                  {jumlah}
                </Box>
              )}
            </ButtonBase>
          );
        })}
      </Box>

      {isLoading || !data ? (
        <Skeleton variant="rounded" height={TINGGI_AREA + 68} sx={{ borderRadius: `${RADIUS}px` }} />
      ) : (
        <Box
          role="group"
          aria-label="Sebaran per kategori"
          sx={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: '14px',
            pt: '4px',
            borderRadius: '0px',
            [PONSEL_BK]: { gap: '8px', overflowX: 'auto' },
          }}
        >
          {daftar.map((k) => {
            const aktif = k.kode === kategori;
            const tinggi = k.jumlah ? Math.max(6, Math.round((k.jumlah / maks) * TINGGI_BATANG)) : 0;
            return (
              <ButtonBase
                key={k.kode}
                onClick={() => onPilihKategori(aktif ? '' : k.kode)}
                aria-pressed={aktif}
                aria-label={`${k.label}: ${k.jumlah} murid, ${persen(k.jumlah, total)}%${k.perhatian ? ', perlu perhatian' : ''}. ${aktif ? 'Hapus saringan' : 'Saring tabel'}`}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  alignSelf: 'stretch',
                  gap: '8px',
                  flex: '1 1 0',
                  minWidth: 64,
                  p: '10px 4px',
                  borderRadius: `${RADIUS}px`,
                  bgcolor: aktif ? t.m50 : 'transparent',
                  '&:hover': { bgcolor: aktif ? t.m50 : t.kabut },
                  [PONSEL_BK]: { minWidth: 76 },
                  ...fokus,
                }}
              >
                <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', width: '100%', maxWidth: 92, height: TINGGI_AREA, borderRadius: '0px' }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.2 }}>
                    <Box component="b" sx={{ font: `600 20px/1.2 ${FONT_JUDUL}`, color: t.t9, fontVariantNumeric: 'tabular-nums' }}>
                      {k.jumlah}
                    </Box>
                    <Box component="span" sx={{ fontSize: 14, color: t.t5 }}>
                      {persen(k.jumlah, total)}%
                    </Box>
                  </Box>
                  <Box
                    sx={{
                      flex: 'none',
                      width: '100%',
                      height: `${tinggi}px`,
                      borderRadius: '8px 8px 4px 4px',
                      bgcolor: warnaBatang(t, daftar, k.kode),
                      opacity: kategori && !aktif ? 0.35 : 1,
                      transition: 'height 160ms ease-out, opacity 140ms',
                      '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                    }}
                  />
                </Box>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'center',
                    gap: '4px',
                    minHeight: 36,
                    font: `600 13px/1.3 ${FONT_ISI}`,
                    color: k.perhatian ? t.t9 : t.t7,
                    textAlign: 'center',
                    '& svg': { flex: '0 0 13px', mt: '2px', color: t.telat },
                  }}
                >
                  {k.perhatian && <IconAlertTriangle size={13} stroke={2} />}
                  {k.label}
                </Box>
              </ButtonBase>
            );
          })}
        </Box>
      )}
    </Box>
  );
};

SebaranDimensi.propTypes = {
  ringkasan: PropTypes.object,
  isLoading: PropTypes.bool,
  dimensi: PropTypes.string.isRequired,
  kategori: PropTypes.string,
  onPilihDimensi: PropTypes.func.isRequired,
  onPilihKategori: PropTypes.func.isRequired,
};

export default SebaranDimensi;
