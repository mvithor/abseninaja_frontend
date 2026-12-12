import PropTypes from 'prop-types';
import { Box, Typography, useTheme } from '@mui/material';
import { ringkasTren, selesaikanWarna, warnaStatus } from '../aturanKepalaSekolah';
import { HANYA_PEMBACA_LAYAR } from './gaya';

const SEGMEN = Object.freeze(['alpa', 'izin', 'sakit', 'hadir']);
const LABEL = Object.freeze({
  hadir: 'Hadir (termasuk terlambat)', sakit: 'Sakit', izin: 'Izin', alpa: 'Alpa',
});
const TINGGI = 140;

const judulTitik = (t) => (t.libur
  ? `${t.label}: libur`
  : `${t.label}: hadir ${t.hadir ?? '-'}, sakit ${t.sakit ?? '-'}, izin ${t.izin ?? '-'}, alpa ${t.alpa ?? '-'}`);

/**
 * Grafik batang bertumpuk tren kehadiran (hadir, sakit, izin, alpa) tanpa pustaka tambahan. Hari libur adalah kolom abu-abu
 * berlabel "Libur" tanpa angka (bukan nol). Tinggi batang hanya skala visual terhadap total terbesar dari server.
 * Aksesibilitas: `aria-label` ringkas pada gambar dan tabel data yang disembunyikan secara visual.
 */
const GrafikTren = ({ tren }) => {
  const { palette } = useTheme();
  const { titik, totalTerbesar } = tren;
  const rapat = titik.length > 10;
  const jarak = rapat ? '2px' : '8px';
  const warna = (kunci) => selesaikanWarna(palette, warnaStatus(kunci)).utama;
  const adaLibur = titik.some((t) => t.libur);

  return (
    <Box>
      <Box role="img" aria-label={ringkasTren(tren)} sx={{ display: 'flex', alignItems: 'flex-end', gap: jarak, height: TINGGI }}>
        {titik.map((t) => (
          <Box
            key={t.tanggal}
            title={judulTitik(t)}
            sx={{
              flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
            }}
          >
            {t.libur ? (
              <Box sx={{ height: '100%', bgcolor: 'grey.200', borderRadius: '4px' }} />
            ) : (
              SEGMEN.map((kunci) => (t[kunci] && totalTerbesar > 0 ? (
                <Box
                  key={kunci}
                  sx={{ height: `${(t[kunci] / totalTerbesar) * 100}%`, bgcolor: warna(kunci), minHeight: '1px' }}
                />
              ) : null))
            )}
          </Box>
        ))}
      </Box>
      <Box aria-hidden="true" sx={{ display: 'flex', gap: jarak, mt: 0.5 }}>
        {titik.map((t, i) => (
          <Typography key={t.tanggal} variant="caption" align="center" sx={{ flex: 1, minWidth: 0, color: 'text.secondary' }}>
            {t.libur && !rapat ? 'Libur' : ''}
            {!(t.libur && !rapat) && (!rapat || i % 5 === 0 || i === titik.length - 1) ? t.hari : ''}
          </Typography>
        ))}
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 1.5 }}>
        {SEGMEN.slice().reverse().map((kunci) => (
          <Box key={kunci} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box aria-hidden="true" sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: warna(kunci) }} />
            <Typography variant="caption">{LABEL[kunci]}</Typography>
          </Box>
        ))}
        {adaLibur && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box aria-hidden="true" sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: 'grey.200' }} />
            <Typography variant="caption">Libur (tanpa angka)</Typography>
          </Box>
        )}
      </Box>
      <Box component="table" sx={HANYA_PEMBACA_LAYAR}>
        <caption>Data tren kehadiran murid</caption>
        <thead>
          <tr>
            <th scope="col">Tanggal</th><th scope="col">Hadir</th><th scope="col">Sakit</th><th scope="col">Izin</th><th scope="col">Alpa</th>
          </tr>
        </thead>
        <tbody>
          {titik.map((t) => (
            <tr key={t.tanggal}>
              <th scope="row">{t.label}</th>
              {t.libur
                ? <td colSpan={4}>Libur</td>
                : ['hadir', 'sakit', 'izin', 'alpa'].map((k) => <td key={k}>{t[k] ?? '-'}</td>)}
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
};

GrafikTren.propTypes = {
  tren: PropTypes.shape({
    titik: PropTypes.arrayOf(PropTypes.object).isRequired,
    totalTerbesar: PropTypes.number,
  }).isRequired,
};

export default GrafikTren;
