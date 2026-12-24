// Isi kalender: kisi Senin sampai Minggu, ganti bulan, penanda hari ini, terpilih, dan libur. Papan ketik: panah,
// Home, End, PageUp, PageDown (dengan Shift per tahun). Enter dan Spasi memilih lewat tombolnya sendiri.
import { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { labelBulan } from '../../../agenda-akademik/aturanAgenda.js';
import { huruf, hurufJudul } from '../../dasbor/umum/rancangan.js';
import { HARI_KOLOM, geserBulanTanggal, mingguBulan, namaTanggal, tanggalDariTombol, tanggalLibur } from './aturanKalender.js';
import { useLiburBulan } from './useLiburBulan.js';
import { usePortalSesi } from '../konteksPortal.js';

const BARIS = { display: 'grid', gridTemplateColumns: 'repeat(7, 36px)', justifyContent: 'center', borderRadius: 0 };

/** .jm-gs: 36 px dengan area sentuh 44 px. */
const gayaGanti = (t) => ({
  flex: '0 0 36px', width: 36, height: 36, borderRadius: '12px', color: t.admin.warna.tinta700, position: 'relative',
  '&::after': { content: '""', position: 'absolute', inset: '-4px' },
  '&:hover': { background: t.admin.warna.kabut },
});

/** .jm-hr: 36 px; Sabtu dan Minggu netral, hanya libur resmi yang merah. */
const gayaHari = ({ terpilih, iniHariIni, libur }) => (t) => {
  const w = t.admin.warna;
  const m = t.admin.merek;
  return {
    width: 36, height: 36, borderRadius: '12px',
    color: terpilih ? w.kertas : libur ? t.palette.error.dark : w.tinta900,
    background: terpilih ? m[500] : 'transparent',
    ...huruf('14px', { fontWeight: 500, lineHeight: 1 }),
    ...(iniHariIni && !terpilih && { boxShadow: `inset 0 0 0 1px ${m[500]}` }),
    '&:hover': { background: terpilih ? m[500] : m[100] },
  };
};

const Kalender = ({ tanggal, hariIni, onPilih }) => {
  const [fokus, setFokus] = useState(tanggal);
  const bulan = fokus.slice(0, 7);
  const { useLibur = useLiburBulan } = usePortalSesi();
  const kueri = useLibur(bulan);
  const libur = tanggalLibur(kueri.data?.hari);
  const idJudul = useId();
  const kisiRef = useRef(null);
  // Fokus mengikuti tanggal aktif saat dibuka dan saat digerakkan papan ketik, bukan saat tombol ganti bulan ditekan.
  const ikutFokus = useRef(true);
  useEffect(() => {
    if (!ikutFokus.current) return;
    ikutFokus.current = false;
    kisiRef.current?.querySelector(`[data-tgl="${fokus}"]`)?.focus({ preventScroll: true });
  }, [fokus]);

  const tombol = (e) => {
    const tujuan = tanggalDariTombol(fokus, e);
    if (!tujuan) return;
    e.preventDefault();
    ikutFokus.current = true;
    setFokus(tujuan);
  };

  let catatan = libur.size > 0 ? 'Tanggal libur berwarna merah.' : '';
  if (kueri.isError && !kueri.data) catatan = 'Penanda libur belum bisa dimuat.';

  return (
    <Box sx={{ borderRadius: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 0 }}>
        <ButtonBase aria-label="Bulan sebelumnya" onClick={() => setFokus(geserBulanTanggal(fokus, -1))} sx={gayaGanti}>
          <IconChevronLeft size={18} stroke={1.6} aria-hidden="true" />
        </ButtonBase>
        <Box component="b" id={idJudul} aria-live="polite" sx={hurufJudul('14px')}>{labelBulan(bulan)}</Box>
        <ButtonBase aria-label="Bulan berikutnya" onClick={() => setFokus(geserBulanTanggal(fokus, 1))} sx={gayaGanti}>
          <IconChevronRight size={18} stroke={1.6} aria-hidden="true" />
        </ButtonBase>
      </Box>

      <Box ref={kisiRef} role="grid" aria-labelledby={idJudul} onKeyDown={tombol} sx={{ display: 'grid', mt: '8px', borderRadius: 0 }}>
        <Box role="row" sx={BARIS}>
          {HARI_KOLOM.map((h) => (
            <Box
              key={h.pendek}
              role="columnheader"
              aria-label={h.panjang}
              sx={(t) => ({ height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 0, color: t.admin.warna.tinta500, ...huruf('12px', { fontWeight: 600, lineHeight: 1 }) })}
            >
              {h.pendek}
            </Box>
          ))}
        </Box>
        {mingguBulan(bulan).map((minggu, i) => (
          <Box key={i} role="row" sx={BARIS}>
            {minggu.map((ymd, j) => (
              <Box key={ymd ?? `kosong-${j}`} role="gridcell" aria-selected={ymd ? ymd === tanggal : undefined} sx={{ borderRadius: 0 }}>
                {ymd && (
                  <ButtonBase
                    data-tgl={ymd}
                    tabIndex={ymd === fokus ? 0 : -1}
                    aria-pressed={ymd === tanggal}
                    aria-current={ymd === hariIni ? 'date' : undefined}
                    aria-label={namaTanggal(ymd, { libur: libur.has(ymd), hariIni: ymd === hariIni })}
                    onClick={() => onPilih(ymd)}
                    sx={gayaHari({ terpilih: ymd === tanggal, iniHariIni: ymd === hariIni, libur: libur.has(ymd) })}
                  >
                    {Number(ymd.slice(8))}
                  </ButtonBase>
                )}
              </Box>
            ))}
          </Box>
        ))}
      </Box>

      <Box
        sx={(t) => ({
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', mt: '8px', borderRadius: 0,
          color: t.admin.warna.tinta500, ...huruf('13px', { lineHeight: 1.3 }),
        })}
      >
        <ButtonBase
          onClick={() => onPilih(hariIni)}
          sx={(t) => ({ flex: 'none', height: 36, borderRadius: '6px', color: t.admin.warna.tinta500, ...huruf('13px', { lineHeight: 1.3 }), '&:hover': { color: t.admin.warna.tinta900 } })}
        >
          Hari ini
        </ButtonBase>
        <Box component="span" role="status" sx={{ textAlign: 'right' }}>{catatan}</Box>
      </Box>
    </Box>
  );
};

Kalender.propTypes = {
  tanggal: PropTypes.string.isRequired,
  hariIni: PropTypes.string.isRequired,
  onPilih: PropTypes.func.isRequired,
};

export default Kalender;
