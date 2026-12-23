import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton, useMediaQuery, useTheme } from '@mui/material';
import { IconChartBar } from '@tabler/icons-react';
import { DIMENSI } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { persen } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, FONT_JUDUL, RADIUS, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import { Kartu, KeadaanKosongBk } from '../tampilan/potonganBk';
import { skalaSumbu } from './hitungBk';
import GalatPanel from './GalatPanel';

const TINGGI = 200;

/**
 * Pemetaan per dimensi sebagai grafik kolom (prototipe .cv). Menyorot satu kolom ikut menyorot
 * murid prioritas terkait di kartu sebelah; klik membuka Pemetaan Murid terfilter dimensi itu.
 * Di bawah 900px berganti menjadi batang horizontal (.hb) yang lebih mudah dipindai di ponsel.
 */
const GrafikDimensi = ({ ringkasan, isLoading, sorot, onSorot, onPilihDimensi, onLihatDaftar, galat, onCobaLagi }) => {
  const t = useToken();
  const ponsel = useMediaQuery(useTheme().breakpoints.down('md'));
  const total = ringkasan?.total_siswa || 0;

  const data = DIMENSI.map((d) => {
    const jumlah = ringkasan?.dimensi?.find((x) => x.kode === d.kode)?.jumlah_perhatian ?? 0;
    return { ...d, jumlah, pct: persen(jumlah, total) };
  });
  const tertinggi = data.reduce((a, b) => (b.jumlah > a.jumlah ? b : a), data[0]);
  const { langkah, puncak } = skalaSumbu(tertinggi?.jumlah ?? 0);
  const adaData = Boolean(ringkasan?.dimensi?.length) && total > 0;

  const ubahSorot = (kode) => onSorot(sorot === kode ? '' : kode);

  const keterangan = sorot ? (
    <>
      <Box component="b" sx={{ color: t.t9 }}>
        {data.find((d) => d.kode === sorot)?.label}
      </Box>
      : {data.find((d) => d.kode === sorot)?.jumlah} murid (
      {data.find((d) => d.kode === sorot)?.pct}% dari {total} murid binaan). Murid prioritas terkait
      disorot di daftar.
    </>
  ) : (
    'Arahkan kursor atau fokus ke kolom untuk menyorot murid prioritas terkait. Klik lagi untuk melepas.'
  );

  return (
    <Kartu
      judul="Pemetaan per dimensi"
      aksiLabel={onLihatDaftar ? 'Lihat daftar' : undefined}
      onAksi={onLihatDaftar}
    >
      {isLoading ? (
        <Skeleton variant="rounded" height={300} sx={{ borderRadius: `${RADIUS}px` }} />
      ) : galat ? (
        <GalatPanel judul="Data pemetaan gagal dimuat" pesan={galat} onCobaLagi={onCobaLagi} />
      ) : !adaData ? (
        <KeadaanKosongBk
          icon={IconChartBar}
          judul="Belum ada data pemetaan"
          aksiLabel={onLihatDaftar ? 'Isi pemetaan murid' : undefined}
          onAksi={onLihatDaftar}
        >
          Grafik muncul setelah pemetaan murid terisi.
        </KeadaanKosongBk>
      ) : (
        <>
          <Box sx={{ fontSize: 15, color: t.t5, mb: '2px' }}>
            Paling banyak perlu perhatian · {tertinggi?.label}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: '8px', mb: '4px' }}>
            <Box component="b" sx={{ font: `600 28px/1.15 ${FONT_JUDUL}`, color: t.t9 }}>
              {tertinggi?.jumlah ?? 0}
            </Box>
            <Box component="span" sx={{ fontSize: 15, color: t.t5 }}>
              dari {total} murid · {tertinggi?.pct ?? 0}%
            </Box>
          </Box>

          {ponsel ? (
            <Box component="ul" sx={{ listStyle: 'none', m: '12px 0 0', p: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {[...data]
                .sort((a, b) => b.jumlah - a.jumlah)
                .map((d) => {
                  const aktif = sorot === d.kode;
                  const maks = tertinggi?.jumlah || 1;
                  const Icon = d.icon;
                  return (
                    <Box component="li" key={d.kode}>
                      <ButtonBase
                        onClick={() => ubahSorot(d.kode)}
                        aria-pressed={aktif}
                        aria-label={`${d.label}: ${d.jumlah} murid, ${d.pct}% dari ${total} murid binaan`}
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: 'minmax(0, 132px) minmax(0, 1fr) 64px',
                          gap: '10px',
                          alignItems: 'center',
                          minHeight: 44,
                          px: '8px',
                          mx: '-8px',
                          width: 'calc(100% + 16px)',
                          borderRadius: `${RADIUS}px`,
                          textAlign: 'left',
                          bgcolor: aktif ? t.kabut : 'transparent',
                          '&:hover': { bgcolor: t.kabut },
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px', font: `600 13px/1.3 ${FONT_ISI}`, color: t.t9, minWidth: 0 }}>
                          <Icon size={18} stroke={1.6} style={{ color: t.m600, flex: '0 0 18px' }} />
                          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {d.label}
                          </Box>
                        </Box>
                        <Box sx={{ height: 12, borderRadius: '4px', bgcolor: aktif ? t.kertas : t.kabut, overflow: 'hidden' }}>
                          <Box sx={{ height: '100%', width: `${persen(d.jumlah, tertinggi?.jumlah || maks)}%`, bgcolor: aktif ? t.m700 : t.m500 }} />
                        </Box>
                        <Box sx={{ font: `600 13px/1.2 ${FONT_ISI}`, color: t.t9, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                          {d.jumlah}
                          <Box component="small" sx={{ fontWeight: 400, color: t.t5, ml: '4px', fontSize: 14 }}>
                            {d.pct}%
                          </Box>
                        </Box>
                      </ButtonBase>
                    </Box>
                  );
                })}
            </Box>
          ) : (
            <Box
              sx={{
                position: 'relative',
                display: 'grid',
                gridTemplateColumns: `28px repeat(${data.length}, minmax(0, 1fr))`,
                columnGap: '10px',
                mt: '18px',
              }}
            >
              <Box aria-hidden sx={{ position: 'relative', height: TINGGI, fontSize: 13, color: t.t5, fontVariantNumeric: 'tabular-nums' }}>
                {[0, langkah, langkah * 2, puncak].map((v) => (
                  <Box key={v} component="span" sx={{ position: 'absolute', right: 0, bottom: `${(v / puncak) * 100}%`, transform: 'translateY(50%)' }}>
                    {v}
                  </Box>
                ))}
              </Box>
              <Box
                sx={{
                  position: 'relative',
                  gridColumn: '2 / -1',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`,
                  columnGap: '10px',
                  height: TINGGI,
                  borderBottom: `1px solid ${t.garis}`,
                }}
              >
                {/* Garis bantu digambar sebagai elemen garis; portal di repo ini tanpa gradasi. */}
                {[langkah, langkah * 2, puncak].map((v) => (
                  <Box
                    key={`bantu-${v}`}
                    aria-hidden
                    sx={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: `${(v / puncak) * 100}%`,
                      height: '1px',
                      bgcolor: t.garis,
                      pointerEvents: 'none',
                    }}
                  />
                ))}
                {data.map((d) => {
                  const aktif = sorot === d.kode;
                  return (
                    <ButtonBase
                      key={d.kode}
                      onClick={() => ubahSorot(d.kode)}
                      onMouseEnter={() => onSorot(d.kode)}
                      onMouseLeave={() => onSorot('')}
                      onFocus={() => onSorot(d.kode)}
                      aria-pressed={aktif}
                      aria-label={`${d.label}: ${d.jumlah} murid (${d.pct}% dari ${total} murid binaan)`}
                      sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        minHeight: 44,
                        borderRadius: 0,
                      }}
                    >
                      <Box component="span" sx={{ font: `600 13px/1.2 ${FONT_ISI}`, color: t.t9, mb: '4px', fontVariantNumeric: 'tabular-nums' }}>
                        {d.jumlah}
                      </Box>
                      <Box
                        component="span"
                        sx={{
                          width: '100%',
                          maxWidth: 72,
                          height: `${Math.max(2, Math.round((d.jumlah / puncak) * TINGGI))}px`,
                          borderRadius: '8px 8px 2px 2px',
                          bgcolor: aktif ? t.m700 : sorot ? t.m200 : t.m500,
                          transition: 'background-color .14s ease',
                        }}
                      />
                    </ButtonBase>
                  );
                })}
              </Box>
              <Box
                sx={{
                  gridColumn: '2 / -1',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`,
                  columnGap: '10px',
                  mt: '8px',
                }}
              >
                {data.map((d) => {
                  const Icon = d.icon;
                  const aktif = sorot === d.kode;
                  return (
                    <ButtonBase
                      key={d.kode}
                      onClick={() => onPilihDimensi(d.kode)}
                      aria-label={`Buka pemetaan murid dimensi ${d.label}`}
                      sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '4px',
                        minHeight: 44,
                        p: '4px 2px',
                        borderRadius: `${RADIUS_TAG}px`,
                        font: `600 12px/1.25 ${FONT_ISI}`,
                        color: aktif ? t.m800 : t.t7,
                        bgcolor: aktif ? t.m50 : 'transparent',
                        textAlign: 'center',
                        '&:hover': { bgcolor: t.kabut },
                      }}
                    >
                      <Icon size={18} stroke={1.6} />
                      <span>{d.label}</span>
                    </ButtonBase>
                  );
                })}
              </Box>
            </Box>
          )}

          <Box
            aria-live="polite"
            sx={{
              mt: '12px',
              minHeight: 40,
              p: '10px 12px',
              borderRadius: `${RADIUS}px`,
              bgcolor: t.kabut,
              fontSize: 15,
              lineHeight: 1.5,
              color: t.t7,
            }}
          >
            {keterangan}
          </Box>
        </>
      )}
    </Kartu>
  );
};

GrafikDimensi.propTypes = {
  ringkasan: PropTypes.object,
  isLoading: PropTypes.bool,
  sorot: PropTypes.string,
  onSorot: PropTypes.func.isRequired,
  onPilihDimensi: PropTypes.func.isRequired,
  onLihatDaftar: PropTypes.func,
  galat: PropTypes.string,
  onCobaLagi: PropTypes.func,
};

export default GrafikDimensi;
