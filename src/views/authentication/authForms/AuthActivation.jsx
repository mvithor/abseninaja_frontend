import { useCallback, useState } from 'react';
import { Alert, Button, Typography } from '@mui/material';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import useMetaHalaman from 'src/utils/useMetaHalaman';
import {
  META_AKTIVASI,
  OPSI_META_AKTIVASI,
  PESAN_GALAT_TAUTAN_AKTIVASI,
  adalahTokenAktivasiValid,
  infoSuksesAktivasi,
} from './aktivasi';
import FormAktivasi from './FormAktivasi';

// Induk hanya memegang `berhasil` (boolean). Formulir, kueri validasi, isian sandi, dan mutasi hidup di `FormAktivasi` dan
// ikut lepas saat sukses: layar sukses tidak membuat pengamat berkunci token di cache TanStack.
const AuthActivation = ({ title, subtext }) => {
  const { token } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tokenValid = adalahTokenAktivasiValid(token);
  const infoSukses = infoSuksesAktivasi(pathname);
  const [berhasil, setBerhasil] = useState(false);
  const tandaiBerhasil = useCallback(() => setBerhasil(true), []);

  // Tautan memuat token: tanpa Referer dan tanpa indeks selama halaman aktif.
  useMetaHalaman(META_AKTIVASI, OPSI_META_AKTIVASI);

  if (berhasil) {
    return (
      <>
        <Typography fontWeight={700} variant="h4" mb={2}>{title}</Typography>
        <Alert severity="success" sx={{ mb: 2 }}>
          {infoSukses.pesan}
        </Alert>
        {infoSukses.tampilkanTombolWeb && (
          <Button
            variant="outlined"
            onClick={() => navigate('/login')}
          >
            Masuk ke web
          </Button>
        )}
      </>
    );
  }

  if (!tokenValid) {
    return (
      <>
        <Typography fontWeight={700} variant="h4" mb={2}>{title}</Typography>
        <Alert severity="error" role="alert">{PESAN_GALAT_TAUTAN_AKTIVASI}</Alert>
      </>
    );
  }

  return (
    <FormAktivasi token={token} tokenValid={tokenValid} title={title} subtext={subtext} onBerhasil={tandaiBerhasil} />
  );
};

export default AuthActivation;
