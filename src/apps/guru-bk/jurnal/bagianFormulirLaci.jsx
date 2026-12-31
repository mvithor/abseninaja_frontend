// Potongan formulir catatan di dalam laci pengaduan (rancangan .ad-fm, .ad-ch, .ad-rh2, .ad-sw, .ad-fa).
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconAlertCircle, IconX } from '@tabler/icons-react';
import { FONT_ISI, KASAR_BK, useToken } from '../tampilan/tokenBk';

export const IsianLaci = ({ galat, children }) => {
  const t = useToken();
  return (
    <Box data-galat={galat ? 'true' : undefined} sx={{ mb: '20px', minWidth: 0, borderRadius: '0px' }}>
      {children}
      {galat && (
        <Box role="alert" sx={{ display: 'flex', alignItems: 'center', gap: '6px', mt: '6px', fontSize: 14, color: t.t9, '& svg': { flex: '0 0 14px', color: t.darurat } }}>
          <IconAlertCircle size={14} aria-hidden="true" />
          {galat}
        </Box>
      )}
    </Box>
  );
};
IsianLaci.propTypes = { galat: PropTypes.string, children: PropTypes.node };

/** Murid terpilih sebagai chip di bawah pencarian. */
export const ChipMurid = ({ siswa, onKeluarkan }) => {
  const t = useToken();
  if (!siswa.length) return null;
  return (
    <Box component="ul" aria-label="Murid dipilih" sx={{ listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '8px', m: '12px 0 0', p: 0 }}>
      {siswa.map((s) => (
        <Box
          component="li"
          key={s.id}
          sx={{ display: 'inline-flex', alignItems: 'center', gap: '4px', minHeight: 32, p: '0 4px 0 10px', borderRadius: '6px', bgcolor: t.m100, color: t.m800, font: `600 13px/1 ${FONT_ISI}`, overflowWrap: 'anywhere' }}
        >
          {s.nama}
          <ButtonBase
            onClick={() => onKeluarkan(s.id)}
            aria-label={`Hapus ${s.nama}`}
            sx={{ position: 'relative', flex: '0 0 28px', width: 28, height: 28, borderRadius: '6px', color: 'inherit', [KASAR_BK]: { '&::after': { content: '""', position: 'absolute', inset: '-8px' } } }}
          >
            <IconX size={14} aria-hidden="true" />
          </ButtonBase>
        </Box>
      ))}
    </Box>
  );
};
ChipMurid.propTypes = { siswa: PropTypes.array.isRequired, onKeluarkan: PropTypes.func.isRequired };

/** Sakelar "Catatan rahasia" dengan keterangannya. */
export const RahasiaLaci = ({ aktif, onUbah, keterangan }) => {
  const t = useToken();
  return (
    <Box sx={{ m: '4px 0 24px', borderRadius: '0px' }}>
      <Box
        component="label"
        sx={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: '12px', minHeight: 40, cursor: 'pointer', font: `600 13px/1 ${FONT_ISI}`, [KASAR_BK]: { minHeight: 44 } }}
      >
        <Box
          component="input"
          type="checkbox"
          role="switch"
          checked={aktif}
          onChange={(e) => onUbah(e.target.checked)}
          aria-describedby="ad-f-rh-ket"
          sx={{
            position: 'absolute',
            opacity: 0,
            // Satuan wajib ditulis: angka 1 pada `sx` berarti 100%, dan isian di atasnya tertutup.
            width: '1px',
            height: '1px',
            m: 0,
            '&:focus-visible + i': { outline: `3px solid ${t.m300}`, outlineOffset: '2px' },
          }}
        />
        <Box
          component="i"
          aria-hidden
          sx={{
            position: 'relative',
            width: 42,
            height: 24,
            borderRadius: '12px',
            bgcolor: aktif ? t.m500 : t.t4,
            transition: 'background-color .15s',
            '&::after': {
              content: '""',
              position: 'absolute',
              left: 3,
              top: 3,
              width: 18,
              height: 18,
              borderRadius: '50%',
              bgcolor: '#fff',
              transform: aktif ? 'translateX(18px)' : 'none',
              transition: 'transform .15s',
            },
            '@media (prefers-reduced-motion: reduce)': { transition: 'none', '&::after': { transition: 'none' } },
          }}
        />
        <span>Catatan rahasia</span>
      </Box>
      <Box component="p" id="ad-f-rh-ket" sx={{ m: '8px 0 0 54px', fontSize: 13, lineHeight: 1.6, color: t.t5 }}>{keterangan}</Box>
    </Box>
  );
};
RahasiaLaci.propTypes = { aktif: PropTypes.bool.isRequired, onUbah: PropTypes.func.isRequired, keterangan: PropTypes.string.isRequired };
