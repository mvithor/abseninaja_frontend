import PropTypes from 'prop-types';
import { Box, ButtonBase, Skeleton } from '@mui/material';
import {
  IconAlertTriangle,
  IconClock,
  IconInbox,
  IconMessage,
} from '@tabler/icons-react';
import { metaUrgensi, waktuRelatif } from 'src/components/pengaduan-bk/pengaduanConfig';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { FONT_ISI, FONT_JUDUL, RADIUS, RADIUS_TAG, campurWarna, useToken } from '../tampilan/tokenBk';

/** Warna titik status kolom (prototipe .ad-s): baru merek, ditinjau biru, ditindaklanjuti hijau. */
const warnaKolom = (t, kode) =>
  ({
    baru: t.m500,
    ditinjau: t.izin,
    ditindaklanjuti: t.sukses,
    selesai: t.sukses,
    ditutup: t.t4,
  })[kode] || t.t4;

/**
 * Papan pengaduan per status (prototipe .ad-bd): satu kolom per status dengan kartu ringkas di
 * dalamnya. Identitas pelapor tidak pernah ada di data ini; yang tampil hanya kode tiket dan
 * tingkat kelas pelapor.
 *
 * Prototipe menyeret kartu antar kolom untuk mengubah status. Di sini status diubah dari halaman
 * rincian, jadi kartu dibuka, bukan diseret.
 */
const PapanPengaduan = ({
  kolom,
  perKolom,
  isLoading,
  onBuka,
  onAmbil,
  bolehAmbil,
  sedangAmbil,
}) => {
  const t = useToken();

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: `repeat(${kolom.length}, minmax(288px, 1fr))` }, gap: '20px' }}>
        {kolom.map((k) => (
          <Skeleton key={k.kode} variant="rounded" height={320} sx={{ borderRadius: `${RADIUS}px` }} />
        ))}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: `repeat(${kolom.length}, minmax(288px, 1fr))` },
        gap: '20px',
        overflowX: { xs: 'visible', md: 'auto' },
        pb: '8px',
        alignItems: 'start',
      }}
    >
      {kolom.map((k) => {
        const isi = perKolom[k.kode] || [];
        return (
          <Box key={k.kode} sx={{ minWidth: 0, p: '16px', borderRadius: `${RADIUS}px`, bgcolor: t.kabut }}>
            <Box component="header" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', p: '0 4px 16px' }}>
              <Box component="h3" sx={{ m: 0, display: 'inline-flex', alignItems: 'center', gap: '8px', font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9 }}>
                <Box aria-hidden sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: warnaKolom(t, k.kode) }} />
                {k.label}
              </Box>
              <Box
                component="span"
                sx={{
                  minWidth: 24,
                  height: 24,
                  px: '6px',
                  borderRadius: `${RADIUS_TAG}px`,
                  bgcolor: t.kertas,
                  border: `1px solid ${t.garis}`,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  font: `600 12px/1 ${FONT_ISI}`,
                  color: t.t7,
                }}
              >
                {isi.length}
              </Box>
            </Box>

            {isi.length === 0 ? (
              <Box sx={{ p: '20px 12px', border: `1px dashed ${t.garis}`, borderRadius: `${RADIUS}px`, fontSize: 14, lineHeight: 1.6, color: t.t5, textAlign: 'center' }}>
                Tidak ada pengaduan di kolom ini.
              </Box>
            ) : (
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {isi.map((p) => {
                  const kode = p.urgensi?.kode || 'normal';
                  const darurat = kode === 'darurat';
                  const meta = metaUrgensi(kode);
                  const belumDitugaskan = !p.ditugaskan_ke?.nama;
                  const belumDibalas = (p.jumlah_pesan ?? 0) === 0;
                  return (
                    <Box
                      component="li"
                      key={p.id}
                      sx={{
                        border: `1px solid ${darurat ? campurWarna(t.darurat, t.garis, 30) : t.garis}`,
                        borderRadius: `${RADIUS}px`,
                        bgcolor: darurat ? campurWarna(t.darurat, t.kertas, 5) : t.kertas,
                        '&:hover': { borderColor: t.m300 },
                      }}
                    >
                      <ButtonBase
                        onClick={() => onBuka(p)}
                        aria-label={`Pengaduan ${p.kategori?.label}, ${meta.label}, kode ${p.kode_tiket}. Buka rincian`}
                        sx={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'stretch',
                          width: '100%',
                          p: '16px 16px 12px',
                          borderRadius: `${RADIUS}px ${RADIUS}px 0 0`,
                          textAlign: 'left',
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px 12px', mb: '8px' }}>
                          <Box component="b" sx={{ font: `600 14px/1.5 ${FONT_ISI}`, color: t.t9 }}>
                            {p.kategori?.label}
                          </Box>
                          {kode === 'normal' ? (
                            <Box component="span" sx={{ font: `600 12px/1 ${FONT_ISI}`, color: t.t7, whiteSpace: 'nowrap', pt: '4px' }}>
                              {meta.label}
                            </Box>
                          ) : (
                            <Box
                              component="span"
                              sx={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                minHeight: 24,
                                px: '8px',
                                borderRadius: `${RADIUS_TAG}px`,
                                font: `600 12px/1 ${FONT_ISI}`,
                                whiteSpace: 'nowrap',
                                bgcolor: darurat ? t.darurat : t.penanda,
                                color: darurat ? '#fff' : t.t9,
                                '& svg': { color: darurat ? '#fff' : t.telat },
                              }}
                            >
                              <IconAlertTriangle size={12} /> {meta.label}
                            </Box>
                          )}
                        </Box>

                        <Box
                          sx={{
                            mb: '12px',
                            fontSize: 14,
                            lineHeight: 1.7,
                            color: t.t7,
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {p.cuplikan}
                        </Box>

                        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0 12px', fontSize: 13, lineHeight: 1.6, color: t.t5 }}>
                          <span>
                            {p.kode_tiket}
                            {p.tingkat ? ` · Tingkat ${p.tingkat}` : ''}
                          </span>
                          <span>{waktuRelatif(p.dibuat_pada)}</span>
                        </Box>

                        {(p.menunggu_balasan || belumDibalas) && (
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              mt: '8px',
                              fontSize: 13,
                              lineHeight: 1.5,
                              color: darurat && belumDibalas ? t.darurat : t.t5,
                              fontWeight: darurat && belumDibalas ? 600 : 400,
                              '& svg': { flex: '0 0 12px' },
                            }}
                          >
                            <IconClock size={12} />
                            {p.menunggu_balasan
                              ? `Menunggu balasan BK ${waktuRelatif(p.diperbarui_pada).replace(' lalu', '')}`
                              : `Belum dibalas ${waktuRelatif(p.dibuat_pada).replace(' lalu', '')}`}
                          </Box>
                        )}
                      </ButtonBase>

                      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px 12px', mx: '16px', pt: '12px', pb: '14px', borderTop: `1px solid ${t.garis}` }}>
                        {belumDitugaskan ? (
                          <Box component="span" sx={{ fontSize: 14, color: t.t7 }}>
                            Belum ditugaskan
                          </Box>
                        ) : (
                          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minWidth: 0, fontSize: 14, lineHeight: 1.5, color: t.t7, whiteSpace: 'nowrap' }}>
                            <Box
                              aria-hidden
                              sx={{ flex: '0 0 24px', width: 24, height: 24, borderRadius: '8px', bgcolor: t.m100, color: t.m800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', font: `600 11px/1 ${FONT_ISI}` }}
                            >
                              {inisial(p.ditugaskan_ke.nama)}
                            </Box>
                            {p.ditugaskan_ke.nama}
                          </Box>
                        )}

                        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '12px' }}>
                          {belumDitugaskan && bolehAmbil && (
                            <ButtonBase
                              onClick={() => onAmbil(p)}
                              disabled={sedangAmbil}
                              sx={{
                                minHeight: 32,
                                px: '12px',
                                border: `1px solid ${t.m500}`,
                                borderRadius: '10px',
                                bgcolor: t.kertas,
                                color: t.m600,
                                font: `600 13px/1 ${FONT_ISI}`,
                                '&:hover': { bgcolor: t.m50 },
                                '&.Mui-disabled': { opacity: 0.5 },
                              }}
                            >
                              Ambil
                            </ButtonBase>
                          )}
                          <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: 14, color: t.t7 }}>
                            <IconMessage size={14} />
                            <Box component="b" sx={{ fontWeight: 600 }}>
                              {p.jumlah_pesan ?? 0}
                            </Box>
                          </Box>
                          {p.menunggu_balasan && (
                            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', font: `600 12px/1.3 ${FONT_ISI}`, color: t.m700, whiteSpace: 'nowrap' }}>
                              <Box aria-hidden sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: t.m500 }} />
                              Pesan baru
                            </Box>
                          )}
                        </Box>
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
};

PapanPengaduan.propTypes = {
  kolom: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string })).isRequired,
  perKolom: PropTypes.object.isRequired,
  isLoading: PropTypes.bool,
  onBuka: PropTypes.func.isRequired,
  onAmbil: PropTypes.func.isRequired,
  bolehAmbil: PropTypes.bool,
  sedangAmbil: PropTypes.bool,
};

/** Keadaan kosong satu papan: dipakai saat seluruh kolom tidak punya isi. */
export const PapanKosong = ({ judul, children }) => {
  const t = useToken();
  return (
    <Box sx={{ p: '48px 20px', border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas, textAlign: 'center' }}>
      <Box sx={{ display: 'flex', justifyContent: 'center', color: t.t5, mb: '10px' }}>
        <IconInbox size={40} stroke={1.5} />
      </Box>
      <Box sx={{ font: `600 15px/1.4 ${FONT_JUDUL}`, color: t.t9 }}>{judul}</Box>
      <Box sx={{ mt: '6px', fontSize: 14, lineHeight: 1.6, color: t.t5, maxWidth: 420, mx: 'auto' }}>{children}</Box>
    </Box>
  );
};

PapanKosong.propTypes = { judul: PropTypes.string.isRequired, children: PropTypes.node };

export default PapanPengaduan;
