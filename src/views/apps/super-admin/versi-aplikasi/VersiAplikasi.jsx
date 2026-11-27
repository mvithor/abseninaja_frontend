import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Alert, Button, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import TungguPotretFormEdit from 'src/components/berkas/TungguPotretFormEdit';
import usePotretFormEdit from 'src/components/berkas/usePotretFormEdit';
import { kunciSimpanEdit } from 'src/components/berkas/potretFormEdit';
import axiosInstance from 'src/utils/axiosInstance';
import KartuVersiPlatform from 'src/apps/super-admin/versi-aplikasi/KartuVersiPlatform';
import { DAFTAR_PLATFORM } from 'src/apps/super-admin/versi-aplikasi/aturanVersiAplikasi';
import { SX_PERINGATAN } from 'src/apps/super-admin/versi-aplikasi/gayaPeringatan';
import {
  ambilVersiAplikasi,
  kunciKueriVersi,
  ulangiMuatVersi,
} from 'src/apps/super-admin/versi-aplikasi/permintaanVersiAplikasi';

const muatVersi = () => ambilVersiAplikasi(axiosInstance);

/** Formulir hanya dibuat dari data segar yang utuh; selama belum ada, yang tampil status muat dan tombol coba lagi. */
const HalamanVersi = ({ userId }) => {
  const { potret, status, galat, cobaLagi } = usePotretFormEdit({
    id: userId ?? 'sesi',
    queryKey: kunciKueriVersi(userId),
    queryFn: muatVersi,
    mutationKey: kunciSimpanEdit('versi-aplikasi', userId),
    retry: ulangiMuatVersi,
  });

  return (
    <PageContainer title="Versi Aplikasi" description="Versi aplikasi mobile per platform">
      <ParentCard title="Versi Aplikasi">
        {potret ? (
          <>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 3 }}>
              Tiap platform disimpan sendiri. Kode build minimum memaksa aplikasi di bawah nilai itu untuk diperbarui,
              sehingga salah isi dapat membuat semua pengguna di platform tersebut tidak dapat memakai aplikasi.
            </Typography>
            {galat ? (
              <Alert
                severity="warning"
                sx={{ mb: 3, ...SX_PERINGATAN }}
                action={<Button color="inherit" size="small" onClick={cobaLagi}>Coba Lagi</Button>}
              >
                {`Data terbaru gagal dimuat. ${galat.pesanPengguna ? `${galat.pesanPengguna} ` : ''}`
                  + 'Nilai tersimpan di bawah mungkin sudah usang.'}
              </Alert>
            ) : null}
            <Grid container spacing={4}>
              {DAFTAR_PLATFORM.map((platform) => (
                <Grid key={platform} size={{ xs: 12, lg: 6 }}>
                  <KartuVersiPlatform
                    key={`${platform}-${potret.versi}`}
                    platform={platform}
                    userId={userId}
                    awal={potret.data[platform]}
                  />
                </Grid>
              ))}
            </Grid>
          </>
        ) : (
          <TungguPotretFormEdit status={status} galat={galat} onCobaLagi={cobaLagi} />
        )}
      </ParentCard>
    </PageContainer>
  );
};

HalamanVersi.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

const VersiAplikasi = () => {
  const userId = useSelector((state) => state.user.userId);
  // Akun berganti tanpa muat ulang halaman: seluruh keadaan halaman dibuang.
  return <HalamanVersi key={userId} userId={userId} />;
};

export default VersiAplikasi;
