import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { STATUS_PENANGANAN } from 'src/components/jurnal-bk/jurnalConfig';
import { FONT_ISI, FONT_JUDUL, RADIUS, useToken } from '../tampilan/tokenBk';
import { Kartu, RangkaBaris, Tag } from '../tampilan/potonganBk';

/**
 * Kartu kiri tab Riwayat di halaman murid (rancangan .rs-* dan .kat): jumlah catatan, jumlah per status, dan batang
 * per kategori masalah yang menyaring timeline. `ringkasan` dari GET /riwayat/:siswaId; kosong selama dimuat.
 */
const RingkasanPermasalahan = ({ ringkasan, kategori = '', onKategori }) => {
  const t = useToken();
  const total = ringkasan?.total ?? 0;
  const perKategori = ringkasan?.per_kategori || [];
  const terbanyak = Math.max(1, ...perKategori.map((k) => k.jumlah));

  return (
    <Kartu judul="Ringkasan Permasalahan">
      {!ringkasan ? (
        <RangkaBaris jumlah={3} tinggi={44} />
      ) : (
        <>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: '8px', m: '2px 0 10px' }}>
            <Box component="b" sx={{ font: `600 28px/1.15 ${FONT_JUDUL}`, color: t.t9 }}>{total}</Box>
            <Box component="span" sx={{ fontSize: 15, color: t.t5 }}>catatan penanganan</Box>
          </Box>
          {total === 0 ? (
            <Box sx={{ mt: '12px', fontSize: 14, color: t.t5 }}>Ringkasan muncul setelah ada catatan penanganan.</Box>
          ) : (
            <>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px', mb: '16px' }}>
                {(ringkasan.per_status || []).map((s) => (
                  <Tag key={s.kode} nada={s.kode === STATUS_PENANGANAN.TINDAK_LANJUT ? 'penanda' : 'merek'}>
                    {s.label}: {s.jumlah}
                  </Tag>
                ))}
              </Box>
              <Box component="h3" sx={{ m: '0 0 6px', font: `600 13px/1.4 ${FONT_ISI}`, color: t.t7 }}>
                Kategori masalah
              </Box>
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {perKategori.map((k) => {
                  const aktif = kategori === k.kode;
                  return (
                    <li key={k.kode}>
                      <ButtonBase
                        onClick={() => onKategori(aktif ? '' : k.kode)}
                        aria-pressed={aktif}
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: 'minmax(0, 1fr) auto',
                          alignItems: 'center',
                          gap: '2px 8px',
                          width: 'calc(100% + 16px)',
                          mx: '-8px',
                          minHeight: 44,
                          p: '6px 8px',
                          borderRadius: `${RADIUS}px`,
                          textAlign: 'left',
                          bgcolor: aktif ? t.m100 : 'transparent',
                          '&:hover': { bgcolor: aktif ? t.m100 : t.kabut },
                        }}
                      >
                        <Box component="span" sx={{ font: `600 13px/1.3 ${FONT_ISI}`, color: t.t9 }}>{k.label}</Box>
                        <Box component="span" sx={{ font: `600 13px/1 ${FONT_ISI}`, color: t.t9, fontVariantNumeric: 'tabular-nums' }}>
                          {k.jumlah}
                        </Box>
                        <Box
                          component="span"
                          aria-hidden
                          sx={{ gridColumn: '1 / -1', display: 'block', height: 6, borderRadius: '3px', bgcolor: aktif ? t.m200 : t.garis, overflow: 'hidden' }}
                        >
                          <Box component="span" sx={{ display: 'block', height: '100%', width: `${Math.round((k.jumlah / terbanyak) * 100)}%`, bgcolor: t.m500 }} />
                        </Box>
                      </ButtonBase>
                    </li>
                  );
                })}
              </Box>
              <Box sx={{ mt: '12px', fontSize: 14, color: t.t5 }}>
                Klik kategori untuk menyaring timeline. Klik lagi untuk melepas.
              </Box>
            </>
          )}
        </>
      )}
    </Kartu>
  );
};

RingkasanPermasalahan.propTypes = {
  ringkasan: PropTypes.shape({
    total: PropTypes.number,
    per_status: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string, jumlah: PropTypes.number })),
    per_kategori: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string, jumlah: PropTypes.number })),
  }),
  kategori: PropTypes.string,
  onKategori: PropTypes.func.isRequired,
};

export default RingkasanPermasalahan;
