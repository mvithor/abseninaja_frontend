import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton, useMediaQuery } from '@mui/material';
import { IconChartBar } from '@tabler/icons-react';
import { DIMENSI } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { persen } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, FONT_JUDUL, MEDIA_BK, RADIUS, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import { Kartu, KeadaanKosongBk, TautanKartu } from '../tampilan/potonganBk';
import { belumDipetakanDari, skalaSumbu } from './hitungBk';
import GalatPanel from './GalatPanel';

const TINGGI = 200;

/**
 * Pemetaan per dimensi sebagai grafik kolom (rancangan .cv); di 720px ke bawah berganti menjadi batang
 * horizontal (.hb). Kursor atau fokus menyorot murid prioritas terkait di kartu sebelah, klik menguncinya
 * dan klik lagi melepas. Selama terkunci tersedia tautan ke Pemetaan Murid terfilter dimensi itu.
 */
const GrafikDimensi = ({ ringkasan, isLoading, sorot, onSorot, onPilihDimensi, galat, onCobaLagi }) => {
  const t = useToken();
  const ponsel = useMediaQuery(MEDIA_BK.ponsel);
  const [kunci, setKunci] = useState(sorot || '');
  const total = ringkasan?.total_siswa || 0;

  const data = DIMENSI.map((d) => {
    const jumlah = ringkasan?.dimensi?.find((x) => x.kode === d.kode)?.jumlah_perhatian ?? 0;
    return { ...d, jumlah, pct: persen(jumlah, total) };
  });
  const tertinggi = data.reduce((a, b) => (b.jumlah > a.jumlah ? b : a), data[0]);
  const { langkah, puncak } = skalaSumbu(tertinggi?.jumlah ?? 0);
  const adaData = total > 0 && !belumDipetakanDari(ringkasan);
  const disorot = data.find((d) => d.kode === sorot);
  const terkunci = data.find((d) => d.kode === kunci);

  const gantiKunci = (kode) => {
    const baru = kunci === kode ? '' : kode;
    setKunci(baru);
    onSorot(baru);
  };
  const lepas = () => onSorot(kunci);
  const sorotSementara = (kode) => ({
    onPointerEnter: (e) => { if (e.pointerType === 'mouse') onSorot(kode); },
    onPointerLeave: (e) => { if (e.pointerType === 'mouse') lepas(); },
    onFocus: () => onSorot(kode),
    onBlur: lepas,
  });

  const tautanTerkunci = terkunci && (
    <TautanKartu onClick={() => onPilihDimensi(terkunci.kode)}>Lihat daftar murid {terkunci.label.toLowerCase()}</TautanKartu>
  );

  return (
    <Kartu
      judul="Pemetaan per dimensi"
      keterangan={ponsel && !isLoading && !galat && adaData
        ? `Urut dari yang paling banyak. Persen dihitung dari ${total} murid binaan.`
        : undefined}
    >
      {isLoading ? (
        <Skeleton variant="rounded" height={300} sx={{ borderRadius: `${RADIUS}px` }} />
      ) : galat ? (
        <GalatPanel judul="Data pemetaan gagal dimuat" pesan={galat} onCobaLagi={onCobaLagi} />
      ) : !adaData ? (
        <KeadaanKosongBk icon={IconChartBar} judul="Belum ada data pemetaan">
          Grafik muncul setelah pemetaan murid terisi.
        </KeadaanKosongBk>
      ) : ponsel ? (
        <>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {[...data]
              .sort((a, b) => b.jumlah - a.jumlah)
              .map((d) => {
                const aktif = sorot === d.kode;
                const Icon = d.icon;
                return (
                  <Box component="li" key={d.kode}>
                    <ButtonBase
                      onClick={() => gantiKunci(d.kode)}
                      aria-pressed={kunci === d.kode}
                      aria-label={`${d.label}: ${d.jumlah} murid, ${d.pct}% dari ${total} murid binaan`}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 132px) minmax(0, 1fr) 60px',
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
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: '8px', font: `600 13px/1.3 ${FONT_ISI}`, color: t.t9, minWidth: 0 }}>
                        <Icon size={18} stroke={1.6} style={{ color: t.m600, flex: '0 0 18px' }} />
                        <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{d.label}</Box>
                      </Box>
                      <Box component="span" sx={{ display: 'block', height: 12, borderRadius: '4px', bgcolor: aktif ? t.kertas : t.kabut, overflow: 'hidden' }}>
                        <Box component="span" sx={{ display: 'block', height: '100%', width: `${persen(d.jumlah, tertinggi.jumlah)}%`, borderRadius: '4px', bgcolor: aktif ? t.m700 : t.m500 }} />
                      </Box>
                      <Box component="span" sx={{ font: `600 13px/1.2 ${FONT_ISI}`, color: t.t9, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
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
          {tautanTerkunci && <Box sx={{ display: 'flex', justifyContent: 'center', mt: '10px' }}>{tautanTerkunci}</Box>}
        </>
      ) : (
        <>
          <Box sx={{ fontSize: 15, color: t.t5, mb: '2px' }}>
            Paling banyak perlu perhatian · {tertinggi.label}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: '8px', mb: '4px' }}>
            <Box component="b" sx={{ font: `600 28px/1.15 ${FONT_JUDUL}`, color: t.t9 }}>
              {tertinggi.jumlah}
            </Box>
            <Box component="span" sx={{ fontSize: 15, color: t.t5 }}>
              dari {total} murid · {tertinggi.pct}%
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: `28px repeat(${data.length}, minmax(0, 1fr))`, columnGap: '10px', mt: '18px' }}>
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
                borderRadius: '0px',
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
                    onClick={() => gantiKunci(d.kode)}
                    {...sorotSementara(d.kode)}
                    aria-pressed={kunci === d.kode}
                    aria-label={`${d.label}: ${d.jumlah} murid (${d.pct}% dari ${total} murid binaan)`}
                    sx={{
                      position: 'relative',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'flex-end',
                      alignItems: 'center',
                      minWidth: 0,
                      borderRadius: `${RADIUS_TAG}px`,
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
              aria-hidden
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
                    tabIndex={-1}
                    onClick={() => gantiKunci(d.kode)}
                    {...sorotSementara(d.kode)}
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'flex-start',
                      alignItems: 'center',
                      gap: '4px',
                      minWidth: 0,
                      minHeight: 44,
                      p: '4px 2px',
                      borderRadius: `${RADIUS_TAG}px`,
                      font: `600 12px/1.25 ${FONT_ISI}`,
                      color: aktif ? t.m800 : t.t7,
                      bgcolor: aktif ? t.m50 : 'transparent',
                      textAlign: 'center',
                      overflowWrap: 'anywhere',
                      '&:hover': { bgcolor: aktif ? t.m50 : t.kabut },
                    }}
                  >
                    <Icon size={18} stroke={1.6} />
                    <span>{d.label}</span>
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>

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
            {disorot ? (
              <>
                <Box component="b" sx={{ color: t.t9 }}>{disorot.label}</Box>
                : {disorot.jumlah} murid ({disorot.pct}% dari {total} murid binaan). Murid prioritas terkait disorot di daftar.
              </>
            ) : (
              'Arahkan kursor atau fokus ke kolom untuk menyorot murid prioritas terkait. Klik lagi untuk melepas.'
            )}
            {tautanTerkunci && <Box sx={{ mt: '2px' }}>{tautanTerkunci}</Box>}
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
  galat: PropTypes.string,
  onCobaLagi: PropTypes.func,
};

export default GrafikDimensi;
