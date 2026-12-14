// Blok "Pengumuman sekolah" di dasbor admin (hal 7.4 / 10). Tanpa prop: dipasang di kolom kanan dasbor.
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Box, Button, ButtonBase, Skeleton, Typography, useTheme } from '@mui/material';
import { IconVolume } from '@tabler/icons-react';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { CATATAN_PENYEBARAN, PESAN_BELUM_TERSEDIA, keteranganStatus, petaGalat } from './aturan.js';
import { JUMLAH_TERBARU, opsiDaftar, selangDaftar } from './api.js';
import useDialogPengumuman from './useDialogPengumuman.jsx';
import { IkonStatus } from './Penanda.jsx';
import { AREA_SENTUH } from './gaya.js';
import Kartu from '../dasbor/umum/Kartu.jsx';
import Kosong from '../dasbor/umum/Kosong.jsx';
import { PONSEL } from '../dasbor/umum/layar.js';
import { RUTE_PENGUMUMAN } from '../../../theme/admin/rute.js';

// Sejajar judul di kolom 372 px (hal 10): tombol sedikit masuk ke ruang tepi kanan, seperti di gambar. Bila tetap tidak
// muat (kolom lebih sempit), tombol turun; judul tidak dipotong.
const TOMBOL_BUAT = Object.freeze({ ...AREA_SENTUH, px: 1, mr: -1, whiteSpace: 'nowrap', [PONSEL]: { mr: 0 } });

const KartuPengumuman = () => {
  const theme = useTheme();
  const w = theme.admin.warna;
  const zona = useSchoolTimezone();
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const { mengirimSejak, bukaBuat, bukaRincian, dialog } = useDialogPengumuman();

  const daftar = useQuery({
    ...opsiDaftar(axiosInstance, { userId, sekolahId }),
    refetchInterval: (kueri) => selangDaftar(kueri.state.error, kueri.state.data, mengirimSejak),
  });
  const galat = daftar.isError ? petaGalat(daftar.error) : null;
  const belumTersedia = Boolean(galat?.belumTersedia);
  const tertutup = Boolean(galat) && (belumTersedia || galat.status === 403);
  // Data lama tetap tampil bila penyegaran gagal, kecuali endpoint tidak ada atau aksesnya dicabut.
  const butir = tertutup ? null : daftar.data?.slice(0, JUMLAH_TERBARU);

  let isi;
  if (butir) {
    isi = butir.length === 0 ? (
      <Kosong ikon={IconVolume} judul="Belum ada pengumuman" keterangan="Kirim pengumuman pertama ke wali murid, murid, dan guru." ringkas />
    ) : (
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {butir.map((p, i) => (
          // CSS global membulatkan setiap .MuiBox-root: tanpa borderRadius 0 garis pemisah ikut melengkung.
          <Box component="li" key={p.id} sx={{ borderTop: i ? `1px solid ${w.garis}` : 0, borderRadius: 0 }}>
            <ButtonBase
              onClick={() => bukaRincian(p)}
              aria-haspopup="dialog"
              sx={{
                display: 'block', width: '100%', textAlign: 'left', py: 1.5, borderRadius: '6px', fontFamily: 'inherit',
                overflowWrap: 'anywhere', '&:hover': { backgroundColor: w.kabut },
              }}
            >
              <Typography variant="subtitle2" component="span" sx={{ display: 'block' }}>{p.judul}</Typography>
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                <IkonStatus status={p.status} />
                <Typography variant="body2" component="span" color="textSecondary">{keteranganStatus(p, zona)}</Typography>
              </Box>
            </ButtonBase>
          </Box>
        ))}
      </Box>
    );
  } else if (belumTersedia) {
    isi = <Typography variant="body2" color="textSecondary" sx={{ py: 2 }}>{PESAN_BELUM_TERSEDIA}</Typography>;
  } else if (galat) {
    isi = (
      <Box role="alert" sx={{ py: 1.5 }}>
        <Typography variant="body2" color="textSecondary">{galat.pesan}</Typography>
        <Button size="small" variant="text" onClick={() => daftar.refetch()} sx={{ ...AREA_SENTUH, mt: 0.5 }}>Coba lagi</Button>
      </Box>
    );
  } else {
    isi = (
      <Box role="status" aria-busy="true" aria-label="Memuat pengumuman" sx={{ py: 0.5 }}>
        {[0, 1, 2].map((n) => (
          <Box key={n} sx={{ py: 1 }}>
            <Skeleton variant="text" width="70%" animation={theme.admin.kurangiGerak ? false : 'pulse'} />
            <Skeleton variant="text" width="90%" animation={theme.admin.kurangiGerak ? false : 'pulse'} />
          </Box>
        ))}
      </Box>
    );
  }

  return (
    <Kartu
      judul="Pengumuman sekolah"
      idJudul="pgm-judul-kartu"
      kecil
      aksi={(
        <Button
          variant="outlined"
          color="primary"
          size="small"
          aria-haspopup="dialog"
          disabled={tertutup || (daftar.isPending && !butir)}
          onClick={bukaBuat}
          sx={TOMBOL_BUAT}
        >
          Buat pengumuman
        </Button>
      )}
    >
      {isi}

      {/* Blok kosong sudah menyebut penerimanya. */}
      {butir?.length !== 0 && (
        <Typography variant="body2" component="p" color="textSecondary" sx={{ borderTop: `1px solid ${w.garis}`, pt: 1.5, mt: 0.5 }}>
          {CATATAN_PENYEBARAN}
        </Typography>
      )}

      {butir?.length > 0 && (
        <Button
          component={Link}
          to={RUTE_PENGUMUMAN}
          variant="text"
          color="primary"
          size="small"
          aria-label="Lihat semua pengumuman"
          sx={{ ...AREA_SENTUH, ml: -1, mt: 0.5 }}
        >
          Lihat semua
        </Button>
      )}

      {dialog}
    </Kartu>
  );
};

export default KartuPengumuman;
