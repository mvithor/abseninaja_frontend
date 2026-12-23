import { useRef } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, Dialog, DialogActions, DialogContent, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi, rekamSesi } from 'src/utils/cacheSesi';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { FONT_ISI, FONT_JUDUL, KASAR_BK, PONSEL_BK, RADIUS, campurWarna, useToken } from 'src/apps/guru-bk/tampilan/tokenBk';
import { invalidasiJurnal } from './jurnalConfig';

// Server menghapus secara lunak, jadi teksnya tidak menjanjikan penghapusan permanen atau pemulihan.
const KETERANGAN = 'Catatan hilang dari jurnal dan riwayat murid, dan tidak bisa dikembalikan.';

const gayaTombol = (t) => ({
  minHeight: 40,
  px: '20px',
  borderRadius: `${RADIUS}px`,
  font: `600 15px/1 ${FONT_ISI}`,
  textTransform: 'none',
  [KASAR_BK]: { minHeight: 44 },
  [PONSEL_BK]: { flex: '1 1 0' },
  '&.MuiButton-outlined': { border: `1px solid ${t.garis}`, bgcolor: t.kertas, color: t.t7, '&:hover': { bgcolor: t.kabut } },
  '&.MuiButton-contained': { bgcolor: t.darurat, color: '#fff', boxShadow: 'none', '&:hover': { bgcolor: t.darurat, boxShadow: 'none', filter: 'brightness(0.92)' } },
  '&.Mui-disabled': { opacity: 0.55 },
});

/** `sebaris`: konfirmasi di dalam kartu catatan (rancangan .jr-cf); selain itu dialog. */
const HapusPenangananDialog = ({ entri, onClose, onSuccess, onError, sebaris = false }) => {
  const t = useToken();
  const queryClient = useQueryClient();
  // Menahan kiriman kedua selama yang pertama masih menunggu; tombol nonaktif baru berlaku sesudah render.
  const sedangKirim = useRef(false);
  const mutation = useMutation(jagaMutasiSesi({
    mutationFn: async (id) =>
      (await axiosInstance.delete(`${BK_API}/jurnal/${id}`, { sesiMasihSama: rekamSesi() })).data,
    onSuccess: (res) => {
      invalidasiJurnal(queryClient);
      onSuccess(res?.msg || 'Catatan penanganan dihapus');
    },
    onError: (err) => onError(pesanGalat(err, 'Terjadi kesalahan saat menghapus catatan')),
    // Dialog ini tetap terpasang sesudah selesai, jadi kuncinya dibuka apa pun hasilnya.
    onSettled: () => { sedangKirim.current = false; },
  }));

  const hapus = () => {
    if (sedangKirim.current) return;
    sedangKirim.current = true;
    mutation.mutate(entri.id);
  };

  const tombol = (
    <>
      <Button variant="outlined" onClick={onClose} disabled={mutation.isPending} sx={gayaTombol(t)}>
        Batal
      </Button>
      <Button variant="contained" onClick={hapus} disabled={mutation.isPending} sx={gayaTombol(t)}>
        {mutation.isPending ? 'Menghapus...' : 'Ya, hapus'}
      </Button>
    </>
  );

  if (sebaris) {
    if (!entri) return null;
    return (
      <Box
        role="alertdialog"
        aria-label="Hapus catatan penanganan"
        sx={{ p: '16px 20px', borderRadius: `${RADIUS}px`, bgcolor: campurWarna(t.darurat, t.kertas, 6) }}
      >
        <Box component="p" sx={{ m: '0 0 12px', fontSize: 14, lineHeight: 1.7, color: t.t9 }}>
          {`Hapus catatan ini? ${KETERANGAN}`}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '12px', borderRadius: '0px' }}>{tombol}</Box>
      </Box>
    );
  }

  return (
    <Dialog
      open={Boolean(entri)}
      onClose={mutation.isPending ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      slotProps={{ paper: { sx: { borderRadius: `${RADIUS}px`, bgcolor: t.kertas, color: t.t9, backgroundImage: 'none', fontFamily: FONT_ISI } } }}
    >
      <DialogContent sx={{ p: '24px 24px 8px' }}>
        <Typography component="h2" sx={{ font: `600 18px/1.4 ${FONT_JUDUL}`, mb: '8px' }}>
          Hapus catatan penanganan ini?
        </Typography>
        <Typography sx={{ font: `400 14px/1.7 ${FONT_ISI}`, color: t.t5, overflowWrap: 'anywhere' }}>
          {entri?.judul ? `"${entri.judul}". ` : ''}{KETERANGAN}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ gap: '12px', p: '16px 24px 24px', '& > :not(style) ~ :not(style)': { ml: 0 } }}>
        {tombol}
      </DialogActions>
    </Dialog>
  );
};

HapusPenangananDialog.propTypes = {
  entri: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
  onError: PropTypes.func.isRequired,
  sebaris: PropTypes.bool,
};

export default HapusPenangananDialog;
