// Navigasi tanggal: hari sebelumnya, tombol tanggal yang membuka kalender, hari berikutnya, "Hari ini".
//   tanggal  'YYYY-MM-DD' yang sedang ditampilkan
//   hariIni  'YYYY-MM-DD' hari ini menurut server (sebelum dimuat: tanggal di zona sekolah)
//   onUbah   onUbah(tanggal) berpindah; onUbah(null) kembali ke hari ini
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconCalendar, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { PONSEL } from '../dasbor/umum/layar.js';
import { geserTanggal, judulTanggal } from './aturan.js';
import Kalender from './tanggal/Kalender.jsx';
import LapisanKalender from './tanggal/LapisanKalender.jsx';
import { gayaTautan, gayaTombol } from './tanggal/gaya.js';

/** .sx-ib */
const gayaPanah = [gayaTombol, { flex: 'none', width: 44, p: 0 }];

const NavigasiTanggal = ({ tanggal, hariIni, onUbah, satuKotak = false }) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const mundurRef = useRef(null);

  const pilih = (ymd) => {
    setAnchorEl(null);
    onUbah(ymd === hariIni ? null : ymd);
  };
  // "Hari ini" hilang sesudah dipakai, jadi fokus dipindah ke tombol yang tetap ada.
  const keHariIni = () => {
    onUbah(null);
    mundurRef.current?.focus();
  };

  const tiga = (
    <>
        <ButtonBase ref={mundurRef} aria-label="Hari sebelumnya" onClick={() => onUbah(geserTanggal(tanggal, -1))} sx={gayaPanah}>
        <IconChevronLeft size={18} stroke={1.6} aria-hidden="true" />
      </ButtonBase>
      <ButtonBase
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchorEl)}
        onClick={(e) => setAnchorEl(e.currentTarget)}
        sx={[
          gayaTombol,
          (t) => ({ '& svg': { flex: 'none', color: t.admin.merek[600] }, [PONSEL]: { flex: 1, minWidth: 0 } }),
        ]}
      >
        <IconCalendar size={18} stroke={1.6} aria-hidden="true" />
        <Box component="span" aria-live="polite" sx={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', borderRadius: 0 }}>
          {judulTanggal(tanggal)}
        </Box>
      </ButtonBase>
      <ButtonBase aria-label="Hari berikutnya" onClick={() => onUbah(geserTanggal(tanggal, 1))} sx={gayaPanah}>
        <IconChevronRight size={18} stroke={1.6} aria-hidden="true" />
      </ButtonBase>
    </>
  );

  return (
    <Box
      role="group"
      aria-label="Pilih tanggal"
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', borderRadius: 0, [PONSEL]: { width: '100%' } }}
    >
      {satuKotak ? <Box className="kh-kotak" sx={{ display: 'flex', alignItems: 'center', gap: '8px', borderRadius: 0 }}>{tiga}</Box> : tiga}
      {tanggal !== hariIni && <ButtonBase onClick={keHariIni} sx={gayaTautan}>Hari ini</ButtonBase>}

      <LapisanKalender anchorEl={anchorEl} onClose={() => setAnchorEl(null)}>
        <Kalender tanggal={tanggal} hariIni={hariIni} onPilih={pilih} />
      </LapisanKalender>
    </Box>
  );
};

NavigasiTanggal.propTypes = {
  tanggal: PropTypes.string.isRequired,
  hariIni: PropTypes.string.isRequired,
  onUbah: PropTypes.func.isRequired,
  /** Panah-tanggal-panah dalam satu kotak (kelas kh-kotak, gayanya di desain kepala sekolah); "Hari ini" tetap di luarnya. */
  satuKotak: PropTypes.bool,
};

export default NavigasiTanggal;
