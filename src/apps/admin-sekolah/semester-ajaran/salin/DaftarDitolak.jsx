import PropTypes from 'prop-types';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  Typography,
} from '@mui/material';
import { IconChevronDown } from '@tabler/icons-react';

/** Daftar jadwal ditolak per alasan (teks ramah) dan offering yang ditandai; dipakai pratinjau dan hasil. */
export default function DaftarDitolak({ kelompok, terpotong = false, tampil = 0, total = 0, ditandai = [], judul }) {
  if (kelompok.length === 0 && ditandai.length === 0) return null;
  return (
    <Box sx={{ mt: 2 }}>
      {kelompok.length > 0 && (
        <>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {judul} ({total})
          </Typography>
          {terpotong && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Hanya {tampil} dari {total} baris yang ditampilkan.
            </Typography>
          )}
          {kelompok.map((g) => (
            <Accordion key={g.kode} disableGutters variant="outlined" sx={{ '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<IconChevronDown size={18} />}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Chip size="small" label={g.baris.length} color="warning" />
                  <Typography variant="body2">{g.teks}</Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails sx={{ pt: 0 }}>
                <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {g.baris.map((b) => (
                    <li key={b.id}>
                      <Typography variant="body2">
                        {b.mapel}
                        {b.kelas ? ` (${b.kelas})` : ''}
                      </Typography>
                    </li>
                  ))}
                </Box>
              </AccordionDetails>
            </Accordion>
          ))}
        </>
      )}
      {ditandai.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
            Mata pelajaran yang perlu dilengkapi
          </Typography>
          {ditandai.map((d) => (
            <Typography key={d.kode} variant="body2">
              {d.jumlah} mata pelajaran: {d.teks}
            </Typography>
          ))}
        </Box>
      )}
    </Box>
  );
}

DaftarDitolak.propTypes = {
  kelompok: PropTypes.arrayOf(PropTypes.shape({
    kode: PropTypes.string.isRequired,
    teks: PropTypes.string.isRequired,
    baris: PropTypes.array.isRequired,
  })).isRequired,
  terpotong: PropTypes.bool,
  tampil: PropTypes.number,
  total: PropTypes.number,
  ditandai: PropTypes.array,
  judul: PropTypes.string.isRequired,
};
