import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, IconButton, Slider, Typography } from '@mui/material';
import { IconMinus, IconPlus } from '@tabler/icons-react';

const bulat = (n, langkah) => Math.round(n / langkah) * langkah;
const tampil = (n) => String(n).replace('.', ',');

// Angka dengan tombol − / + besar (jempol) dan slider. Angka juga bisa diketik. Satuan ditulis jelas
// ("km", "menit", "orang") karena orang tua sering ragu soal satuan.
// `min`/`max` = rentang slider; `batasBawah`/`batasAtas` = rentang yang boleh diketik (aturan server), bawaan sama.
const PenghitungAngka = ({ nilai, onChange, min, max, batasBawah = min, batasAtas = max, langkah = 1, satuan, aksen, label }) => {
  // Teks selagi mengetik disimpan apa adanya, supaya "3," tidak berubah menjadi "3" sebelum angka desimalnya diketik.
  const [ketikan, setKetikan] = useState(null);
  const desimal = langkah % 1 !== 0;
  // Kolom bulat bisa menyimpan teks berpemisah ("1,0"); tombol − / + tetap berangkat dari angka yang terbaca.
  const teksBerpemisah = typeof nilai === 'string' && !Number.isFinite(Number(nilai));
  const terbaca = Number(teksBerpemisah ? nilai.replace(',', '.') : nilai);
  const angka = Number.isFinite(terbaca) && nilai !== '' ? terbaca : min;
  // Kolom bulat yang diisi desimal dibiarkan apa adanya (validasi menolaknya), tidak diubah diam-diam menjadi angka lain.
  const bukanBulat = !desimal && nilai !== '' && (!Number.isInteger(Number(nilai)) || /[.,]/.test(ketikan ?? ''));
  const jepit = (n) => Math.min(batasAtas, Math.max(batasBawah, Number(n.toFixed(desimal ? 1 : 0))));
  const atur = (n) => {
    setKetikan(null);
    onChange(jepit(bulat(n, langkah)));
  };
  const ketik = (teks) => {
    if (!desimal && /[.,]/.test(teks)) {
      const apaAdanya = teks.replace(/[^0-9.,]/g, '');
      const n = Number(apaAdanya.replace(',', '.'));
      setKetikan(apaAdanya);
      // "1,0" tidak boleh lolos validasi sebagai 1 selagi kolomnya ditandai: yang bernilai bulat disimpan sebagai teks berkoma.
      onChange(Number.isFinite(n) && !Number.isInteger(n) ? n : apaAdanya.replace(/\./g, ','));
      return;
    }
    let mentah = teks.replace(',', '.').replace(desimal ? /[^0-9.]/g : /[^0-9]/g, '');
    const titik = mentah.indexOf('.');
    if (titik >= 0) mentah = `${mentah.slice(0, titik)}.${mentah.slice(titik + 1).replace(/\./g, '').slice(0, 1)}`;
    const n = Number(mentah);
    if (mentah === '' || mentah === '.') {
      setKetikan(tampil(mentah));
      onChange('');
    } else if (n > batasAtas) {
      setKetikan(null);
      onChange(batasAtas);
    } else {
      setKetikan(tampil(mentah));
      onChange(n);
    }
  };
  const tombol = {
    width: 56,
    height: 56,
    border: '2px solid',
    borderColor: aksen,
    color: aksen,
    '&:active': { transform: 'scale(0.92)' },
    '&.Mui-disabled': { borderColor: 'divider', color: 'text.disabled' },
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
        <IconButton aria-label={`Kurangi ${label}`} onClick={() => atur(angka - langkah)} disabled={angka <= batasBawah} sx={tombol}>
          <IconMinus size={24} />
        </IconButton>
        <Box sx={{ textAlign: 'center', minWidth: 104 }}>
          <Box
            component="input"
            value={ketikan ?? (teksBerpemisah ? nilai : tampil(nilai === '' ? '' : angka))}
            inputMode={desimal ? 'decimal' : 'numeric'}
            aria-label={label}
            onChange={(e) => ketik(e.target.value)}
            // Keluar dari kolom hanya merapikan ke rentang server; angka yang diketik tidak dipaksa ke kelipatan slider.
            aria-invalid={bukanBulat}
            onBlur={() => {
              if (bukanBulat) return;
              setKetikan(null);
              onChange(jepit(angka));
            }}
            sx={{
              width: 104,
              textAlign: 'center',
              border: 0,
              outline: 0,
              bgcolor: 'transparent',
              color: 'text.primary',
              fontFamily: 'inherit',
              fontSize: '2.25rem',
              lineHeight: '2.5rem',
              fontWeight: 700,
              '&:focus': { borderBottom: `3px solid ${aksen}` },
            }}
          />
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.9375rem' }}>
            {satuan}
          </Typography>
          {bukanBulat && (
            <Typography role="alert" sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'error.dark' }}>
              Isi dengan bilangan bulat
            </Typography>
          )}
        </Box>
        <IconButton aria-label={`Tambah ${label}`} onClick={() => atur(angka + langkah)} disabled={angka >= batasAtas} sx={tombol}>
          <IconPlus size={24} />
        </IconButton>
      </Box>
      <Slider
        value={angka}
        min={min}
        max={max}
        step={langkah}
        onChange={(_e, v) => atur(v)}
        aria-label={label}
        sx={{ mt: 1.5, mx: 1, width: 'calc(100% - 16px)', color: aksen, '& .MuiSlider-thumb': { width: 26, height: 26 }, '& .MuiSlider-rail': { opacity: 0.25 } }}
      />
    </Box>
  );
};

PenghitungAngka.propTypes = {
  nilai: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onChange: PropTypes.func.isRequired,
  min: PropTypes.number.isRequired,
  max: PropTypes.number.isRequired,
  batasBawah: PropTypes.number,
  batasAtas: PropTypes.number,
  langkah: PropTypes.number,
  satuan: PropTypes.string.isRequired,
  aksen: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
};

export default PenghitungAngka;
