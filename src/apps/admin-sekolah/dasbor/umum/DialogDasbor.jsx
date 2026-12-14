// Cangkang dialog rancangan: judul, keterangan, tombol tutup, isi, kaki dengan tombol di kanan bawah.
// Lebar 540 (kehadiran per kelas 760); di ponsel lembar dari bawah dengan pegangan, tombol utama di atas.
import { useId } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase, Dialog, useTheme } from '@mui/material';
import { IconX } from '@tabler/icons-react';
import { PONSEL, usePonsel } from './layar.js';
import { huruf, hurufJudul, tombolKaki } from './rancangan.js';

const PeganganLembar = () => (
  <Box aria-hidden sx={{ width: 36, height: 4, borderRadius: '2px', bgcolor: 'divider', m: '8px auto 0', flex: 'none' }} />
);

/**
 * `kiri`: isi di sisi kiri kaki (legenda, tindakan tenang). `utama` boleh berisi beberapa tombol (fragment).
 * `galat` tetap terlihat di atas tombol walau isi digulir. `kolom`: kaki ponsel menurut urutan baca (bukan dibalik).
 * `rataBawah`: isi yang berakhir dengan tabel bergulir tanpa bantalan bawah.
 */
const DialogDasbor = ({
  open, onClose, judul, keterangan, kiri, batal, utama, galat, sibuk = false, lebar = 540, kolom = false, rataBawah = false,
  children,
}) => {
  const id = useId();
  const ponsel = usePonsel();
  const theme = useTheme();
  const gerakMati = theme.admin?.kurangiGerak;
  return (
    <Dialog
      open={open}
      onClose={sibuk ? undefined : onClose}
      maxWidth={false}
      transitionDuration={gerakMati ? 0 : 140}
      aria-labelledby={id}
      aria-describedby={keterangan ? `${id}-ket` : undefined}
      sx={ponsel ? { '& .MuiDialog-container': { alignItems: 'flex-end' } } : undefined}
      slotProps={{
        paper: {
          sx: (t) => ({
            width: ponsel ? '100%' : lebar,
            maxWidth: ponsel ? '100%' : 'calc(100% - 32px)',
            maxHeight: ponsel ? '92%' : 'calc(100% - 48px)',
            m: 0,
            display: 'flex',
            flexDirection: 'column',
            borderRadius: ponsel ? '12px 12px 0 0' : '12px',
            color: t.admin.warna.tinta900,
            ...huruf('14px', { lineHeight: 1.6 }),
            '@keyframes naikDialog': { from: { transform: `translateY(${ponsel ? '100%' : '8px'})` }, to: { transform: 'none' } },
            animation: gerakMati ? 'none' : `naikDialog ${ponsel ? 220 : 160}ms ease-out`,
          }),
        },
      }}
    >
      {ponsel && <PeganganLembar />}
      <Box
        sx={{
          display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', p: '24px 24px 8px', flex: 'none',
          [PONSEL]: { p: '10px 18px 2px' },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box component="h2" id={id} sx={{ m: 0, overflowWrap: 'anywhere', ...hurufJudul('18px'), [PONSEL]: { fontSize: '16px' } }}>
            {judul}
          </Box>
          {keterangan && (
            <Box
              component="p"
              id={`${id}-ket`}
              sx={(t) => ({
                m: '2px 0 0', fontSize: '15px', color: t.admin.warna.tinta500, overflowWrap: 'anywhere', [PONSEL]: { fontSize: '14px' },
              })}
            >
              {keterangan}
            </Box>
          )}
        </Box>
        <ButtonBase
          aria-label="Tutup"
          disabled={sibuk}
          onClick={onClose}
          sx={(t) => ({
            flex: '0 0 44px', width: 44, height: 44, m: '-8px -10px 0 0', borderRadius: '12px', color: t.admin.warna.tinta700,
            '&:hover': { backgroundColor: t.admin.warna.kabut },
            '&.Mui-disabled': { opacity: 0.55 },
          })}
        >
          <IconX size={20} stroke={1.6} aria-hidden="true" />
        </ButtonBase>
      </Box>
      <Box sx={{ p: rataBawah ? '8px 24px 0' : '8px 24px', overflow: 'auto', minHeight: 0, [PONSEL]: { p: rataBawah ? '8px 18px 0' : '8px 18px' } }}>
        {children}
      </Box>
      {galat && <Box sx={{ p: '8px 24px 0', flex: 'none', [PONSEL]: { p: '8px 18px 0' } }}>{galat}</Box>}
      {(kiri || batal || utama) && (
        <Box
          sx={(t) => ({
            display: 'flex', justifyContent: 'flex-end', alignItems: 'center', flexWrap: 'wrap', gap: '8px',
            p: '16px 24px 24px', flex: 'none',
            ...tombolKaki(t),
            [PONSEL]: {
              flexDirection: kolom ? 'column' : 'column-reverse', alignItems: 'stretch', flexWrap: 'nowrap', gap: '6px',
              p: '10px 18px calc(16px + env(safe-area-inset-bottom))', '& .MuiButton-root': { width: '100%' },
            },
          })}
        >
          {kiri && (
            <Box sx={{ mr: 'auto', display: 'flex', flexWrap: 'wrap', gap: '8px', [PONSEL]: { mr: 0, flexDirection: 'column' } }}>
              {kiri}
            </Box>
          )}
          {batal}
          {utama}
        </Box>
      )}
    </Dialog>
  );
};

DialogDasbor.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  judul: PropTypes.string.isRequired,
  keterangan: PropTypes.string,
  kiri: PropTypes.node,
  batal: PropTypes.node,
  utama: PropTypes.node,
  galat: PropTypes.node,
  sibuk: PropTypes.bool,
  lebar: PropTypes.number,
  kolom: PropTypes.bool,
  rataBawah: PropTypes.bool,
  children: PropTypes.node,
};

export default DialogDasbor;
