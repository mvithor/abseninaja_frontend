// Roda jam (00 sampai 23) dan menit (00 sampai 59, berurutan): tiga baris terlihat, yang terpilih di tengah. Gulir, ketuk,
// atau tombol panah; "Pakai" menutup. Nilai diteruskan setiap kali berubah, seperti rancangan.
import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { jamAwal } from './aturanPemilih.js';

const TINGGI_BARIS = 44;
const dua = (angka) => String(angka).padStart(2, '0');
const JEDA_GULIR = 120;

const Roda = ({ label, jumlah, pilih, onPilih }) => {
  const ref = useRef(null);
  const jeda = useRef(0);
  const pilihRef = useRef(pilih);
  pilihRef.current = pilih;

  // Angka terpilih selalu di tengah saat panel dibuka.
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = pilihRef.current * TINGGI_BARIS;
    return () => clearTimeout(jeda.current);
  }, []);

  const gulir = () => {
    clearTimeout(jeda.current);
    jeda.current = setTimeout(() => {
      const nilai = Math.max(0, Math.min(jumlah - 1, Math.round((ref.current?.scrollTop ?? 0) / TINGGI_BARIS)));
      if (nilai !== pilihRef.current) onPilih(nilai);
    }, JEDA_GULIR);
  };
  const tekan = (e) => {
    const arah = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!arah) return;
    e.preventDefault();
    e.stopPropagation();
    const nilai = pilihRef.current + arah;
    if (nilai < 0 || nilai >= jumlah) return;
    onPilih(nilai);
    ref.current.children[nilai].focus({ preventScroll: true });
    ref.current.scrollTop = nilai * TINGGI_BARIS;
  };

  return (
    <div className="pm-r" role="radiogroup" aria-label={label} ref={ref} onScroll={gulir} onKeyDown={tekan}>
      {Array.from({ length: jumlah }, (_, i) => (
        <button
          key={i}
          type="button"
          className="pm-ro"
          role="radio"
          aria-checked={i === pilih}
          aria-label={`${label} ${dua(i)}`}
          tabIndex={i === pilih ? 0 : -1}
          data-fokus={i === pilih && label === 'Jam' ? '' : undefined}
          onClick={() => {
            ref.current?.scrollTo?.({ top: i * TINGGI_BARIS, behavior: 'smooth' });
            onPilih(i);
          }}
        >
          {dua(i)}
        </button>
      ))}
    </div>
  );
};

Roda.propTypes = {
  label: PropTypes.string.isRequired, jumlah: PropTypes.number.isRequired, pilih: PropTypes.number.isRequired,
  onPilih: PropTypes.func.isRequired,
};

/** `nilai` `{ jam, menit }` atau null; `acuan` = jam mulai untuk isian selesai; `keterangan(jam)` = teks kaki. */
const PanelJam = ({ nilai, acuan, keterangan, onUbah, onPakai, onKosongkan }) => {
  const [dipilih, setDipilih] = useState(() => jamAwal(nilai, acuan));
  // Roda membaca nilai terbaru walau pemakai belum merender ulang.
  const terbaru = useRef(dipilih);
  terbaru.current = dipilih;
  const ubah = (bagian) => {
    const baru = { ...terbaru.current, ...bagian };
    terbaru.current = baru;
    setDipilih(baru);
    onUbah(baru);
  };
  return (
    <>
      <div className="pm-roda">
        <Roda label="Jam" jumlah={24} pilih={dipilih.jam} onPilih={(jam) => ubah({ jam })} />
        <i aria-hidden="true">.</i>
        <Roda label="Menit" jumlah={60} pilih={dipilih.menit} onPilih={(menit) => ubah({ menit })} />
      </div>
      <div className="pm-kaki">
        {onKosongkan && nilai
          ? <button type="button" className="pm-kosong" onClick={onKosongkan}>Kosongkan</button>
          : <span>{keterangan(dipilih)}</span>}
        <button
          type="button"
          className="pm-ok"
          onClick={() => {
            if (!nilai) onUbah(terbaru.current);
            onPakai();
          }}
        >
          Pakai
        </button>
      </div>
    </>
  );
};

PanelJam.propTypes = {
  nilai: PropTypes.shape({ jam: PropTypes.number, menit: PropTypes.number }),
  acuan: PropTypes.shape({ jam: PropTypes.number, menit: PropTypes.number }),
  keterangan: PropTypes.func.isRequired,
  onUbah: PropTypes.func.isRequired,
  onPakai: PropTypes.func.isRequired,
  onKosongkan: PropTypes.func,
};

export default PanelJam;
