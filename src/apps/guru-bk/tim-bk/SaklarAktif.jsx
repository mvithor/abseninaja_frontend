import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { useToast } from '../../admin-sekolah/dasbor/umum/konteksToast';
import { FONT_ISI, KASAR_BK, PONSEL_BK, useToken } from '../tampilan/tokenBk';
import { namaPendek } from './timUtil';

/** Saklar Aktif/Nonaktif (rancangan .rv-sw). Koordinator terkunci; alasannya dijelaskan saat ditekan. */
const SaklarAktif = ({ anggota, sibuk = false, onUbah }) => {
  const t = useToken();
  const toast = useToast();
  const terkunci = Boolean(anggota.is_koordinator);
  const nyala = Boolean(anggota.aktif);
  const idKunci = `tm-kunci-${anggota.id}`;

  const tekan = () => {
    if (!terkunci) return onUbah(anggota);
    return toast({
      judul: 'Koordinator tidak bisa dinonaktifkan',
      teks: 'Alihkan peran koordinator lewat portal admin sekolah bila perlu.',
    });
  };

  return (
    <>
      <ButtonBase
        role="switch"
        aria-checked={nyala}
        aria-disabled={terkunci || undefined}
        aria-describedby={terkunci ? idKunci : undefined}
        aria-label={`Status ${namaPendek(anggota.pegawai?.nama)}`}
        title={terkunci ? 'Koordinator tidak bisa dinonaktifkan' : undefined}
        disabled={sibuk}
        onClick={tekan}
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '12px',
          minHeight: 40,
          px: '4px',
          borderRadius: '8px',
          color: t.t9,
          font: `400 14px/1.4 ${FONT_ISI}`,
          whiteSpace: 'nowrap',
          opacity: terkunci ? 0.7 : 1,
          cursor: terkunci ? 'not-allowed' : 'pointer',
          '&:hover': { bgcolor: terkunci ? 'transparent' : t.kabut },
          '&.Mui-focusVisible': { outline: `2px solid ${t.m500}`, outlineOffset: '2px' },
          '&.Mui-disabled': { opacity: 0.55 },
          [PONSEL_BK]: { fontSize: 15 },
          [KASAR_BK]: { minHeight: 44 },
        }}
      >
        <Box
          component="span"
          aria-hidden
          sx={{ position: 'relative', flex: '0 0 40px', width: 40, height: 24, borderRadius: '8px', bgcolor: nyala ? t.m500 : t.t4, transition: 'background-color 150ms ease' }}
        >
          <Box
            component="span"
            sx={{ position: 'absolute', left: 3, top: 3, width: 18, height: 18, borderRadius: '6px', bgcolor: t.kertas, transform: nyala ? 'translateX(16px)' : 'none', transition: 'transform 150ms ease', '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}
          />
        </Box>
        {nyala ? 'Aktif' : 'Nonaktif'}
      </ButtonBase>
      {terkunci && (
        <Box component="span" id={idKunci} sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>
          Koordinator tidak bisa dinonaktifkan
        </Box>
      )}
    </>
  );
};

SaklarAktif.propTypes = {
  anggota: PropTypes.object.isRequired,
  sibuk: PropTypes.bool,
  onUbah: PropTypes.func.isRequired,
};

export default SaklarAktif;
