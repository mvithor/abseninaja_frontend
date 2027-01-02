// Daftar sesi satu tanggal beserta semua keadaannya. Saringan dipegang di sini, jadi bertahan saat tanggal berganti;
// kelompok yang sudah dibuka ditutup lagi bila tanggal atau saringan berganti. Tanpa permintaan per baris.
import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { bentukGalat, bentukMeta, bentukSesi } from './bentuk.js';
import { PONSEL, gayaDasar } from './daftar/gayaDasar.js';
import { gayaRingkasan } from './daftar/gayaRingkasan.js';
import { gayaTabel } from './daftar/gayaTabel.js';
import { gayaKerangka, gayaKosong, gayaLangkah } from './daftar/gayaKeadaan.js';
import { PILIHAN_AWAL } from './daftar/aturanDaftar.js';
import KerangkaMuat from './daftar/KerangkaMuat.jsx';
import { KeadaanGagal, PeringatanSegar } from './daftar/KeadaanGagal.jsx';
import KeadaanHari from './daftar/KeadaanHari.jsx';
import IsiSesi from './daftar/IsiSesi.jsx';

const SUSUNAN = {
  display: 'flex', flexDirection: 'column', gap: '28px', minWidth: 0, [PONSEL]: { gap: 'clamp(16px, 4.6vw, 20px)' },
};
const GAYA = [SUSUNAN, gayaDasar, gayaRingkasan, gayaTabel, gayaKosong, gayaKerangka, gayaLangkah];
const TERTUTUP = new Set();

const DaftarSesi = ({ data, memuat, galat = null, onUlang, tanggal, hariIni, onUbahTanggal, onBuka, statusAwal }) => {
  const [pilihan, setPilihan] = useState(() => ({ ...PILIHAN_AWAL, status: statusAwal ?? PILIHAN_AWAL.status }));
  const [dibuka, setDibuka] = useState({ tanggal, kunci: TERTUTUP });
  if (dibuka.tanggal !== tanggal) setDibuka({ tanggal, kunci: TERTUTUP });
  // Induk memberi `onBuka` baru tiap menit; baris menerima fungsi yang tetap supaya tidak ikut digambar ulang.
  const bukaRef = useRef(onBuka);
  useEffect(() => { bukaRef.current = onBuka; });
  const buka = useCallback((sesiId) => bukaRef.current(sesiId), []);

  const ubahPilihan = (baru) => {
    setPilihan(baru);
    setDibuka({ tanggal, kunci: TERTUTUP });
  };
  const bukaKelompok = (kunci) => setDibuka((lama) => ({ tanggal, kunci: new Set(lama.kunci).add(kunci) }));

  let isi = null;
  if (memuat) {
    isi = <KerangkaMuat />;
  } else if (!data) {
    isi = galat && (
      <KeadaanGagal galat={galat} onUlang={onUlang} bukanHariIni={tanggal !== hariIni} onUbahTanggal={onUbahTanggal} />
    );
  } else {
    const { daftar, meta } = data;
    // "Ada" tanpa satu sesi pun diperlakukan sebagai tanpa sesi, bukan sebagai saringan yang kosong.
    const keadaan = meta.keadaan === 'ada' && daftar.length === 0 ? 'tanpa_sesi' : meta.keadaan;
    isi = (
      <>
        {galat && <PeringatanSegar galat={galat} onUlang={onUlang} />}
        {keadaan === 'ada' ? (
          <IsiSesi
            daftar={daftar}
            meta={meta}
            tanggal={tanggal}
            pilihan={pilihan}
            onPilihan={ubahPilihan}
            terbuka={dibuka.kunci}
            onBukaKelompok={bukaKelompok}
            onBuka={buka}
          />
        ) : (
          <KeadaanHari meta={{ ...meta, keadaan }} tanggal={tanggal} hariIni={hariIni} onUbahTanggal={onUbahTanggal} />
        )}
      </>
    );
  }
  return <Box sx={GAYA}>{isi}</Box>;
};

DaftarSesi.propTypes = {
  data: PropTypes.shape({ daftar: PropTypes.arrayOf(bentukSesi).isRequired, meta: bentukMeta.isRequired }),
  memuat: PropTypes.bool.isRequired,
  statusAwal: PropTypes.string,
  galat: bentukGalat,
  onUlang: PropTypes.func.isRequired,
  tanggal: PropTypes.string.isRequired,
  hariIni: PropTypes.string.isRequired,
  onUbahTanggal: PropTypes.func.isRequired,
  onBuka: PropTypes.func.isRequired,
};

export default DaftarSesi;
