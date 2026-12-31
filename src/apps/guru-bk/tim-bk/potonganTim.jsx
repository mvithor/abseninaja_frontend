import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import { IconSchool } from '@tabler/icons-react';
import { inisial } from 'src/components/dashboard-guru-bk/bkUi';
import { TombolGaris, TombolUtama } from '../tampilan/potonganBk';
import { FONT_ISI, FONT_JUDUL, KASAR_BK, PONSEL_BK, RADIUS, useToken } from '../tampilan/tokenBk';

// Potongan khusus halaman Tim BK (rancangan .tm-*). CSS global membulatkan setiap .MuiBox-root, jadi radius ditulis
// eksplisit pada kotak bergaris.

/** Di bawah 960px tombol Atur kelas tinggal ikon (rancangan .tm-at), kecuali di ponsel. */
const RINGKAS_AT = '@media (max-width:960px)';

/** Avatar inisial anggota: 36px, 40px di ponsel. */
export const AvatarTim = ({ nama, redup = false, terpilih = false }) => {
  const t = useToken();
  return (
    <Box
      aria-hidden
      sx={{
        width: 36,
        height: 36,
        borderRadius: '50%',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: terpilih ? t.kertas : redup ? t.kabut : t.m100,
        color: redup ? t.t5 : t.m800,
        font: `600 12px/1 ${FONT_ISI}`,
        [PONSEL_BK]: { width: 40, height: 40 },
      }}
    >
      {inisial(nama)}
    </Box>
  );
};

AvatarTim.propTypes = { nama: PropTypes.string, redup: PropTypes.bool, terpilih: PropTypes.bool };

/** Tombol "Atur kelas" di kepala peta kelas. */
export const TombolAturKelas = ({ nama, onClick }) => (
  <TombolGaris
    onClick={onClick}
    icon={IconSchool}
    aria-label={`Atur kelas ${nama}`}
    sx={{
      minHeight: 40,
      px: '14px',
      fontSize: 15,
      [RINGKAS_AT]: { px: '12px' },
      [PONSEL_BK]: { minHeight: 40, px: '12px', fontSize: 15 },
      [KASAR_BK]: { minHeight: 44 },
    }}
  >
    <Box component="span" sx={{ [RINGKAS_AT]: { display: 'none' }, [PONSEL_BK]: { display: 'inline' } }}>
      Atur kelas
    </Box>
  </TombolGaris>
);

TombolAturKelas.propTypes = { nama: PropTypes.string.isRequired, onClick: PropTypes.func.isRequired };

/** Kartu kosong di dalam panel (rancangan .jr-em). */
export const KosongTim = ({ icon, judul, children, aksiLabel, onAksi, aksiUtama = false }) => {
  const t = useToken();
  const Icon = icon;
  const Tombol = aksiUtama ? TombolUtama : TombolGaris;
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        p: '56px 24px 52px',
        border: `1px solid ${t.garis}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kertas,
      }}
    >
      <Box
        aria-hidden
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 48,
          height: 48,
          mb: '12px',
          border: `1px solid ${t.m100}`,
          borderRadius: `${RADIUS}px`,
          bgcolor: t.m50,
          color: t.m600,
        }}
      >
        <Icon size={24} stroke={1.6} />
      </Box>
      <Box component="h3" sx={{ m: '20px 0 8px', font: `600 15px/1.4 ${FONT_JUDUL}`, color: t.t9 }}>{judul}</Box>
      <Box component="p" sx={{ m: 0, maxWidth: '46ch', fontSize: 15, lineHeight: 1.6, color: t.t5 }}>{children}</Box>
      {aksiLabel && (
        <Tombol
          onClick={onAksi}
          sx={{ mt: '24px', minHeight: 40, fontSize: 15, [PONSEL_BK]: { minHeight: 40, fontSize: 15 }, [KASAR_BK]: { minHeight: 44 } }}
        >
          {aksiLabel}
        </Tombol>
      )}
    </Box>
  );
};

KosongTim.propTypes = {
  icon: PropTypes.elementType.isRequired,
  judul: PropTypes.string.isRequired,
  children: PropTypes.node,
  aksiLabel: PropTypes.string,
  onAksi: PropTypes.func,
  aksiUtama: PropTypes.bool,
};
