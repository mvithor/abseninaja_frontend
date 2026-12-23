import PropTypes from 'prop-types';
import { Box, Button, LinearProgress, Typography } from '@mui/material';
import { GAYA_KARTU } from '../../kepala-sekolah/komponen/gaya';
import { adaTp, judulOffering, offeringAdaTp, teksTercakup } from './aturanCakupanTp';

const Angka = ({ label, nilai }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography component="dt" variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography>
    <Typography component="dd" variant="subtitle1" fontWeight={600} sx={{ m: 0 }}>{nilai}</Typography>
  </Box>
);

Angka.propTypes = { label: PropTypes.string.isRequired, nilai: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired };

const Pengampu = ({ pengampu }) => (
  <Box
    component="li"
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 2fr)' },
      gap: { xs: 0.5, md: 2 },
      py: 1.5,
      borderTop: '1px solid',
      borderColor: 'divider',
    }}
  >
    <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{pengampu.nama}</Typography>
    <Box sx={{ minWidth: 0 }}>
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5, m: 0 }}>
        <Angka label="TP tercakup" nilai={teksTercakup(pengampu)} />
        <Angka label="Pertemuan berjurnal" nilai={pengampu.pertemuan_total} />
        <Angka label="Jurnal tanpa TP" nilai={pengampu.jurnal_tanpa_tp} />
      </Box>
      {/* Satu warna untuk semua: batang ini gambaran angka, bukan penilaian. */}
      {adaTp(pengampu) && typeof pengampu.persentase === 'number' && (
        <LinearProgress
          variant="determinate"
          value={pengampu.persentase}
          aria-label={`Persentase TP tercakup ${pengampu.nama}`}
          sx={{ mt: 1, height: 6, borderRadius: 3 }}
        />
      )}
    </Box>
  </Box>
);

Pengampu.propTypes = {
  pengampu: PropTypes.shape({
    nama: PropTypes.string, jumlah_tp: PropTypes.number, tercakup: PropTypes.number, persentase: PropTypes.number,
    pertemuan_total: PropTypes.number, jurnal_tanpa_tp: PropTypes.number,
  }).isRequired,
};

/** Satu mapel di satu kelas beserta pengampunya. "Lihat TP" hanya ada bila ada TP yang dapat didaftar. */
const KartuCakupan = ({ offering, onLihatTp, terkunci = false }) => {
  const judul = judulOffering(offering);
  return (
    <Box component="section" aria-label={judul} sx={GAYA_KARTU}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
        <Typography component="h3" variant="subtitle1" fontWeight={600} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          {judul}
        </Typography>
        {offeringAdaTp(offering) && (
          <Button size="small" variant="outlined" disabled={terkunci} onClick={() => onLihatTp(offering)} aria-label={`Lihat TP ${judul}`}>
            Lihat TP
          </Button>
        )}
      </Box>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {offering.pengampu.map((g) => <Pengampu key={g.guru_id} pengampu={g} />)}
      </Box>
    </Box>
  );
};

KartuCakupan.propTypes = {
  offering: PropTypes.shape({
    offering_id: PropTypes.string, mapel: PropTypes.object, kelas: PropTypes.object, pengampu: PropTypes.array.isRequired,
  }).isRequired,
  onLihatTp: PropTypes.func.isRequired,
  terkunci: PropTypes.bool,
};

export default KartuCakupan;
