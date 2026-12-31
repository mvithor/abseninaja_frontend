import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import SubmitButton from 'src/components/button-group/SubmitButton';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import axiosInstance from 'src/utils/axiosInstance';
import { PESAN_AKUN, badanUbahPengguna, jalurPengguna, pesanGalatUbah } from './kontrakPengguna';

const isianDari = (sasaran) => ({ name: sasaran?.name ?? '', email: sasaran?.email ?? '' });

/** Ubah nama dan email satu akun. Terbuka selama `sasaran` ada. Sandi diatur lewat dialog terpisah. */
const DialogUbahPengguna = ({ sasaran, onTutup, onBerhasil }) => {
  const kunci = sasaran?.userId ?? null;
  const [kunciIsian, setKunciIsian] = useState(kunci);
  const [isian, setIsian] = useState(() => isianDari(sasaran));
  const [galat, setGalat] = useState('');
  const [memproses, setMemproses] = useState(false);
  const kirimRef = useRef(false);

  if (kunciIsian !== kunci) {
    setKunciIsian(kunci);
    setIsian(isianDari(sasaran));
    setGalat('');
  }

  const ubah = (e) => {
    const { name, value } = e.target;
    setIsian((lama) => ({ ...lama, [name]: value }));
  };

  const tutup = () => {
    if (!kirimRef.current) onTutup();
  };

  const kirim = async (event) => {
    event.preventDefault();
    if (!sasaran || kirimRef.current) return;
    kirimRef.current = true;
    setMemproses(true);
    setGalat('');
    try {
      const respons = await axiosInstance.put(jalurPengguna(sasaran.userId), badanUbahPengguna(isian));
      onBerhasil(respons?.data?.msg || respons?.data?.message || PESAN_AKUN.UBAH_SUKSES);
    } catch (error) {
      setGalat(pesanGalatUbah(error));
    } finally {
      kirimRef.current = false;
      setMemproses(false);
    }
  };

  return (
    <Dialog open={Boolean(sasaran)} onClose={tutup} maxWidth="sm" fullWidth>
      <DialogTitle>Ubah Pengguna</DialogTitle>
      <Box component="form" onSubmit={kirim} noValidate sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <DialogContent>
          {galat && <Alert severity="error" sx={{ mb: 1 }}>{galat}</Alert>}
          <CustomFormLabel htmlFor="ubah-pengguna-nama" sx={{ mt: 0 }}>Nama</CustomFormLabel>
          <CustomTextField
            id="ubah-pengguna-nama"
            name="name"
            value={isian.name}
            onChange={ubah}
            disabled={memproses}
            autoComplete="off"
            fullWidth
          />
          <CustomFormLabel htmlFor="ubah-pengguna-email">Email</CustomFormLabel>
          <CustomTextField
            id="ubah-pengguna-email"
            name="email"
            type="email"
            value={isian.email}
            onChange={ubah}
            disabled={memproses}
            autoComplete="off"
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={tutup} disabled={memproses}>Batal</Button>
          <SubmitButton isLoading={memproses}>Simpan</SubmitButton>
        </DialogActions>
      </Box>
    </Dialog>
  );
};

DialogUbahPengguna.propTypes = {
  sasaran: PropTypes.shape({
    userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
    name: PropTypes.string,
    email: PropTypes.string,
  }),
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogUbahPengguna;
