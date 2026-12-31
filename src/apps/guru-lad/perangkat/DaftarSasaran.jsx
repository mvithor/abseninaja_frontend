import PropTypes from 'prop-types';
import {
  Box, Checkbox, FormControlLabel, Typography,
} from '@mui/material';
import { MAKS_SASARAN } from './perangkat';

const gayaTeks = { fontSize: 14, lineHeight: 1.5, overflowWrap: 'anywhere' };
const gayaBaris = { alignItems: 'flex-start', mx: 0, '& .MuiFormControlLabel-label': { minWidth: 0 } };
const gayaCentang = { mt: -1, ml: -1 };

/**
 * Kelas sasaran dengan centang, lalu pernyataan sadar guru. Tidak ada centang bawaan selain kelas pada jalur.
 * `sebelumPernyataan`: yang wajib dilewati guru sebelum sampai pada centang pernyataan.
 */
export default function DaftarSasaran({
  baris, diperiksa, perluRevisi, revisi, ambang, pakaiAmbang, nonaktif, sebelumPernyataan, onCentang, onDiperiksa, onRevisi, onPakaiAmbang,
}) {
  const dipilih = baris.filter((b) => b.dicentang).length;
  return (
    <Box>
      <Typography component="h3" sx={{ fontSize: '1rem', fontWeight: 700, mb: 0.75 }}>Kelas yang diterapkan</Typography>
      <Typography role="status" sx={{ ...gayaTeks, mb: 1 }}>{`${dipilih} kelas dipilih (paling banyak ${MAKS_SASARAN}).`}</Typography>
      <Box role="group" aria-label="Kelas yang diterapkan" sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxHeight: 280, overflowY: 'auto', pl: 1, pt: 1 }}>
        {baris.map((b) => (
          <FormControlLabel
            key={b.id}
            sx={gayaBaris}
            control={(
              <Checkbox
                checked={b.dicentang}
                disabled={nonaktif || b.nonaktif}
                onChange={(e) => onCentang(b.id, e.target.checked)}
                sx={gayaCentang}
              />
            )}
            label={(
              <Box>
                <Typography sx={{ ...gayaTeks, fontWeight: 600 }}>{b.nama}</Typography>
                {b.keterangan.map((k) => <Typography key={k} sx={gayaTeks}>{k}</Typography>)}
              </Box>
            )}
          />
        ))}
      </Box>
      {ambang && (
        <Box sx={{ mt: 2, pl: 1, pt: 1 }}>
          <FormControlLabel
            sx={gayaBaris}
            control={<Checkbox checked={pakaiAmbang} disabled={nonaktif} onChange={(e) => onPakaiAmbang(e.target.checked)} sx={gayaCentang} />}
            label={<Typography sx={{ ...gayaTeks, fontWeight: 600 }}>Pakai ambang dari dokumen</Typography>}
          />
          <Typography sx={gayaTeks}>{`Batas nilai dalam dokumen: ${ambang.baru} (remedial bagian tertentu / KKTP / pengayaan). Tanpa centang, batas nilai tiap kelas tetap.`}</Typography>
          <Box component="ul" tabIndex={0} aria-label="Batas nilai sekarang tiap kelas" sx={{ m: 0, mt: 0.5, pl: 2.5, maxHeight: 160, overflowY: 'auto' }}>
            {ambang.baris.map((k) => (
              <Box component="li" key={k.id} sx={{ ...gayaTeks, fontWeight: k.berubah ? 600 : 400 }}>
                {`${k.nama}: sekarang ${k.lama}, ${k.berubah ? 'berbeda dari dokumen' : 'sama dengan dokumen'}.`}
              </Box>
            ))}
          </Box>
        </Box>
      )}
      {sebelumPernyataan && <Box sx={{ mt: 2 }}>{sebelumPernyataan}</Box>}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 2, pl: 1, pt: 1 }}>
        {perluRevisi && (
          <FormControlLabel
            sx={gayaBaris}
            control={<Checkbox checked={revisi} disabled={nonaktif} onChange={(e) => onRevisi(e.target.checked)} sx={gayaCentang} />}
            label={<Typography sx={gayaTeks}>Catatan revisi Waka sudah dibaca; tetap terapkan versi ini.</Typography>}
          />
        )}
        <FormControlLabel
          sx={gayaBaris}
          control={<Checkbox checked={diperiksa} disabled={nonaktif} onChange={(e) => onDiperiksa(e.target.checked)} sx={gayaCentang} />}
          label={<Typography sx={gayaTeks}>Isi di atas sudah diperiksa dan boleh ditulis ke kelas yang dipilih.</Typography>}
        />
      </Box>
    </Box>
  );
}

DaftarSasaran.propTypes = {
  baris: PropTypes.array.isRequired,
  diperiksa: PropTypes.bool.isRequired,
  perluRevisi: PropTypes.bool.isRequired,
  revisi: PropTypes.bool.isRequired,
  ambang: PropTypes.shape({ baru: PropTypes.string.isRequired, baris: PropTypes.array.isRequired }),
  pakaiAmbang: PropTypes.bool.isRequired,
  onPakaiAmbang: PropTypes.func.isRequired,
  nonaktif: PropTypes.bool.isRequired,
  sebelumPernyataan: PropTypes.node,
  onCentang: PropTypes.func.isRequired,
  onDiperiksa: PropTypes.func.isRequired,
  onRevisi: PropTypes.func.isRequired,
};
