import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Popover } from '@mui/material';
import { IconCalendar, IconChevronDown, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { BAYANGAN_MENU } from '../../../theme/admin/token.js';
import { FONT_ISI, FONT_JUDUL, KASAR_BK, PONSEL_BK, RADIUS, useToken } from './tokenBk';
import { TombolBatal, TombolUtama } from './potonganBk';
import {
  BULAN_PANJANG, HARI_PENDEK, awalBulan, geserBulan, jumlahHari, labelRentang, labelTanggal, petakBulan, pilihHari,
} from './hariBk';

const gayaPanah = (t) => ({
  width: 36,
  height: 36,
  border: `1px solid ${t.garis}`,
  borderRadius: '8px',
  color: t.t7,
  '&:hover': { bgcolor: t.kabut },
  [KASAR_BK]: { width: 44, height: 44 },
});

/** Isi popover: pilihan cepat di kiri, kalender satu bulan di kanan (menumpuk di ponsel). */
export const PanelRentang = ({ draf, setDraf, hariIni, pintasan, onPintasan, onBatal, onTerapkan, maks = null }) => {
  const t = useToken();
  const bulan = Number(draf.bulan.slice(5, 7)) - 1;
  const sampai = draf.sampai ?? draf.dari;
  let ringkasan = 'Pilih tanggal awal.';
  if (draf.dari && draf.menunggu) {
    ringkasan = `Mulai ${labelTanggal(draf.dari, { tanpaHari: true })}. Pilih tanggal akhir, atau Terapkan untuk satu hari.`;
  } else if (draf.dari) {
    ringkasan = `${labelRentang(draf.dari, sampai)} (${jumlahHari(draf.dari, sampai)} hari)`;
  }

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '176px 336px', [PONSEL_BK]: { gridTemplateColumns: 'minmax(0,1fr)' } }}>
      <Box
        role="group"
        aria-label="Pilihan cepat"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          p: '16px 12px',
          // CSS global membulatkan setiap Box; tanpa ini garis pemisahnya melengkung.
          borderRadius: '0px',
          borderRight: `1px solid ${t.garis}`,
          [PONSEL_BK]: { flexDirection: 'row', flexWrap: 'wrap', gap: '8px', p: '16px 16px 0', borderRight: 0 },
        }}
      >
        {pintasan.map((p) => (
          <ButtonBase
            key={p.kunci}
            onClick={() => onPintasan(p)}
            sx={{
              justifyContent: 'flex-start',
              minHeight: 40,
              px: '12px',
              borderRadius: '8px',
              color: t.t7,
              font: `600 13px/1.4 ${FONT_ISI}`,
              textAlign: 'left',
              '&:hover': { bgcolor: t.kabut, color: t.t9 },
              [PONSEL_BK]: { border: `1px solid ${t.garis}` },
              [KASAR_BK]: { minHeight: 44 },
            }}
          >
            {p.label}
          </ButtonBase>
        ))}
      </Box>

      <Box sx={{ p: '16px 20px', minWidth: 0, [PONSEL_BK]: { p: '16px' } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', mb: '12px' }}>
          <ButtonBase aria-label="Bulan sebelumnya" onClick={() => setDraf({ ...draf, bulan: geserBulan(draf.bulan, -1) })} sx={gayaPanah(t)}>
            <IconChevronLeft size={18} />
          </ButtonBase>
          <Box component="b" aria-live="polite" sx={{ font: `600 14px/1.4 ${FONT_JUDUL}`, color: t.t9 }}>
            {BULAN_PANJANG[bulan]} {draf.bulan.slice(0, 4)}
          </Box>
          <ButtonBase aria-label="Bulan berikutnya" onClick={() => setDraf({ ...draf, bulan: geserBulan(draf.bulan, 1) })} sx={gayaPanah(t)}>
            <IconChevronRight size={18} />
          </ButtonBase>
        </Box>

        <Box aria-hidden sx={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', mb: '4px' }}>
          {HARI_PENDEK.map((h) => (
            <Box key={h} component="span" sx={{ py: '4px', textAlign: 'center', font: `600 12px/1.4 ${FONT_ISI}`, color: t.t5 }}>
              {h}
            </Box>
          ))}
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', rowGap: '4px' }}>
          {petakBulan(draf.bulan).map((d) => {
            const ujung = d === draf.dari || d === draf.sampai;
            const antara = Boolean(draf.sampai) && d > draf.dari && d < draf.sampai;
            const luar = Number(d.slice(5, 7)) - 1 !== bulan;
            return (
              <ButtonBase
                key={d}
                onClick={() => setDraf(pilihHari(draf, d))}
                disabled={Boolean(maks) && d > maks}
                aria-pressed={ujung}
                aria-label={labelTanggal(d)}
                sx={{
                  height: 40,
                  borderRadius: antara ? 0 : '8px',
                  bgcolor: ujung ? t.m600 : antara ? t.m100 : 'transparent',
                  color: ujung ? '#fff' : antara ? t.m800 : luar ? t.t5 : t.t9,
                  font: `${ujung ? 600 : 400} 14px/1 ${FONT_ISI}`,
                  boxShadow: d === hariIni && !ujung ? `inset 0 0 0 1.5px ${t.m400}` : 'none',
                  '&:hover': { bgcolor: ujung ? t.m600 : antara ? t.m100 : t.kabut },
                  '&.Mui-focusVisible': { outline: `3px solid ${t.m300}`, outlineOffset: '1px' },
                  '&.Mui-disabled': { opacity: 0.4 },
                }}
              >
                {Number(d.slice(8))}
              </ButtonBase>
            );
          })}
        </Box>

        <Box component="p" aria-live="polite" sx={{ m: '16px 0 12px', fontSize: 15, lineHeight: 1.65, color: t.t7 }}>
          {ringkasan}
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <TombolBatal onClick={onBatal} sx={{ minHeight: 40, px: '16px', fontSize: '15px' }}>Batal</TombolBatal>
          <TombolUtama onClick={onTerapkan} disabled={!draf.dari} sx={{ minHeight: 40, px: '16px', fontSize: '15px' }}>
            Terapkan
          </TombolUtama>
        </Box>
      </Box>
    </Box>
  );
};

PanelRentang.propTypes = {
  draf: PropTypes.shape({
    bulan: PropTypes.string.isRequired,
    dari: PropTypes.string,
    sampai: PropTypes.string,
    menunggu: PropTypes.bool,
  }).isRequired,
  setDraf: PropTypes.func.isRequired,
  hariIni: PropTypes.string.isRequired,
  pintasan: PropTypes.arrayOf(PropTypes.shape({ kunci: PropTypes.string, label: PropTypes.string })).isRequired,
  onPintasan: PropTypes.func.isRequired,
  onBatal: PropTypes.func.isRequired,
  onTerapkan: PropTypes.func.isRequired,
  maks: PropTypes.string,
};

/**
 * Pemilih rentang tanggal Jadwal Konseling dan Jurnal Harian (rancangan .jd-rt dan .jd-pp).
 *
 * `dari`/`sampai`: "YYYY-MM-DD" atau null (ditulis `teksKosong`). `hariIni`: tanggal sekolah dari
 * `hariIniSekolah(zona)`. `pintasan`: `pintasanJadwal(hariIni)` atau `pintasanJurnal(hariIni)`.
 * `onPilih(dari, sampai, kunci)`: `kunci` null bila dipilih dari kalender.
 */
const PemilihRentangBk = ({ dari = null, sampai = null, hariIni, pintasan, onPilih, teksKosong = 'Semua tanggal', sisi = 'left', maks = null }) => {
  const t = useToken();
  const [pemicu, setPemicu] = useState(null);
  const [draf, setDraf] = useState(null);
  const tutup = () => setPemicu(null);
  const selesai = (a, b, kunci) => {
    tutup();
    onPilih(a, b, kunci);
  };

  return (
    <>
      <ButtonBase
        aria-haspopup="dialog"
        aria-expanded={Boolean(pemicu)}
        onClick={(e) => {
          setDraf({ bulan: awalBulan(dari ?? hariIni), dari, sampai, menunggu: false });
          setPemicu(e.currentTarget);
        }}
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '12px',
          minHeight: 40,
          p: '0 12px 0 14px',
          border: `1px solid ${pemicu ? t.m500 : t.t4}`,
          borderRadius: '8px',
          bgcolor: t.kertas,
          color: t.t9,
          boxShadow: pemicu ? `0 0 0 3px ${t.m100}` : 'none',
          font: `600 14px/1.4 ${FONT_ISI}`,
          '&:hover': { borderColor: pemicu ? t.m500 : t.t7, bgcolor: pemicu ? t.kertas : t.kabut },
          '& svg': { flex: '0 0 auto', color: t.t5 },
          [PONSEL_BK]: { width: '100%', minHeight: 44 },
          [KASAR_BK]: { minHeight: 44 },
        }}
      >
        <IconCalendar size={16} />
        <Box
          component="span"
          sx={{ whiteSpace: 'nowrap', [PONSEL_BK]: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'left' } }}
        >
          {dari ? labelRentang(dari, sampai ?? dari) : teksKosong}
        </Box>
        <IconChevronDown size={16} />
      </ButtonBase>

      <Popover
        open={Boolean(pemicu)}
        anchorEl={pemicu}
        onClose={tutup}
        anchorOrigin={{ vertical: 'bottom', horizontal: sisi }}
        transformOrigin={{ vertical: 'top', horizontal: sisi }}
        marginThreshold={14}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-label': 'Pilih rentang tanggal',
            sx: {
              mt: '8px',
              border: `1px solid ${t.garis}`,
              borderRadius: `${RADIUS}px`,
              bgcolor: t.kertas,
              backgroundImage: 'none',
              fontFamily: FONT_ISI,
              boxShadow: BAYANGAN_MENU,
              [PONSEL_BK]: { width: 'calc(100% - 28px)', maxWidth: 420 },
            },
          },
        }}
      >
        {draf && (
          <PanelRentang
            draf={draf}
            setDraf={setDraf}
            hariIni={hariIni}
            maks={maks}
            pintasan={pintasan}
            onPintasan={(p) => selesai(p.dari, p.sampai, p.kunci)}
            onBatal={tutup}
            onTerapkan={() => selesai(draf.dari, draf.sampai ?? draf.dari, null)}
          />
        )}
      </Popover>
    </>
  );
};

PemilihRentangBk.propTypes = {
  dari: PropTypes.string,
  sampai: PropTypes.string,
  hariIni: PropTypes.string.isRequired,
  pintasan: PropTypes.array.isRequired,
  onPilih: PropTypes.func.isRequired,
  teksKosong: PropTypes.string,
  sisi: PropTypes.oneOf(['left', 'right']),
  /** Tanggal terakhir yang boleh dipilih di kalender ("YYYY-MM-DD"). */
  maks: PropTypes.string,
};

export default PemilihRentangBk;
