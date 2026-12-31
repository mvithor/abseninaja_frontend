import { useCallback, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import SubmitButton from 'src/components/button-group/SubmitButton';
import KolomSandi from 'src/apps/auth/KolomSandi';
import { PETUNJUK_SANDI, validasiGantiAwal } from 'src/apps/auth/sandi';
import axiosInstance from 'src/utils/axiosInstance';
import { badanSandi, pesanGalatSandiAkun, pesanSandiBerhasil } from './kontrakPengguna';

const KOSONG = Object.freeze({ sandiBaru: '', konfirmasi: '' });

/**
 * Atur ulang sandi akun orang lain. Sandi hanya hidup di state komponen ini: dikirim langsung dengan axios (tanpa cache
 * mutasi), dikosongkan saat dialog ditutup, akun sasaran (`jalur`) berganti, dan sesudah sukses. Galat disimpan sebagai
 * teks saja, karena objek galat axios masih membawa badan permintaan.
 *
 * `jalur` null berarti akun sasaran belum dipilih. `children` dipakai pemanggil untuk pemilih akun.
 */
const DialogAturUlangSandi = ({ terbuka, sasaran, jalur, onTutup, onBerhasil, children }) => {
  const [jalurIsian, setJalurIsian] = useState(jalur);
  const [isian, setIsian] = useState(KOSONG);
  const [galat, setGalat] = useState('');
  const [peringatan, setPeringatan] = useState('');
  const [memproses, setMemproses] = useState(false);
  const kirimRef = useRef(false);

  const bersihkan = () => {
    setIsian(KOSONG);
    setGalat('');
    setPeringatan('');
  };

  if (jalurIsian !== jalur) {
    setJalurIsian(jalur);
    bersihkan();
  }

  const ubahSandi = useCallback((e) => setIsian((lama) => ({ ...lama, sandiBaru: e.target.value })), []);
  const ubahKonfirmasi = useCallback((e) => setIsian((lama) => ({ ...lama, konfirmasi: e.target.value })), []);

  const tutup = () => {
    if (kirimRef.current) return;
    bersihkan();
    onTutup();
  };

  const kirim = async (event) => {
    event.preventDefault();
    if (!jalur || kirimRef.current) return;
    const salah = validasiGantiAwal(isian);
    if (salah) {
      setGalat(salah);
      return;
    }
    kirimRef.current = true;
    setMemproses(true);
    setGalat('');
    try {
      const respons = await axiosInstance.post(jalur, badanSandi(isian));
      setIsian(KOSONG);
      // Sandi sudah berubah tetapi server melapor ada yang belum beres (mis. sesi lama): tetap tampil sampai ditutup.
      if (respons?.data?.peringatan) setPeringatan(respons.data.peringatan);
      else onBerhasil(pesanSandiBerhasil(sasaran.name));
    } catch (error) {
      setGalat(pesanGalatSandiAkun(error));
    } finally {
      kirimRef.current = false;
      setMemproses(false);
    }
  };

  return (
    <Dialog open={terbuka} onClose={tutup} maxWidth="sm" fullWidth>
      <DialogTitle>Atur Ulang Sandi</DialogTitle>
      <Box component="form" onSubmit={kirim} noValidate sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <DialogContent>
          {children}
          {/* Tanpa ini pengelola sandi peramban bisa menawarkan menimpa sandi admin yang sedang masuk. */}
          {sasaran && <input type="text" name="username" autoComplete="username" value={sasaran.email ?? ''} readOnly hidden />}
          {sasaran && (
            <Typography variant="body2" sx={{ mb: 1 }}>
              Akun: <strong>{sasaran.name}</strong> ({sasaran.email})
            </Typography>
          )}
          {galat && <Alert severity="error" sx={{ mb: 1 }}>{galat}</Alert>}
          {peringatan ? (
            <Alert severity="warning">{peringatan}</Alert>
          ) : (
            <>
              <KolomSandi
                id="atur-sandi-baru"
                label="Sandi Baru"
                value={isian.sandiBaru}
                onChange={ubahSandi}
                autoComplete="new-password"
                bantuan={PETUNJUK_SANDI}
                disabled={memproses || !jalur}
              />
              <KolomSandi
                id="atur-sandi-konfirmasi"
                label="Konfirmasi Sandi Baru"
                value={isian.konfirmasi}
                onChange={ubahKonfirmasi}
                autoComplete="new-password"
                disabled={memproses || !jalur}
              />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5, display: 'block' }}>
                Setelah disimpan, akun ini keluar dari semua perangkat. Sampaikan sandi baru kepada pemilik akun.
              </Typography>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={tutup} disabled={memproses}>{peringatan ? 'Tutup' : 'Batal'}</Button>
          {!peringatan && <SubmitButton isLoading={memproses} disabled={!jalur}>Atur Ulang Sandi</SubmitButton>}
        </DialogActions>
      </Box>
    </Dialog>
  );
};

DialogAturUlangSandi.propTypes = {
  terbuka: PropTypes.bool.isRequired,
  sasaran: PropTypes.shape({ name: PropTypes.string, email: PropTypes.string }),
  jalur: PropTypes.string,
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export default DialogAturUlangSandi;
