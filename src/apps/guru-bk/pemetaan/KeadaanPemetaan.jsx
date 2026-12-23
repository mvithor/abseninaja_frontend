import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconAlertTriangle, IconMap2 } from '@tabler/icons-react';
import { KeadaanKosongBk } from '../tampilan/potonganBk';
import { PONSEL_BK, gayaKartu, useToken } from '../tampilan/tokenBk';
import { SX_KOSONG_KARTU, sxAksiUtama } from './sxPemetaan';

// Keadaan selebar halaman Pemetaan Murid (rancangan .pmt-skr, pErr, pEmpty): satu kartu menggantikan
// ringkasan, sebaran, dan daftar.

/** Baris rangka berkolom selagi data dimuat. */
export const BarisRangka = ({ jumlah = 7 }) => {
  const t = useToken();
  return (
    <Box
      sx={{
        borderRadius: '0px',
        '@keyframes bkPemetaanDenyut': { '50%': { opacity: 0.45 } },
        '& > div': { display: 'grid', gridTemplateColumns: '230px repeat(3, minmax(0, 1fr))', gap: '18px', padding: '20px' },
        '& i': {
          display: 'block', height: 14, borderRadius: '6px', background: t.kabut,
          animation: 'bkPemetaanDenyut 1.3s ease-in-out infinite',
        },
        '& i:first-of-type': { height: 36, borderRadius: '10px' },
        [PONSEL_BK]: {
          '& > div': { gridTemplateColumns: '1fr 1fr', gap: '12px' },
          '& i:nth-of-type(n+3)': { display: 'none' },
        },
        '@media (prefers-reduced-motion: reduce)': { '& i': { animation: 'none' } },
      }}
    >
      {Array.from({ length: jumlah }, (_, i) => (
        <div key={i}>
          <i />
          <i />
          <i />
          <i />
        </div>
      ))}
    </Box>
  );
};

BarisRangka.propTypes = { jumlah: PropTypes.number };

const Kartu = ({ children, ...lainnya }) => {
  const t = useToken();
  return (
    <Box component="section" {...lainnya} sx={{ ...gayaKartu(t), overflow: 'hidden' }}>
      {children}
    </Box>
  );
};

Kartu.propTypes = { children: PropTypes.node };

export const RangkaPemetaan = () => (
  <Kartu role="status" aria-label="Memuat data pemetaan">
    <BarisRangka />
  </Kartu>
);

export const GalatPemetaan = ({ pesan, onCobaLagi }) => {
  const t = useToken();
  return (
    <Kartu>
      <Box sx={{ ...sxAksiUtama(t), pb: '16px' }}>
        <KeadaanKosongBk icon={IconAlertTriangle} judul="Data pemetaan belum bisa dimuat" aksiLabel="Coba lagi" onAksi={onCobaLagi}>
          {pesan}
        </KeadaanKosongBk>
      </Box>
    </Kartu>
  );
};

GalatPemetaan.propTypes = { pesan: PropTypes.string.isRequired, onCobaLagi: PropTypes.func.isRequired };

// Tanpa ajakan "Isi pemetaan": pemetaan diisi wali murid, portal BK hanya membaca.
export const KosongPemetaan = () => (
  <Kartu>
    <Box sx={{ ...SX_KOSONG_KARTU, pb: '16px' }}>
      <KeadaanKosongBk icon={IconMap2} judul="Belum ada murid yang dipetakan">
        Pemetaan murid memuat lima dimensi: ekonomi, geografis, kesehatan, kendaraan, dan ekstrakurikuler.
        Ringkasan dan daftar muncul setelah pemetaan pertama diisi.
      </KeadaanKosongBk>
    </Box>
  </Kartu>
);
