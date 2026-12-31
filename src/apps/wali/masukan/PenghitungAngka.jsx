import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconMinus, IconPlus } from '@tabler/icons-react';

const bulat = (n, langkah) => Math.round(n / langkah) * langkah;
const tampil = (n) => String(n).replace('.', ',');

// Angka dengan tombol − / + (jempol). Angka juga bisa diketik. Satuan ditulis jelas
// ("km", "menit", "orang") karena orang tua sering ragu soal satuan.
// `min`/`max` = rentang wajar; `batasBawah`/`batasAtas` = rentang yang boleh diketik (aturan server), bawaan sama.
const PenghitungAngka = ({ id, nilai, onChange, min, max, batasBawah = min, batasAtas = max, langkah = 1, satuan, label, galat }) => {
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

  return (
    <>
      <span className="daang">
        <button type="button" aria-label={`Kurangi ${label}`} onClick={() => atur(angka - langkah)} disabled={angka <= batasBawah}>
          <IconMinus size={18} stroke={2.2} aria-hidden="true" />
        </button>
        <label>
          <Box
            component="input"
            id={id}
            value={ketikan ?? (teksBerpemisah ? nilai : tampil(nilai === '' ? '' : angka))}
            inputMode={desimal ? 'decimal' : 'numeric'}
            autoComplete="off"
            aria-label={label}
            onChange={(e) => ketik(e.target.value)}
            // Keluar dari kolom hanya merapikan ke rentang server; angka yang diketik tidak dipaksa ke kelipatan tombol.
            aria-invalid={bukanBulat || Boolean(galat)}
            onBlur={() => {
              if (bukanBulat) return;
              setKetikan(null);
              onChange(jepit(angka));
            }}
          />
          <span>{satuan}</span>
        </label>
        <button type="button" aria-label={`Tambah ${label}`} onClick={() => atur(angka + langkah)} disabled={angka >= batasAtas}>
          <IconPlus size={18} stroke={2.2} aria-hidden="true" />
        </button>
      </span>
      {bukanBulat && <p className="daer" role="alert">Isi dengan bilangan bulat</p>}
    </>
  );
};

PenghitungAngka.propTypes = {
  id: PropTypes.string,
  nilai: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onChange: PropTypes.func.isRequired,
  min: PropTypes.number.isRequired,
  max: PropTypes.number.isRequired,
  batasBawah: PropTypes.number,
  batasAtas: PropTypes.number,
  langkah: PropTypes.number,
  satuan: PropTypes.string.isRequired,
  galat: PropTypes.string,
  label: PropTypes.string.isRequired,
};

export default PenghitungAngka;
