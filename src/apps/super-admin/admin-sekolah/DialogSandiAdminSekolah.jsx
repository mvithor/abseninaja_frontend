import { useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Box, Chip, CircularProgress, MenuItem, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import DialogAturUlangSandi from 'src/apps/pengguna/DialogAturUlangSandi';
import { jalurAdminSekolah, jalurSandiAdminSekolah, pesanServer } from 'src/apps/pengguna/kontrakPengguna';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import axiosInstance from 'src/utils/axiosInstance';

const pesanGalatDaftar = (error) => pesanServer(error) || (error?.response?.status === 404
  ? 'Daftar akun admin belum tersedia di server.'
  : 'Gagal memuat akun admin. Tutup dialog lalu coba lagi.');

/** Atur ulang sandi salah satu admin satu sekolah. Daftar admin diambil saat dialog dibuka, satu permintaan per sekolah. */
const DialogSandiAdminSekolah = ({ sekolah, onTutup, onBerhasil }) => {
  const sekolahId = sekolah?.id ?? null;
  const [pilihan, setPilihan] = useState({ sekolahId, userId: '' });

  const { data: daftar, isLoading, isError, error } = useQuery({
    queryKey: ['adminSekolahAkun', sekolahId],
    queryFn: async () => (await axiosInstance.get(jalurAdminSekolah(sekolahId))).data?.data ?? [],
    enabled: sekolahId !== null,
    gcTime: 0,
    retry: false,
  });

  if (pilihan.sekolahId !== sekolahId) setPilihan({ sekolahId, userId: '' });

  const akun = sekolah && Array.isArray(daftar) ? daftar : [];
  const terpilih = akun.length === 1 ? akun[0] : akun.find((a) => a.user_id === pilihan.userId) ?? null;

  return (
    <DialogAturUlangSandi
      terbuka={Boolean(sekolah)}
      sasaran={terpilih ? { userId: terpilih.user_id, name: terpilih.name, email: terpilih.email } : null}
      jalur={terpilih ? jalurSandiAdminSekolah(sekolahId, terpilih.user_id) : null}
      onTutup={onTutup}
      onBerhasil={onBerhasil}
    >
      <Typography variant="subtitle2" sx={{ mb: 1 }}>{sekolah?.nama}</Typography>
      {isLoading && <Box sx={{ display: 'flex', justifyContent: 'center', my: 2 }}><CircularProgress size={24} /></Box>}
      {isError && <Alert severity="error" sx={{ mb: 1 }}>{pesanGalatDaftar(error)}</Alert>}
      {Array.isArray(daftar) && daftar.length === 0 && (
        <Alert severity="info" sx={{ mb: 1 }}>Sekolah ini belum punya akun admin.</Alert>
      )}
      {akun.length > 1 && (
        <Box sx={{ mb: 1 }}>
          <CustomFormLabel htmlFor="pilih-admin-sekolah" sx={{ mt: 0 }}>Akun Admin</CustomFormLabel>
          <CustomSelect
            id="pilih-admin-sekolah"
            value={pilihan.userId}
            onChange={(e) => setPilihan({ sekolahId, userId: e.target.value })}
            fullWidth
          >
            {akun.map((a) => (
              <MenuItem key={a.user_id} value={a.user_id}>
                {a.name} ({a.email})
                {a.aktif === false && <Chip label="Nonaktif" size="small" sx={{ ml: 1 }} />}
              </MenuItem>
            ))}
          </CustomSelect>
        </Box>
      )}
      {terpilih?.aktif === false && (
        <Alert severity="info" sx={{ mb: 1 }}>Akun ini sedang nonaktif.</Alert>
      )}
    </DialogAturUlangSandi>
  );
};

DialogSandiAdminSekolah.propTypes = {
  sekolah: PropTypes.shape({ id: PropTypes.number, nama: PropTypes.string }),
  onTutup: PropTypes.func.isRequired,
  onBerhasil: PropTypes.func.isRequired,
};

export default DialogSandiAdminSekolah;
