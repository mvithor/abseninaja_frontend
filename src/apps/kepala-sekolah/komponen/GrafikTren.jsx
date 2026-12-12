import { useId, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Typography, useTheme } from '@mui/material';
import { ringkasTren, selesaikanWarna, warnaStatus } from '../aturanKepalaSekolah';
import { HANYA_PEMBACA_LAYAR } from './gaya';

const SEGMEN = Object.freeze(['alpa', 'izin', 'sakit', 'hadir']);
const LABEL = Object.freeze({
  hadir: 'Hadir (termasuk terlambat)', sakit: 'Sakit', izin: 'Izin', alpa: 'Alpa',
});
const TINGGI = 140;

const judulTitik = (t) => {
  if (t.libur) return `${t.label}: libur`;
  if (t.tanpaData) return `${t.label}: belum ada data kehadiran`;
  return `${t.label}: hadir ${t.hadir ?? '-'}, sakit ${t.sakit ?? '-'}, izin ${t.izin ?? '-'}, alpa ${t.alpa ?? '-'}`;
};

const keteranganHari = (t) => {
  if (t.libur) return 'Libur';
  if (t.tanpaData) return 'Belum ada data';
  return null;
};

/**
 * Grafik batang bertumpuk tren kehadiran (hadir, sakit, izin, alpa) tanpa pustaka tambahan.
 * - Hari libur: kolom bergaris diagonal (pola, bukan hanya warna) tanpa angka.
 * - Hari masuk tanpa angka: kolom berbingkai putus-putus kosong, bukan libur dan bukan nol.
 * Tinggi batang hanya skala visual terhadap total terbesar dari server.
 * Aksesibilitas: `aria-label` ringkas pada gambar, tabel harian yang dapat dibuka dengan tombol "Tampilkan tabel"
 * (dapat difokus, tanpa hover); saat tabel disembunyikan, tabel tetap tersedia bagi pembaca layar.
 */
const GrafikTren = ({ tren }) => {
  const { palette } = useTheme();
  const idTabel = useId();
  const [tabelTampak, setTabelTampak] = useState(false);
  const { titik, totalTerbesar } = tren;
  const rapat = titik.length > 10;
  const jarak = rapat ? '2px' : '8px';
  const warna = (kunci) => selesaikanWarna(palette, warnaStatus(kunci)).utama;
  const garis = palette.grey[400];
  const adaLibur = titik.some((t) => t.libur);
  const adaTanpaData = titik.some((t) => t.tanpaData);

  const pola = {
    height: '100%',
    borderRadius: '4px',
    border: '1px solid',
    borderColor: garis,
    backgroundImage: `repeating-linear-gradient(45deg, ${garis} 0, ${garis} 1px, transparent 1px, transparent 5px)`,
  };
  const kosong = {
    height: '100%', borderRadius: '4px', border: '1px dashed', borderColor: garis,
  };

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
            {t.libur && <Box sx={pola} />}
            {t.tanpaData && <Box sx={kosong} />}
            {!t.libur && !t.tanpaData && SEGMEN.map((kunci) => (t[kunci] && totalTerbesar > 0 ? (
              <Box
                key={kunci}
                sx={{ height: `${(t[kunci] / totalTerbesar) * 100}%`, bgcolor: warna(kunci), minHeight: '1px' }}
              />
            ) : null))}
          </Box>
        ))}
      </Box>
      <Box aria-hidden="true" sx={{ display: 'flex', gap: jarak, mt: 0.5 }}>
        {titik.map((t, i) => {
          const ket = !rapat ? keteranganHari(t) : null;
          const tampakTanggal = !rapat || i % 5 === 0 || i === titik.length - 1;
          return (
            <Typography key={t.tanggal} variant="caption" align="center" sx={{ flex: 1, minWidth: 0, color: 'text.secondary' }}>
              {ket ?? (tampakTanggal ? t.hari : '')}
            </Typography>
          );
        })}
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
            <Box aria-hidden="true" sx={{ ...pola, width: 14, height: 14, flexShrink: 0 }} />
            <Typography variant="caption">Libur (bergaris, tanpa angka)</Typography>
          </Box>
        )}
        {adaTanpaData && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box aria-hidden="true" sx={{ ...kosong, width: 14, height: 14, flexShrink: 0 }} />
            <Typography variant="caption">Hari masuk, belum ada data kehadiran</Typography>
          </Box>
        )}
      </Box>
      <Button
        type="button"
        size="small"
        variant="outlined"
        color="inherit"
        sx={{ mt: 1.5 }}
        aria-expanded={tabelTampak}
        aria-controls={idTabel}
        onClick={() => setTabelTampak((nilai) => !nilai)}
      >
        {tabelTampak ? 'Sembunyikan tabel' : 'Tampilkan tabel'}
      </Button>
      <Box
        id={idTabel}
        sx={tabelTampak ? { mt: 1, maxHeight: 280, overflowY: 'auto' } : HANYA_PEMBACA_LAYAR}
      >
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
          <caption>Data tren kehadiran murid</caption>
          <thead>
            <tr>
              <th scope="col" align="left">Tanggal</th>
              <th scope="col" align="right">Hadir</th>
              <th scope="col" align="right">Sakit</th>
              <th scope="col" align="right">Izin</th>
              <th scope="col" align="right">Alpa</th>
            </tr>
          </thead>
          <tbody>
            {titik.map((t) => (
              <tr key={t.tanggal}>
                <th scope="row" align="left">{t.label}</th>
                {t.libur && <td colSpan={4}>Libur</td>}
                {!t.libur && t.tanpaData && <td colSpan={4}>Belum ada data kehadiran</td>}
                {!t.libur && !t.tanpaData && ['hadir', 'sakit', 'izin', 'alpa'].map((k) => (
                  <td key={k} align="right">{t[k] ?? '-'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </Box>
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
