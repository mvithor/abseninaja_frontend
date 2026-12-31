import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import {
  FONT_JUDUL, KASAR_BK, PONSEL_BK, gayaKartu, useToken,
} from '../tampilan/tokenBk';
import { TombolGaris, TombolUtama } from '../tampilan/potonganBk';

const UKURAN = { minHeight: 40, px: '20px', fontSize: '15px', [PONSEL_BK]: { fontSize: '13px' }, [KASAR_BK]: { minHeight: 44 } };

/** Kartu keadaan kosong jadwal (rancangan .jd-em): ikon, judul, penjelasan, dan sampai dua tombol. */
const KosongJadwal = ({ icon, judul, deskripsi, aksi }) => {
  const Icon = icon;
  const t = useToken();
  return (
    <Box
      sx={{
        ...gayaKartu(t),
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        p: '56px 24px 52px',
      }}
    >
      <Box
        aria-hidden
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 48, height: 48, mb: '12px', borderRadius: '12px', bgcolor: t.m50, border: `1px solid ${t.m100}`, color: t.m600 }}
      >
        <Icon size={24} stroke={1.6} />
      </Box>
      <Box component="h3" sx={{ m: 0, font: `600 15px/1.4 ${FONT_JUDUL}`, color: t.t9 }}>{judul}</Box>
      <Box component="p" sx={{ m: '4px 0 0', maxWidth: '46ch', fontSize: 15, lineHeight: 1.6, color: t.t5 }}>{deskripsi}</Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px', mt: '20px', borderRadius: '0px' }}>
        {aksi.map((a) => {
          const Tombol = a.utama ? TombolUtama : TombolGaris;
          return <Tombol key={a.label} onClick={a.onClick} sx={UKURAN}>{a.label}</Tombol>;
        })}
      </Box>
    </Box>
  );
};

KosongJadwal.propTypes = {
  icon: PropTypes.elementType.isRequired,
  judul: PropTypes.string.isRequired,
  deskripsi: PropTypes.string.isRequired,
  aksi: PropTypes.arrayOf(PropTypes.shape({ label: PropTypes.string, onClick: PropTypes.func, utama: PropTypes.bool })).isRequired,
};

export default KosongJadwal;
