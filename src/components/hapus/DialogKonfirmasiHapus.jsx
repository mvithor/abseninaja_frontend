import { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormHelperText from '@mui/material/FormHelperText';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import PanelPenolakanHapus from './PanelPenolakanHapus';
import {
  bolehKirimDenganEnter,
  evaluasiDialogHapus,
  judulDialogHapus,
  pilihPropsTampilDialog,
  putuskanKirimDialog,
} from './keadaanDialogHapus';

/**
 * Dialog konfirmasi hapus berbasis "ketik nama".
 * - Tombol hapus mati sampai masukan cocok menurut `cocokNama` atau saat sibuk (`memproses` atau `memprosesSaran`).
 * - Mengunci pengiriman secara sinkron untuk mencegah kirim ganda sebelum induk menyetel `memproses`.
 * - Isian dikosongkan setiap dialog dibuka ulang atau `nama` pembanding berganti.
 * - Mempertahankan cuplikan tampilan terakhir selama transisi keluar agar tidak berkedip "Nama pembanding tidak tersedia".
 * - Enter mengirim hanya bila cocok, tidak sibuk, dan bukan komposisi IME (termasuk `keyCode === 229`).
 * - Submit memanggil `stopPropagation()` supaya tidak menggelembung ke `<form>` induk (mis. Formik).
 * - Dialog tidak dapat ditutup selama sibuk; isian memakai `readOnly` agar fokus tetap terjaga sesudah penolakan.
 */
export default function DialogKonfirmasiHapus({
  open,
  entitas = 'data',
  nama = '',
  petunjuk,
  memproses = false,
  galat = null,
  onBatal,
  onKonfirmasi,
  onAksiSaran,
  labelAksiSaran,
  memprosesSaran = false,
  labelTombol = 'Hapus',
  judul,
}) {
  const [isian, setIsian] = useState('');
  const [cuplikan, setCuplikan] = useState(null);
  const inputRef = useRef(null);
  const kunciKirimRef = useRef(false);
  const sibukSebelumnyaRef = useRef(false);

  const idDasar = useId();
  const idJudul = `${idDasar}-judul`;
  const idDeskripsi = `${idDasar}-deskripsi`;
  const idIsian = `${idDasar}-isian`;
  const idBantuan = `${idDasar}-bantuan`;

  const propsTerkini = { entitas, nama, petunjuk, galat, judul, labelTombol };
  const tampil = pilihPropsTampilDialog(open, propsTerkini, cuplikan);

  useEffect(() => {
    if (open) {
      setCuplikan({ entitas, nama, petunjuk, galat, judul, labelTombol });
    }
  }, [open, entitas, nama, petunjuk, galat, judul, labelTombol]);

  useEffect(() => {
    if (open) {
      setIsian('');
      kunciKirimRef.current = false;
    }
  }, [open, nama]);

  const keadaan = evaluasiDialogHapus({
    nama: tampil.nama,
    isian,
    memproses,
    memprosesSaran,
  });
  const judulTampil = judulDialogHapus(tampil.entitas, tampil.judul);

  // Lepas kunci sinkron dan kembalikan fokus ke isian ketika proses selesai (mis. penolakan).
  useEffect(() => {
    if (!keadaan.sibuk) {
      kunciKirimRef.current = false;
      if (sibukSebelumnyaRef.current && open && !keadaan.namaKosong) {
        inputRef.current?.focus();
      }
    }
    sibukSebelumnyaRef.current = keadaan.sibuk;
  }, [keadaan.sibuk, keadaan.namaKosong, open]);

  // Lepas kunci sinkron jika galat baru masuk walaupun induk tidak sempat membalik `memproses`.
  useEffect(() => {
    if (!keadaan.sibuk) {
      kunciKirimRef.current = false;
    }
  }, [galat, keadaan.sibuk]);

  const handleTutup = () => {
    if (!keadaan.bisaTutup) return;
    onBatal?.();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const keputusan = putuskanKirimDialog({
      nama: tampil.nama,
      isian,
      memproses,
      memprosesSaran,
      terkunci: kunciKirimRef.current,
    });
    if (!keputusan.kirim) return;
    kunciKirimRef.current = true;
    try {
      const hasil = onKonfirmasi(keputusan.nilai);
      if (hasil && typeof hasil.then === 'function') {
        Promise.resolve(hasil).then(
          () => { kunciKirimRef.current = false; },
          () => { kunciKirimRef.current = false; },
        );
      }
    } catch (err) {
      kunciKirimRef.current = false;
      throw err;
    }
  };

  const handleKeyDown = (event) => {
    if (event.key !== 'Enter') return;
    const boleh = bolehKirimDenganEnter({
      key: event.key,
      isComposing: Boolean(event.nativeEvent?.isComposing || event.isComposing),
      keyCode: event.nativeEvent?.keyCode ?? event.keyCode ?? 0,
      bisaKirim: keadaan.bisaKirim && !kunciKirimRef.current,
    });
    if (!boleh) event.preventDefault();
  };

  return (
    <Dialog
      open={open}
      onClose={handleTutup}
      disableEscapeKeyDown={keadaan.sibuk}
      maxWidth="sm"
      fullWidth
      aria-labelledby={idJudul}
      aria-describedby={idDeskripsi}
      slotProps={{
        paper: {
          component: 'form',
          onSubmit: handleSubmit,
          noValidate: true,
        },
        transition: {
          onEntered: () => {
            if (!keadaan.namaKosong) inputRef.current?.focus();
          },
          onExited: () => {
            setCuplikan(null);
            setIsian('');
            kunciKirimRef.current = false;
          },
        },
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'center', pt: 3.5 }}>
        <Box
          aria-hidden="true"
          sx={{
            width: 52,
            height: 52,
            borderRadius: '50%',
            bgcolor: 'error.light',
            color: 'error.main',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <DeleteOutline fontSize="medium" />
        </Box>
      </Box>

      <DialogTitle
        id={idJudul}
        sx={{ textAlign: 'center', fontSize: '1.25rem', fontWeight: 600, pt: 2, pb: 1 }}
      >
        {judulTampil}
      </DialogTitle>

      <DialogContent sx={{ px: { xs: 2.5, sm: 3.5 } }}>
        <Typography id={idDeskripsi} variant="body2" color="text.secondary" align="center" sx={{ mb: 2 }}>
          Tindakan ini bersifat permanen dan tidak dapat dibatalkan.
        </Typography>

        {tampil.petunjuk && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {tampil.petunjuk}
          </Alert>
        )}

        {keadaan.namaKosong ? (
          <Alert severity="warning" sx={{ mb: 1 }}>
            {keadaan.alasanNamaKosong}
          </Alert>
        ) : (
          <Box>
            <Box
              sx={{
                mb: 2,
                px: 2,
                py: 1.25,
                borderRadius: 1,
                bgcolor: 'action.hover',
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.25 }}>
                Nama pembanding
              </Typography>
              <Typography
                variant="subtitle1"
                sx={{ fontWeight: 600, wordBreak: 'break-word', userSelect: 'text' }}
              >
                {keadaan.namaTampil}
              </Typography>
            </Box>

            <Typography
              component="label"
              htmlFor={idIsian}
              variant="subtitle2"
              sx={{ display: 'block', fontWeight: 600, mb: 0.75 }}
            >
              {`Ketik ulang "${keadaan.namaTampil}" untuk mengonfirmasi`}
            </Typography>

            <TextField
              id={idIsian}
              inputRef={inputRef}
              value={isian}
              onChange={(event) => {
                if (!keadaan.sibuk) setIsian(event.target.value);
              }}
              onKeyDown={handleKeyDown}
              fullWidth
              size="small"
              autoComplete="off"
              placeholder="Ketik nama pembanding di sini"
              sx={keadaan.sibuk ? { '& .MuiInputBase-root': { bgcolor: 'action.disabledBackground' } } : undefined}
              slotProps={{
                htmlInput: {
                  readOnly: keadaan.sibuk,
                  'aria-readonly': keadaan.sibuk || undefined,
                  'aria-describedby': idBantuan,
                  spellCheck: false,
                },
              }}
            />

            <FormHelperText id={idBantuan} aria-live="polite" aria-atomic="true" sx={{ mx: 0, mt: 0.75 }}>
              {keadaan.pesanStatus}
            </FormHelperText>
          </Box>
        )}

        {tampil.galat && (
          <PanelPenolakanHapus
            penolakan={tampil.galat}
            onAksiSaran={onAksiSaran}
            labelAksiSaran={labelAksiSaran}
            memprosesSaran={keadaan.sibuk}
            sx={{ mt: 2 }}
          />
        )}
      </DialogContent>

      <DialogActions sx={{ justifyContent: 'center', gap: 1.5, px: 3, pb: 3, pt: 1 }}>
        <Button
          type="button"
          variant="outlined"
          color="secondary"
          onClick={handleTutup}
          disabled={keadaan.sibuk}
        >
          Batal
        </Button>
        <Button
          type="submit"
          variant="contained"
          color="error"
          disabled={!keadaan.bisaKirim}
          startIcon={memproses ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {memproses ? 'Menghapus...' : tampil.labelTombol}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DialogKonfirmasiHapus.propTypes = {
  open: PropTypes.bool.isRequired,
  entitas: PropTypes.string,
  nama: PropTypes.string,
  petunjuk: PropTypes.node,
  memproses: PropTypes.bool,
  galat: PropTypes.oneOfType([PropTypes.object, PropTypes.string]),
  onBatal: PropTypes.func.isRequired,
  onKonfirmasi: PropTypes.func.isRequired,
  onAksiSaran: PropTypes.func,
  labelAksiSaran: PropTypes.string,
  memprosesSaran: PropTypes.bool,
  labelTombol: PropTypes.string,
  judul: PropTypes.string,
};
