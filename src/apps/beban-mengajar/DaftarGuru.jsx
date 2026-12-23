// Daftar guru menurut urutan server (nama). Rincian mapel dan kelas sudah ada di jawaban, jadi membuka baris dan mencari
// tidak membuat permintaan.
import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Accordion, AccordionDetails, AccordionSummary, Box, Chip, Typography,
} from '@mui/material';
import { IconChevronDown } from '@tabler/icons-react';
import SearchButton from 'src/components/button-group/SearchButton';
import { KartuBagian } from '../agenda-akademik/KerangkaLaporan';
import DaftarBaris from './DaftarBaris';
import { saringGuru } from './saringGuru';

export const PESAN_TANPA_GURU = 'Belum ada guru dengan penugasan mengajar atau tugas tambahan pada semester ini.';
export const PESAN_TIDAK_COCOK = 'Tidak ada nama guru yang cocok dengan pencarian.';
export const PESAN_TANPA_RINCIAN = 'Tidak ada rincian mapel dan kelas.';

const teksJp = (jp) => `${jp ?? '-'} JP`;

const BarisGuru = ({ guru }) => (
  <Accordion
    disableGutters
    variant="outlined"
    slotProps={{ transition: { unmountOnExit: true } }}
    sx={{ '&:before': { display: 'none' } }}
  >
    <AccordionSummary expandIcon={<IconChevronDown size={18} aria-hidden />} sx={{ '& .MuiAccordionSummary-content': { minWidth: 0 } }}>
      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: '100%', minWidth: 0, pr: 1 }}>
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="span" variant="subtitle2" fontWeight={600} sx={{ display: 'block', overflowWrap: 'anywhere' }}>
            {guru.nama}
          </Typography>
          {guru.tugas.length > 0 && (
            <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
              {guru.tugas.map((t) => (
                <Chip
                  key={t.kunci}
                  component="span"
                  size="small"
                  variant="outlined"
                  label={t.label}
                  sx={{ height: 'auto', minHeight: 24, maxWidth: '100%', '& .MuiChip-label': { whiteSpace: 'normal' } }}
                />
              ))}
            </Box>
          )}
        </Box>
        <Typography component="span" variant="subtitle2" fontWeight={600} sx={{ whiteSpace: 'nowrap' }}>{teksJp(guru.jp)}</Typography>
      </Box>
    </AccordionSummary>
    <AccordionDetails sx={{ pt: 0 }}>
      {guru.rincian.length ? (
        <DaftarBaris
          label={`Rincian mengajar ${guru.nama}`}
          baris={guru.rincian.map((r) => ({
            kunci: r.kunci, utama: r.mapel, keterangan: `Kelas ${r.kelas}`, nilai: teksJp(r.jp),
          }))}
        />
      ) : (
        <Typography variant="body2" color="text.secondary">{PESAN_TANPA_RINCIAN}</Typography>
      )}
    </AccordionDetails>
  </Accordion>
);

BarisGuru.propTypes = { guru: PropTypes.object.isRequired };

const DaftarGuru = ({ daftar }) => {
  const [cari, setCari] = useState('');
  const tampil = saringGuru(daftar, cari);

  return (
    <KartuBagian judul="Daftar guru">
      {daftar.length === 0 ? (
        <Typography variant="body2" color="text.secondary">{PESAN_TANPA_GURU}</Typography>
      ) : (
        <Box sx={{ display: 'grid', gap: 1.5, minWidth: 0 }}>
          <SearchButton
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama guru"
            inputProps={{ 'aria-label': 'Cari nama guru' }}
          />
          <Typography variant="caption" color="text.secondary" role="status">
            {cari.trim() ? `${tampil.length} dari ${daftar.length} guru` : `${daftar.length} guru, urut nama`}
          </Typography>
          {tampil.length === 0 ? (
            <Typography variant="body2" color="text.secondary">{PESAN_TIDAK_COCOK}</Typography>
          ) : (
            <Box sx={{ display: 'grid', gap: 1, minWidth: 0 }}>
              {tampil.map((g) => <BarisGuru key={g.id} guru={g} />)}
            </Box>
          )}
        </Box>
      )}
    </KartuBagian>
  );
};

DaftarGuru.propTypes = { daftar: PropTypes.arrayOf(PropTypes.object).isRequired };

export default DaftarGuru;
