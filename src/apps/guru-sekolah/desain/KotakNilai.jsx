// Kotak nilai 0..maks (rancangan .inp.tg-angka). Enter atau panah bawah pindah ke kotak berikutnya, panah atas ke
// sebelumnya, dibatasi pembungkus `data-kn-grup`. Enter di kotak terakhir memindahkan fokus ke tombol Simpan.
import PropTypes from 'prop-types';
import { statusNilai, tetanggaKotak } from './aturanKotakNilai.js';
import './komponen.css';

const pindahKotak = (e) => {
  if (e.nativeEvent?.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  const arah = { Enter: 1, ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (!arah) return;
  e.preventDefault();
  const kotak = e.currentTarget;
  const grup = kotak.closest('[data-kn-grup]') ?? kotak.ownerDocument.body;
  const tujuan = tetanggaKotak([...grup.querySelectorAll('input[data-kn]')], kotak, arah);
  if (tujuan) {
    tujuan.focus();
    tujuan.select();
  } else if (e.key === 'Enter') {
    (grup.querySelector('[data-kn-simpan]') ?? kotak.ownerDocument.querySelector('[data-kn-simpan]'))?.focus();
  }
};

const KotakNilai = ({
  value, onUbah, label, kktp = null, maks = 100, berubah = false, garisPutus = false, className = '', onKeyDown, ...lain
}) => {
  const { sah, bawah } = statusNilai(value, { kktp, maks });
  const kelas = [
    'inp kn', bawah && 'kn-bawah', berubah && 'kn-ubah', garisPutus && String(value ?? '') === '' && 'kn-putus', className,
  ].filter(Boolean).join(' ');
  return (
    <input
      {...lain}
      data-kn="" className={kelas} type="text" inputMode="numeric" autoComplete="off" maxLength={4}
      aria-label={bawah ? `${label}, di bawah KKTP` : label} aria-invalid={!sah || undefined}
      value={value ?? ''} onChange={(e) => onUbah(e.target.value)}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (!e.defaultPrevented) pindahKotak(e);
      }}
    />
  );
};

KotakNilai.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onUbah: PropTypes.func.isRequired,
  label: PropTypes.string.isRequired,
  kktp: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  maks: PropTypes.number,
  berubah: PropTypes.bool,
  garisPutus: PropTypes.bool,
  className: PropTypes.string,
  onKeyDown: PropTypes.func,
};

export default KotakNilai;
