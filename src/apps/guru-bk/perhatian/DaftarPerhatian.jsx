import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { AvatarInisialBk, Tag, TombolKecil } from '../tampilan/potonganBk';
import { FONT_ISI, PONSEL_BK, RADIUS_TAG, useToken } from '../tampilan/tokenBk';
import { teksIzinMenunggu } from './aturanPerhatian';

// Teks alasan dari server bisa panjang: tag boleh turun baris.
const SX_TAG = { whiteSpace: 'normal', lineHeight: 1.4, py: '4px', textAlign: 'left' };

/** Baris murid menurut urutan server. Tanpa skor, peringkat, atau warna risiko: semua alasan bernada sama. */
const DaftarPerhatian = ({ murid, onBuka }) => {
  const t = useToken();
  return (
    <Box component="ul" aria-label="Murid perlu perhatian" sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {murid.map((m) => {
        const izin = teksIzinMenunggu(m.izinMenunggu);
        return (
          <Box
            component="li"
            key={m.id}
            sx={{
              display: 'grid',
              gridTemplateColumns: '36px minmax(0, 220px) minmax(0, 1fr) auto',
              gap: '12px',
              alignItems: 'center',
              p: '14px 20px',
              borderTop: `1px solid ${t.garis}`,
              borderRadius: '0px',
              [PONSEL_BK]: { gridTemplateColumns: '36px minmax(0, 1fr) auto', p: '14px' },
            }}
          >
            <AvatarInisialBk inisial={inisial(m.nama)} />
            <Box sx={{ minWidth: 0 }}>
              <ButtonBase
                onClick={() => onBuka(m.id)}
                aria-label={`Lihat rincian ${m.nama}`}
                sx={{
                  display: 'block', maxWidth: '100%', textAlign: 'left', overflowWrap: 'anywhere', borderRadius: `${RADIUS_TAG}px`,
                  font: `600 14px/1.4 ${FONT_ISI}`, color: t.t9, '&.Mui-focusVisible': { boxShadow: `0 0 0 2px ${t.m500}` },
                }}
              >
                {m.nama}
              </ButtonBase>
              <Box sx={{ fontSize: 14, color: t.t5 }}>{m.kelas}</Box>
            </Box>
            <Box
              sx={{
                display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', minWidth: 0,
                [PONSEL_BK]: { gridColumn: '1 / -1', gridRow: 2 },
              }}
            >
              {m.alasan.map((a) => <Tag key={a.kunci} nada="netral" sx={SX_TAG}>{a.teks}</Tag>)}
              {izin && <Box component="span" sx={{ fontSize: 14, color: t.t5 }}>{izin}</Box>}
            </Box>
            <TombolKecil onClick={() => onBuka(m.id)} aria-label={`Rincian ${m.nama}`} sx={{ [PONSEL_BK]: { gridColumn: 3, gridRow: 1 } }}>
              Lihat
            </TombolKecil>
          </Box>
        );
      })}
    </Box>
  );
};

DaftarPerhatian.propTypes = {
  murid: PropTypes.arrayOf(PropTypes.object).isRequired,
  onBuka: PropTypes.func.isRequired,
};

export default DaftarPerhatian;
