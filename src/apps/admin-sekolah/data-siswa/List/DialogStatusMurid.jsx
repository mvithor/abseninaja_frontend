import { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import PanelHasilTidakPasti from 'src/components/alerts/PanelHasilTidakPasti';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import {
  AKIBAT_ULANG_TINDAKAN_MURID,
  BATAS_CATATAN_MURID,
  INFO_ULANG_TINDAKAN_MURID,
  TINDAKAN_STATUS_MURID,
  daftarAlasanMurid,
  infoDialogStatusMurid,
  validasiUbahStatusMurid,
} from '../statusMurid';
import { bolehKirimSasaran } from '../../../../utils/hasilTidakPasti';

/**
 * Dialog untuk menonaktifkan sementara atau mengeluarkan murid dari sekolah.
 * - Alasan dan catatan tidak pernah ditulis ke konsol, URL, atau penyimpanan peramban.
 * - Isian dibersihkan setiap dialog ditutup atau sasaran/tindakan berganti.
 * - Kunci pengiriman sinkron mencegah kirim ganda; isian dan tombol terkunci saat memproses.
 * - Pesan galat server tampil menetap sampai pengguna mengubah tindakan atau menutup dialog.
 * - `entriKunci` (hasil belum pasti untuk murid ini) mengunci kirim sampai `onMuatUlang` berhasil; kunci tidak
 *   hilang saat dialog ditutup lalu dibuka ulang.
 * - `ulang`: pengulangan tindakan yang statusnya sudah sama (alasan dan catatan terisi dari baris).
 */
export default function DialogStatusMurid({
  open,
  tindakan = TINDAKAN_STATUS_MURID.NONAKTIFKAN,
  nama = '',
  statusAsal = null,
  ulang = false,
  nilaiAwal = null,
  memproses = false,
  galat = null,
  entriKunci = null,
  labelDaftar = 'daftar murid',
  onMuatUlang,
  onBatal,
  onKonfirmasi,
}) {
  const [alasanKode, setAlasanKode] = useState('');
  const [catatan, setCatatan] = useState('');
  const [galatLokal, setGalatLokal] = useState('');
  const kunciKirimRef = useRef(false);

  const idDasar = useId();
  const idJudul = `${idDasar}-judul`;
  const idAlasan = `${idDasar}-alasan`;
  const idCatatan = `${idDasar}-catatan`;

  const info = infoDialogStatusMurid(tindakan, statusAsal);
  const infoUlang = ulang ? INFO_ULANG_TINDAKAN_MURID[info.tindakan] : null;
  const alasanAwal = nilaiAwal?.alasanKode ?? '';
  const catatanAwal = nilaiAwal?.catatan ?? '';
  const terkunci = !bolehKirimSasaran({ entriKunci, memproses: false });
  // Selama memproses atau memuat ulang dialog tidak dapat ditutup, dan isian tidak dikosongkan (R-L2).
  const tidakDapatDitutup = memproses || Boolean(entriKunci?.sedangMuatUlang);
  const pilihanAlasan = daftarAlasanMurid(info.tindakan);
  const catatanWajib = alasanKode === 'LAINNYA';

  useEffect(() => {
    if (open) {
      setAlasanKode(alasanAwal);
      setCatatan(catatanAwal);
      setGalatLokal('');
      kunciKirimRef.current = false;
    }
  }, [open, tindakan, nama, ulang, alasanAwal, catatanAwal]);

  useEffect(() => {
    if (!memproses) {
      kunciKirimRef.current = false;
    }
  }, [memproses, galat]);

  // Isian dibersihkan sesudah dialog benar-benar keluar (`onExited`), bukan saat tutup diminta.
  const handleTutup = () => {
    if (tidakDapatDitutup) return;
    onBatal?.();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (memproses || kunciKirimRef.current || terkunci) return;

    const pesanGalat = validasiUbahStatusMurid({
      tindakan: info.tindakan,
      alasanKode,
      catatan,
    });
    if (pesanGalat) {
      setGalatLokal(pesanGalat);
      return;
    }

    setGalatLokal('');
    kunciKirimRef.current = true;
    try {
      const hasil = onKonfirmasi({
        tindakan: info.tindakan,
        alasanKode,
        catatan,
      });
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

  const namaTampil = typeof nama === 'string' && nama.trim() !== '' ? nama.trim() : 'murid ini';
  const pesanGalatTampil = galatLokal
    || (galat?.hasilTidakPasti ? '' : galat?.pesan)
    || (typeof galat === 'string' ? galat : '');

  return (
    <Dialog
      open={open}
      onClose={handleTutup}
      disableEscapeKeyDown={tidakDapatDitutup}
      maxWidth="sm"
      fullWidth
      aria-labelledby={idJudul}
      slotProps={{
        paper: {
          component: 'form',
          onSubmit: handleSubmit,
          noValidate: true,
        },
        transition: {
          onExited: () => {
            setAlasanKode('');
            setCatatan('');
            setGalatLokal('');
            kunciKirimRef.current = false;
          },
        },
      }}
    >
      <DialogTitle id={idJudul} sx={{ fontWeight: 600, pb: 1 }}>
        {`${infoUlang?.judulAksi ?? info.judulAksi}: ${namaTampil}`}
      </DialogTitle>

      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <PanelHasilTidakPasti
            entri={entriKunci}
            labelDaftar={labelDaftar}
            onMuatUlang={onMuatUlang}
            dinonaktifkan={memproses}
          />

          {ulang ? (
            <Alert severity="info">
              <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5 }}>
                Akibat pengulangan ini:
              </Typography>
              <Box component="ul" sx={{ m: 0, pl: 2.25 }}>
                {AKIBAT_ULANG_TINDAKAN_MURID.map((butir) => (
                  <Typography component="li" variant="body2" key={butir} sx={{ mb: 0.25 }}>
                    {butir}
                  </Typography>
                ))}
              </Box>
            </Alert>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary">
                {info.ringkasan}
              </Typography>

              <Alert severity={info.warnaTombol === 'error' ? 'warning' : 'info'}>
                <Typography variant="body2" fontWeight={600} sx={{ mb: 0.5 }}>
                  Akibat perubahan status ini:
                </Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.25 }}>
                  {info.akibat.map((butir) => (
                    <Typography component="li" variant="body2" key={butir} sx={{ mb: 0.25 }}>
                      {butir}
                    </Typography>
                  ))}
                </Box>
              </Alert>
            </>
          )}

          <Box>
            <CustomFormLabel htmlFor={idAlasan} sx={{ mt: 0 }}>
              Alasan (wajib)
            </CustomFormLabel>
            <CustomSelect
              id={idAlasan}
              required
              fullWidth
              displayEmpty
              value={alasanKode}
              onChange={(event) => {
                setAlasanKode(event.target.value);
                if (galatLokal) setGalatLokal('');
              }}
              disabled={memproses}
            >
              <MenuItem value="" disabled>
                Pilih alasan
              </MenuItem>
              {pilihanAlasan.map((opsi) => (
                <MenuItem key={opsi.kode} value={opsi.kode}>
                  {opsi.label}
                </MenuItem>
              ))}
            </CustomSelect>
          </Box>

          <TextField
            id={idCatatan}
            label={catatanWajib ? 'Catatan (wajib)' : 'Catatan (opsional)'}
            required={catatanWajib}
            multiline
            minRows={3}
            fullWidth
            size="small"
            value={catatan}
            onChange={(event) => {
              setCatatan(event.target.value);
              if (galatLokal) setGalatLokal('');
            }}
            disabled={memproses}
            helperText={
              catatanWajib
                ? `Wajib diisi untuk alasan Lainnya (${catatan.trim().length}/${BATAS_CATATAN_MURID} karakter).`
                : `Opsional, maksimal ${BATAS_CATATAN_MURID} karakter (${catatan.trim().length}/${BATAS_CATATAN_MURID}).`
            }
            slotProps={{
              htmlInput: {
                maxLength: BATAS_CATATAN_MURID,
                autoComplete: 'off',
              },
            }}
          />

          {pesanGalatTampil && (
            <Alert severity="error" sx={{ textAlign: 'left' }}>
              {pesanGalatTampil}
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
          disabled={tidakDapatDitutup}
        >
          Batal
        </Button>
        <Button
          type="submit"
          variant="contained"
          color={info.warnaTombol}
          disabled={memproses || terkunci}
          startIcon={memproses ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {memproses ? info.labelProses : (infoUlang?.labelTombol ?? info.labelTombol)}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DialogStatusMurid.propTypes = {
  open: PropTypes.bool.isRequired,
  tindakan: PropTypes.oneOf([
    TINDAKAN_STATUS_MURID.NONAKTIFKAN,
    TINDAKAN_STATUS_MURID.KELUARKAN,
  ]),
  nama: PropTypes.string,
  statusAsal: PropTypes.string,
  ulang: PropTypes.bool,
  nilaiAwal: PropTypes.shape({ alasanKode: PropTypes.string, catatan: PropTypes.string }),
  memproses: PropTypes.bool,
  galat: PropTypes.oneOfType([PropTypes.object, PropTypes.string]),
  entriKunci: PropTypes.object,
  labelDaftar: PropTypes.string,
  onMuatUlang: PropTypes.func,
  onBatal: PropTypes.func.isRequired,
  onKonfirmasi: PropTypes.func.isRequired,
};
