import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconClock } from '@tabler/icons-react';
import {
  FONT_ISI, FONT_JUDUL, KASAR_BK, PONSEL_BK, useToken,
} from '../tampilan/tokenBk';
import { jamTitik, labelSesi, namaMurid } from './kalenderBkUtil';

/** Tombol hasil cepat di bawah baris sesi yang terlambat (rancangan .jd-qb). */
const TombolCepat = ({ onClick, disabled, children }) => {
  const t = useToken();
  return (
    <ButtonBase
      onClick={onClick}
      disabled={disabled}
      sx={{
        minHeight: 36,
        px: '14px',
        border: `1px solid ${t.m500}`,
        borderRadius: '8px',
        bgcolor: t.kertas,
        color: t.m600,
        font: `600 13px/1 ${FONT_ISI}`,
        '&:hover': { bgcolor: t.m50 },
        '&.Mui-disabled': { opacity: 0.55 },
        [KASAR_BK]: { minHeight: 44 },
      }}
    >
      {children}
    </ButtonBase>
  );
};

TombolCepat.propTypes = { onClick: PropTypes.func.isRequired, disabled: PropTypes.bool, children: PropTypes.node };

/**
 * Satu baris sesi (rancangan .jd-r), dipakai Agenda dan rel samping. `rel` = susunan sempit di rel samping.
 * `onHasil(jadwal, status)` diisi hanya bila baris boleh memberi hasil cepat.
 */
const BarisSesi = ({ jadwal, telat, rel = false, tampilkanBk = false, onPilih, onHasil, sedangKirim = false }) => {
  const t = useToken();
  const gayaKolom = rel ? { flexDirection: 'column', gap: 0 } : { [PONSEL_BK]: { flexDirection: 'column', gap: 0 } };
  const gayaStatus = { gridColumn: '2', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px', textAlign: 'left' };

  return (
    <Box component="li" sx={{ borderRadius: '0px', '& + &': { borderTop: `1px solid ${t.garis}` } }}>
      <ButtonBase
        onClick={() => onPilih(jadwal)}
        aria-label={labelSesi(jadwal, telat)}
        sx={{
          display: 'grid',
          gridTemplateColumns: rel ? '56px minmax(0,1fr)' : '64px minmax(0,1fr) auto',
          gap: rel ? '8px 16px' : '16px',
          alignItems: 'start',
          width: '100%',
          p: rel ? '16px 0' : '16px 20px',
          borderRadius: '0px',
          textAlign: 'left',
          fontFamily: FONT_ISI,
          color: t.t9,
          '&:hover': { bgcolor: t.kabut },
          '&.Mui-focusVisible': { outline: `3px solid ${t.m300}`, outlineOffset: '-3px' },
          ...(!rel && { [PONSEL_BK]: { gridTemplateColumns: '56px minmax(0,1fr)', gap: '8px 16px', p: '16px' } }),
        }}
      >
        <Box component="span" sx={{ display: 'block', font: `600 14px/1.5 ${FONT_JUDUL}`, fontVariantNumeric: 'tabular-nums' }}>
          {jamTitik(jadwal.jam_mulai)}
          <Box component="small" sx={{ display: 'block', mt: '2px', font: `400 13px/1.5 ${FONT_ISI}`, color: t.t5 }}>
            {jamTitik(jadwal.jam_selesai)}
          </Box>
        </Box>
        <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, borderRadius: '0px' }}>
          <Box component="b" sx={{ font: `600 14px/1.5 ${FONT_ISI}` }}>{namaMurid(jadwal)}</Box>
          <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', gap: '0 8px', fontSize: 14, lineHeight: 1.65, color: t.t7, ...gayaKolom }}>
            <span>{jadwal.jenis_layanan?.label}</span>
            {jadwal.lokasi && (
              <Box
                component="span"
                sx={rel ? undefined : {
                  '&::before': { content: '"·"', mr: '8px' },
                  [PONSEL_BK]: { '&::before': { content: 'none' } },
                }}
              >
                {jadwal.lokasi}
              </Box>
            )}
          </Box>
          {jadwal.topik && (
            <Box component="small" sx={{ fontSize: 13, lineHeight: 1.65, color: t.t5 }}>{jadwal.topik}</Box>
          )}
        </Box>
        <Box
          component="span"
          sx={{
            display: 'flex',
            borderRadius: '0px',
            ...(rel ? gayaStatus : {
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: '8px',
              textAlign: 'right',
              [PONSEL_BK]: gayaStatus,
            }),
          }}
        >
          <Box component="span" sx={{ font: `600 13px/1.4 ${FONT_ISI}`, whiteSpace: 'nowrap' }}>
            {jadwal.status?.label}
          </Box>
          {telat && (
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: t.telat, font: `600 13px/1.4 ${FONT_ISI}` }}>
              <IconClock size={14} />
              Belum diberi hasil
            </Box>
          )}
          {tampilkanBk && jadwal.bisa_ubah === false && (
            <Box component="small" sx={{ fontSize: 13, lineHeight: 1.5, color: t.t5 }}>{jadwal.bk?.nama}</Box>
          )}
        </Box>
      </ButtonBase>
      {telat && onHasil && jadwal.bisa_ubah !== false && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            borderRadius: '0px',
            p: rel ? '0 0 16px 72px' : '0 20px 16px 100px',
            ...(!rel && { [PONSEL_BK]: { p: '0 16px 16px 88px' } }),
          }}
        >
          <TombolCepat onClick={() => onHasil(jadwal, 'selesai')} disabled={sedangKirim}>Selesai</TombolCepat>
          <TombolCepat onClick={() => onHasil(jadwal, 'tidak_hadir')} disabled={sedangKirim}>Tidak hadir</TombolCepat>
        </Box>
      )}
    </Box>
  );
};

BarisSesi.propTypes = {
  jadwal: PropTypes.object.isRequired,
  telat: PropTypes.bool,
  rel: PropTypes.bool,
  tampilkanBk: PropTypes.bool,
  onPilih: PropTypes.func.isRequired,
  onHasil: PropTypes.func,
  sedangKirim: PropTypes.bool,
};

export default BarisSesi;
