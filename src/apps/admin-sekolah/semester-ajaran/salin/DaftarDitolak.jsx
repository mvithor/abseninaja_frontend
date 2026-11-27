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
import { tampilanDitolak } from './salinSemester';

/** Daftar jadwal ditolak per alasan (teks ramah) dan offering yang ditandai; dipakai pratinjau dan hasil. */
export default function DaftarDitolak({
  kelompok, terpotong = false, tampil = 0, total = 0, ditandai = [], catatanDitandai = '', judul,
}) {
  const { adaBlok, keterangan } = tampilanDitolak({ kelompok, terpotong, tampil, total });
  if (!adaBlok && ditandai.length === 0) return null;
  return (
    <Box sx={{ mt: 2 }}>
      {adaBlok && (
        <>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            {judul} ({total})
          </Typography>
          {keterangan && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {keterangan}
            </Typography>
          )}
          {kelompok.map((g) => (
            <Accordion key={g.kode} disableGutters variant="outlined" sx={{ '&:before': { display: 'none' } }}>
              <AccordionSummary expandIcon={<IconChevronDown size={18} />}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Chip size="small" label={g.jumlah ?? g.baris.length} color="warning" />
                  <Typography variant="body2">{g.teks}</Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails sx={{ pt: 0 }}>
                {g.baris.length < (g.jumlah ?? g.baris.length) && (
                  <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.5 }}>
                    {g.baris.length === 0
                      ? 'Rincian baris tidak ditampilkan karena daftar terpotong.'
                      : `Hanya ${g.baris.length} dari ${g.jumlah} baris yang ditampilkan.`}
                  </Typography>
                )}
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
          {catatanDitandai && (
            <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.5 }}>
              {catatanDitandai}
            </Typography>
          )}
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
    jumlah: PropTypes.number,
    baris: PropTypes.array.isRequired,
  })).isRequired,
  terpotong: PropTypes.bool,
  tampil: PropTypes.number,
  total: PropTypes.number,
  ditandai: PropTypes.array,
  catatanDitandai: PropTypes.string,
  judul: PropTypes.string.isRequired,
};
