// Isi kalender: kisi Senin sampai Minggu, ganti bulan, penanda hari ini, terpilih, dan libur. Papan ketik: panah,
// Home, End, PageUp, PageDown (dengan Shift per tahun). Enter dan Spasi memilih lewat tombolnya sendiri.
import { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { labelBulan } from '../../../agenda-akademik/aturanAgenda.js';
import { huruf, hurufJudul } from '../../dasbor/umum/rancangan.js';
import { HARI_KOLOM, geserBulanTanggal, mingguBulan, namaTanggal, tanggalDariTombol, tanggalLibur } from './aturanKalender.js';
import { gayaTautan } from './gaya.js';
import { useLiburBulan } from './useLiburBulan.js';
import { usePortalSesi } from '../konteksPortal.js';

const BARIS = { display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '2px', borderRadius: 0 };

/** .sx-ib2 */
const gayaGanti = (t) => ({
  flex: '0 0 44px', width: 44, height: 44, borderRadius: '12px', color: t.admin.warna.tinta700,
  '&:hover': { background: t.admin.warna.kabut },
});

/** .sx-dy, .wk, .td, .sel */
const gayaHari = ({ terpilih, iniHariIni, libur }) => (t) => {
  const w = t.admin.warna;
  const m = t.admin.merek;
  return {
    width: '100%', height: 40, borderRadius: '10px',
    color: terpilih ? w.kertas : libur ? w.tinta500 : w.tinta900,
    background: terpilih ? m[600] : 'transparent',
    ...huruf('14px', { fontWeight: terpilih ? 600 : 400, lineHeight: 1 }),
    ...(iniHariIni && { boxShadow: `inset 0 0 0 1.5px ${m[400]}` }),
    '&:hover': { background: terpilih ? m[600] : w.kabut },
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

  let catatan = libur.size > 0 ? 'Tanggal libur berwarna pudar.' : '';
  if (kueri.isError && !kueri.data) catatan = 'Penanda libur belum bisa dimuat.';

  return (
    <Box sx={{ borderRadius: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 0 }}>
        <ButtonBase aria-label="Bulan sebelumnya" onClick={() => setFokus(geserBulanTanggal(fokus, -1))} sx={gayaGanti}>
          <IconChevronLeft size={18} stroke={1.6} aria-hidden="true" />
        </ButtonBase>
        <Box component="b" id={idJudul} aria-live="polite" sx={hurufJudul('15px')}>{labelBulan(bulan)}</Box>
        <ButtonBase aria-label="Bulan berikutnya" onClick={() => setFokus(geserBulanTanggal(fokus, 1))} sx={gayaGanti}>
          <IconChevronRight size={18} stroke={1.6} aria-hidden="true" />
        </ButtonBase>
      </Box>

      <Box ref={kisiRef} role="grid" aria-labelledby={idJudul} onKeyDown={tombol} sx={{ display: 'grid', gap: '2px', mt: '8px', borderRadius: 0 }}>
        <Box role="row" sx={BARIS}>
          {HARI_KOLOM.map((h) => (
            <Box
              key={h.pendek}
              role="columnheader"
              aria-label={h.panjang}
              sx={(t) => ({ p: '6px 0', textAlign: 'center', borderRadius: 0, color: t.admin.warna.tinta500, ...huruf('12px', { fontWeight: 600, lineHeight: 1.4 }) })}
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
          color: t.admin.warna.tinta500, ...huruf('14px'),
        })}
      >
        <ButtonBase onClick={() => onPilih(hariIni)} sx={gayaTautan}>Hari ini</ButtonBase>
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
