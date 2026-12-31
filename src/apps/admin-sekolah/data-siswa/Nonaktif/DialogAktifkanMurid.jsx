import { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormHelperText,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import {
  perluKonfirmasiAwalAktifkan,
  perluPilihKelasAwalAktifkan,
  variabelKirimAktifkan,
} from './muridTidakDiSekolah';
import { bolehKirimSasaran } from '../../../../utils/hasilTidakPasti';

const DAFTAR_KOSONG = [];

/**
 * Dialog untuk mengaktifkan kembali (atau menerima kembali) murid dari daftar "Murid Tidak di Sekolah".
 * - Murid `mutasi_keluar` (atau ketika server membalas `KONFIRMASI_DIPERLUKAN`) wajib dicentang konfirmasi eksplisit
 *   sebelum tombol kirim aktif; status tidak pernah berubah sebelum konfirmasi.
 * - Kelas tujuan opsional bila `kelas_terakhir_id` masih tersedia; wajib bila `kelas_terakhir_id` kosong atau server
 *   membalas `KELAS_WAJIB`.
 * - Mengirim `kelas_id` sebagai angka asli dan `konfirmasi` sebagai boolean asli (`true`).
 */
export default function DialogAktifkanMurid({
  open,
  murid = null,
  kelasOptions = DAFTAR_KOSONG,
  memproses = false,
  galat = null,
  entriKunci = null,
  onMuatUlang,
  onBatal,
  onKonfirmasi,
}) {
  const [kelasId, setKelasId] = useState('');
  const [butuhKonfirmasi, setButuhKonfirmasi] = useState(false);
  const [sudahKonfirmasi, setSudahKonfirmasi] = useState(false);
  const [kelasWajib, setKelasWajib] = useState(false);
  const [galatLokal, setGalatLokal] = useState('');
  const kunciKirimRef = useRef(false);
  const kelasOptionsRef = useRef(kelasOptions);
  kelasOptionsRef.current = kelasOptions;

  const idDasar = useId();
  const idJudul = `${idDasar}-judul`;
  const idKelas = `${idDasar}-kelas`;

  const idMurid = murid?.id ?? null;
  const statusMurid = murid?.status ?? null;
  const kelasTerakhirId = murid?.kelas_terakhir_id ?? null;

  useEffect(() => {
    if (open && idMurid) {
      const adaDiOpsi = kelasTerakhirId != null
        && kelasOptionsRef.current.some((k) => Number(k.id) === Number(kelasTerakhirId));
      setKelasId(adaDiOpsi ? String(kelasTerakhirId) : '');
      setButuhKonfirmasi(perluKonfirmasiAwalAktifkan({ status: statusMurid }));
      setSudahKonfirmasi(false);
      setKelasWajib(perluPilihKelasAwalAktifkan({ kelas_terakhir_id: kelasTerakhirId }));
      setGalatLokal('');
      kunciKirimRef.current = false;
    }
  }, [open, idMurid, statusMurid, kelasTerakhirId]);

  useEffect(() => {
    if (!galat) return;
    if (galat.jenis === 'KELAS_WAJIB') {
      setKelasWajib(true);
    }
    if (galat.jenis === 'KONFIRMASI_DIPERLUKAN') {
      setButuhKonfirmasi(true);
      setSudahKonfirmasi(false);
    }
  }, [galat]);

  useEffect(() => {
    if (!memproses) {
      kunciKirimRef.current = false;
    }
  }, [memproses, galat]);

  const handleTutup = () => {
    if (memproses) return;
    setGalatLokal('');
    kunciKirimRef.current = false;
    onBatal?.();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (memproses || kunciKirimRef.current || !murid || !bolehKirimSasaran({ entriKunci })) return;

    if (kelasWajib && !kelasId) {
      setGalatLokal('Pilih kelas tujuan terlebih dahulu.');
      return;
    }
    if (butuhKonfirmasi && !sudahKonfirmasi) {
      setGalatLokal('Centang konfirmasi penerimaan kembali terlebih dahulu.');
      return;
    }

    setGalatLokal('');
    kunciKirimRef.current = true;
    try {
      const hasil = onKonfirmasi(variabelKirimAktifkan({
        murid,
        kelasId,
        butuhKonfirmasi,
        sudahKonfirmasi,
      }));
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

  const namaTampil = murid?.nama || 'murid ini';
  const judulAksi = butuhKonfirmasi ? `Terima Kembali ${namaTampil}` : `Aktifkan Kembali ${namaTampil}`;
  const tombolDisabled = memproses
    || !bolehKirimSasaran({ entriKunci })
    || (butuhKonfirmasi && !sudahKonfirmasi)
    || (kelasWajib && !kelasId);
  const pesanGalat = galatLokal || (galat?.hasilTidakPasti ? '' : galat?.pesan) || '';

  return (
    <Dialog
      open={open}
      onClose={handleTutup}
      disableEscapeKeyDown={memproses}
      maxWidth="sm"
      fullWidth
      aria-labelledby={idJudul}
      slotProps={{
        paper: {
          component: 'form',
          onSubmit: handleSubmit,
          noValidate: true,
        },
      }}
    >
      <DialogTitle id={idJudul} sx={{ fontWeight: 600, pb: 1 }}>
        {judulAksi}
      </DialogTitle>

      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <PanelHasilTidakPasti
            entri={entriKunci}
            labelDaftar="daftar murid tidak di sekolah"
            onMuatUlang={onMuatUlang}
            dinonaktifkan={memproses}
          />

          <Typography variant="body2" color="text.secondary">
            Murid akan kembali berstatus aktif dan ditempatkan ke kelas tujuan pada tahun ajaran aktif.
            Sesi login lama tidak dipulihkan otomatis; murid perlu masuk ulang.
          </Typography>

          {murid?.kelas_terakhir && (
            <Box
              sx={{
                px: 2,
                py: 1,
                borderRadius: 1,
                bgcolor: 'action.hover',
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Kelas terakhir
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {murid.kelas_terakhir}
              </Typography>
            </Box>
          )}

          <FormControl fullWidth disabled={memproses}>
            <CustomFormLabel htmlFor={idKelas} sx={{ mt: 0 }}>
              {kelasWajib ? 'Kelas Tujuan (wajib)' : 'Kelas Tujuan (opsional)'}
            </CustomFormLabel>
            <CustomSelect
              id={idKelas}
              required={kelasWajib}
              fullWidth
              displayEmpty
              value={kelasId}
              onChange={(event) => {
                setKelasId(event.target.value);
                if (galatLokal) setGalatLokal('');
              }}
              disabled={memproses}
            >
              <MenuItem value="">
                {kelasWajib ? 'Pilih kelas tujuan' : 'Gunakan kelas terakhir'}
              </MenuItem>
              {kelasOptions.map((kelas) => (
                <MenuItem key={kelas.id} value={String(kelas.id)}>
                  {kelas.nama_kelas}
                </MenuItem>
              ))}
            </CustomSelect>
            <FormHelperText>
              {kelasWajib
                ? 'Murid ini tidak memiliki kelas terakhir. Pilih kelas tujuan.'
                : 'Kosongkan untuk memakai kelas terakhir, atau pilih kelas lain.'}
            </FormHelperText>
          </FormControl>

          {butuhKonfirmasi && (
            <Alert severity="warning">
              <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5 }}>
                Konfirmasi penerimaan kembali diperlukan
              </Typography>
              <Typography variant="body2" sx={{ mb: 1 }}>
                Murid ini tercatat sudah keluar dari sekolah. Pastikan penerimaan kembali ini memang dimaksudkan.
              </Typography>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={sudahKonfirmasi}
                    onChange={(event) => {
                      setSudahKonfirmasi(event.target.checked);
                      if (galatLokal) setGalatLokal('');
                    }}
                    disabled={memproses}
                  />
                }
                label="Ya, terima kembali murid ini ke sekolah"
              />
            </Alert>
          )}

          {pesanGalat && (
            <Alert severity="error" sx={{ textAlign: 'left' }}>
              {pesanGalat}
            </Alert>
          )}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5, pt: 1, gap: 1 }}>
        <Button
          type="button"
          variant="outlined"
          color="secondary"
          onClick={handleTutup}
          disabled={memproses}
        >
          Batal
        </Button>
        <Button
          type="submit"
          variant="contained"
          color="primary"
          disabled={tombolDisabled}
          startIcon={memproses ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {memproses ? 'Memproses...' : (butuhKonfirmasi ? 'Konfirmasi Terima Kembali' : 'Aktifkan Kembali')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DialogAktifkanMurid.propTypes = {
  open: PropTypes.bool.isRequired,
  murid: PropTypes.object,
  kelasOptions: PropTypes.array,
  memproses: PropTypes.bool,
  galat: PropTypes.object,
  entriKunci: PropTypes.object,
  onMuatUlang: PropTypes.func,
  onBatal: PropTypes.func.isRequired,
  onKonfirmasi: PropTypes.func.isRequired,
};
