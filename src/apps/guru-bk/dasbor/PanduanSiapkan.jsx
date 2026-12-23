import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconAlertTriangle, IconCheck, IconLock } from '@tabler/icons-react';
import { FONT_ISI, PONSEL_BK, RADIUS, RADIUS_TAG, TUMPUK_BK, gayaJudul, gayaKartu, useToken } from '../tampilan/tokenBk';
import { TautanKartu, TombolGaris } from '../tampilan/potonganBk';

/**
 * Langkah penyiapan dasbor (rancangan .su), tampil selama belum ada kelas binaan atau belum ada isian pemetaan.
 * `langkah`: [{ judul, keterangan, catatan?, selesai, butuh?: indeks langkah, aksiLabel?, onAksi?, ubahLabel?, onUbah? }].
 * Status tiap langkah diturunkan dari data server, bukan disimpan.
 */
const PanduanSiapkan = ({ pengantar, langkah }) => {
  const t = useToken();
  const selesai = langkah.filter((l) => l.selesai).length;
  const kunciDari = (l) => (l.butuh !== undefined && !langkah[l.butuh].selesai ? langkah[l.butuh].judul : null);
  const sekarang = langkah.findIndex((l) => !l.selesai && !kunciDari(l));
  const garis = `1px solid ${t.garis}`;

  return (
    <Box component="section" sx={{ ...gayaKartu(t), p: '24px 28px', [PONSEL_BK]: { p: '16px 14px' } }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '20px',
          mb: '16px',
          [TUMPUK_BK]: { flexDirection: 'column', gap: '8px' },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box component="h2" sx={gayaJudul(t)}>Siapkan dasbor BK</Box>
          <Box sx={{ mt: '2px', fontSize: 15, lineHeight: 1.5, color: t.t5 }}>
            {`${selesai} dari ${langkah.length} langkah selesai. ${pengantar}`}
          </Box>
        </Box>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            flex: '0 0 240px',
            pt: '6px',
            [TUMPUK_BK]: { flex: 'none', width: '100%', pt: 0 },
          }}
        >
          <Box
            role="progressbar"
            aria-label="Langkah penyiapan selesai"
            aria-valuemin={0}
            aria-valuemax={langkah.length}
            aria-valuenow={selesai}
            sx={{ flex: 1, height: 8, borderRadius: '4px', bgcolor: t.garis, overflow: 'hidden' }}
          >
            <Box sx={{ height: '100%', width: `${(selesai / langkah.length) * 100}%`, borderRadius: '4px', bgcolor: t.m500 }} />
          </Box>
          <Box component="b" sx={{ font: `600 13px/1 ${FONT_ISI}`, color: t.t7, whiteSpace: 'nowrap' }}>
            {`${selesai} dari ${langkah.length}`}
          </Box>
        </Box>
      </Box>

      <Box component="ol" sx={{ listStyle: 'none', m: '8px 0 0', p: 0 }}>
        {langkah.map((l, i) => {
          const kunci = l.selesai ? null : kunciDari(l);
          const kini = i === sekarang;
          return (
            <Box
              component="li"
              key={l.judul}
              aria-current={kini ? 'step' : undefined}
              sx={{
                display: 'grid',
                gridTemplateColumns: '32px minmax(0, 1fr) minmax(0, auto)',
                gap: '4px 16px',
                alignItems: 'start',
                p: '14px 16px',
                mx: '-16px',
                borderRadius: kini ? `${RADIUS}px` : '0px',
                bgcolor: kini ? t.m50 : 'transparent',
                borderTop: i === 0 ? 0 : kini || i - 1 === sekarang ? '1px solid transparent' : garis,
                [PONSEL_BK]: { gridTemplateColumns: '32px minmax(0, 1fr)', p: '14px 12px', mx: '-12px' },
              }}
            >
              <Box
                aria-hidden
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  border: `1.5px solid ${l.selesai || kini ? t.m600 : kunci ? t.garis : t.t4}`,
                  bgcolor: l.selesai ? t.m600 : kunci ? t.kabut : 'transparent',
                  color: l.selesai ? t.kertas : kini ? t.m700 : kunci ? t.t5 : t.t7,
                  font: `600 13px/1 ${FONT_ISI}`,
                }}
              >
                {l.selesai ? <IconCheck size={16} stroke={2.4} /> : kunci ? <IconLock size={15} /> : i + 1}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Box sx={{ pt: '3px', font: `600 14px/1.5 ${FONT_ISI}`, color: kunci ? t.t7 : t.t9 }}>
                  <Box component="span" sx={{ fontWeight: 400, color: t.t5 }}>{`Langkah ${i + 1}. `}</Box>
                  {l.judul}
                  {(l.selesai || kini) && (
                    <Box component="small" sx={{ ml: '8px', font: `600 12px/1 ${FONT_ISI}`, color: t.m700 }}>
                      {l.selesai ? 'Selesai' : 'Langkah berikut'}
                    </Box>
                  )}
                </Box>
                <Box sx={{ fontSize: 15, lineHeight: 1.55, color: t.t5 }}>{l.keterangan}</Box>
                {l.catatan && !l.selesai && (
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '8px',
                      mt: '8px',
                      p: '8px 12px',
                      borderRadius: `${RADIUS_TAG}px`,
                      bgcolor: t.penanda,
                      fontSize: 15,
                      lineHeight: 1.5,
                      color: t.t9,
                      '& svg': { flex: '0 0 14px', mt: '4px', color: t.telat },
                    }}
                  >
                    <IconAlertTriangle size={14} />
                    {l.catatan}
                  </Box>
                )}
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  minHeight: 32,
                  [PONSEL_BK]: {
                    gridColumn: 2,
                    justifySelf: 'start',
                    justifyContent: 'flex-start',
                    minHeight: 0,
                  },
                }}
              >
                {kunci ? (
                  <Box
                    component="span"
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'flex-start',
                      gap: '6px',
                      pt: '5px',
                      fontSize: 15,
                      lineHeight: 1.45,
                      color: t.t5,
                      whiteSpace: 'nowrap',
                      '& svg': { flex: '0 0 14px', mt: '3px' },
                      [PONSEL_BK]: { whiteSpace: 'normal', pt: 0 },
                    }}
                  >
                    <IconLock size={14} />
                    {`${kunci} dulu`}
                  </Box>
                ) : l.selesai ? (
                  l.onUbah && (
                    <Box sx={{ m: '-6px 0', [PONSEL_BK]: { ml: '-4px' } }}>
                      <TautanKartu onClick={l.onUbah} panah={false}>{l.ubahLabel}</TautanKartu>
                    </Box>
                  )
                ) : l.onAksi ? (
                  <Box sx={{ m: '-6px 0', ...(kini ? {} : { [PONSEL_BK]: { ml: '-4px' } }) }}>
                    {kini ? (
                      <TombolGaris onClick={l.onAksi}>{l.aksiLabel}</TombolGaris>
                    ) : (
                      <TautanKartu onClick={l.onAksi} panah={false}>{l.aksiLabel}</TautanKartu>
                    )}
                  </Box>
                ) : null}
              </Box>
            </Box>
          );
        })}
      </Box>

      <Box sx={{ mt: '12px', pt: '14px', borderRadius: '0px', borderTop: garis, fontSize: 15, lineHeight: 1.6, color: t.t5 }}>
        <Box component="b" sx={{ fontWeight: 600, color: t.t7 }}>Data BK bersifat rahasia.</Box>{' '}
        Pemetaan dan catatan layanan hanya terlihat oleh guru BK.
      </Box>
    </Box>
  );
};

PanduanSiapkan.propTypes = {
  pengantar: PropTypes.string.isRequired,
  langkah: PropTypes.arrayOf(
    PropTypes.shape({
      judul: PropTypes.string.isRequired,
      keterangan: PropTypes.string.isRequired,
      catatan: PropTypes.string,
      selesai: PropTypes.bool,
      butuh: PropTypes.number,
      aksiLabel: PropTypes.string,
      onAksi: PropTypes.func,
      ubahLabel: PropTypes.string,
      onUbah: PropTypes.func,
    }),
  ).isRequired,
};

export default PanduanSiapkan;
