import PropTypes from 'prop-types';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from '@mui/material';
import ParentCard from 'src/components/shared/ParentCard';
import axiosInstance from 'src/utils/axiosInstance';
import { PESAN_LAYANAN_BELUM_TERSEDIA } from 'src/utils/hasilTidakPasti';
import { LABEL_BIDANG } from '../identitasSekolah';
import {
  PESAN_MUAT_POTRET,
  ambilPotretSemester,
  kunciKueriPotret,
  labelSemester,
} from '../potretSemester';

const muatPotret = () => ambilPotretSemester(axiosInstance);

const nilaiTandaTangan = (butir) => {
  if (butir.aktif) {
    return (
      <Typography variant="body2" color="textSecondary">
        Memakai identitas sekolah saat ini (nama dan NIP pada formulir di atas).
      </Typography>
    );
  }
  if (!butir.potret) {
    return (
      <Typography variant="body2" color="textSecondary">
        Belum ada; kolom tanda tangan dikosongkan di rekap
      </Typography>
    );
  }
  return ['kepala_sekolah', 'nip_kepala_sekolah'].map((bidang) => (
    <Box key={bidang} sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1 }}>
      <Typography variant="body2" color="textSecondary">{`${LABEL_BIDANG[bidang]}:`}</Typography>
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>
        {butir.potret[bidang] || 'Dikosongkan'}
      </Typography>
    </Box>
  ));
};

/** Kartu mandiri: kueri dan mutasinya terpisah dari formulir identitas dan logo. */
const KartuPotretSemester = ({ userId }) => {
  const { data, isError, error, isFetching, refetch } = useQuery({
    queryKey: kunciKueriPotret(userId),
    queryFn: muatPotret,
    refetchOnMount: 'always',
    // Satu kali muat berarti satu permintaan; pengulangan lewat tombol.
    retry: false,
  });

  const tombolCobaLagi = (
    <Button color="inherit" size="small" disabled={isFetching} onClick={() => refetch()}>Coba Lagi</Button>
  );

  let isi;
  if (data?.belumTersedia) {
    isi = <Alert severity="info">{PESAN_LAYANAN_BELUM_TERSEDIA}</Alert>;
  } else if (data) {
    isi = (
      <>
        {isError ? (
          <Alert severity="warning" action={tombolCobaLagi} sx={{ mb: 2 }}>
            Daftar belum dapat diperbarui; yang tampil adalah data terakhir.
          </Alert>
        ) : null}
        {data.daftar.length === 0 ? (
          <Typography variant="body2" color="textSecondary">Belum ada semester.</Typography>
        ) : (
          <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {data.daftar.map((butir) => (
              <Box
                component="li"
                key={butir.semester_ajaran_id}
                sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}
              >
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={1.5}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.5 }}>
                      <Typography variant="subtitle1" component="h3" fontWeight={600}>{labelSemester(butir)}</Typography>
                      {butir.aktif ? <Chip size="small" color="success" label="Aktif" /> : null}
                    </Stack>
                    {nilaiTandaTangan(butir)}
                  </Box>
                </Stack>
              </Box>
            ))}
          </Stack>
        )}
      </>
    );
  } else if (isError) {
    isi = <Alert severity="error" action={tombolCobaLagi}>{error?.pesanPengguna || PESAN_MUAT_POTRET}</Alert>;
  } else {
    isi = (
      <Box display="flex" justifyContent="center">
        <CircularProgress aria-label="Memuat daftar semester" />
      </Box>
    );
  }

  return (
    <ParentCard title="Tanda tangan rekap per semester">
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        Nama dan NIP kepala sekolah pada tanda tangan rekap semester yang sudah berlalu.
      </Typography>
      {isi}
    </ParentCard>
  );
};

KartuPotretSemester.propTypes = {
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
};

export default KartuPotretSemester;
