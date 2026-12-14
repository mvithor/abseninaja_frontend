// Blok "Pengumuman sekolah" di dasbor admin (hal 7.4 / 10). Tanpa prop: dipasang di kolom kanan dasbor.
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Box, Button, ButtonBase, Skeleton, Typography, useTheme } from '@mui/material';
import { IconVolume } from '@tabler/icons-react';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { PESAN_BELUM_TERSEDIA, buatPenyimpanKunciKirim, formatWaktu, judulTerbuat, keteranganStatus, petaGalat } from './aturan.js';
import { JUMLAH_TERBARU, opsiDaftar, selangMengirim } from './api.js';
import { ambilGenerasiSesi } from '../../../utils/cacheSesi.js';
import { simpananKunci } from './simpananKunci.js';
import DialogBuatPengumuman from './DialogBuatPengumuman.jsx';
import DialogRincianPengumuman from './DialogRincianPengumuman.jsx';
import { IkonStatus } from './Penanda.jsx';
import { AREA_SENTUH } from './gaya.js';
import Kartu from '../dasbor/umum/Kartu.jsx';
import Kosong from '../dasbor/umum/Kosong.jsx';
import { useToast } from '../dasbor/umum/konteksToast.js';
import { PONSEL } from '../dasbor/umum/layar.js';

export const CATATAN_PENYEBARAN = 'Pengumuman disebar ke aplikasi wali murid, murid, dan guru.';

// Sejajar judul di kolom 372 px (hal 10): tombol sedikit masuk ke ruang tepi kanan, seperti di gambar. Bila tetap tidak
// muat (kolom lebih sempit), tombol turun; judul tidak dipotong.
const TOMBOL_BUAT = Object.freeze({ ...AREA_SENTUH, px: 1, mr: -1, whiteSpace: 'nowrap', [PONSEL]: { mr: 0 } });

// Hidup selama sesi masuk (bukan selama kartu terpasang) dan bertahan melewati muat ulang: sesudah hasil belum pasti,
// mengirim isian yang sama tetap memakai Idempotency-Key yang sama.
let kunciSesi = null;
const penyimpanSesi = (userId, sekolahId) => {
  const pemilik = `${ambilGenerasiSesi()}:${userId}:${sekolahId}`;
  if (kunciSesi?.pemilik !== pemilik) {
    kunciSesi = { pemilik, simpan: buatPenyimpanKunciKirim(undefined, simpananKunci(userId, sekolahId)) };
  }
  return kunciSesi.simpan;
};

const KartuPengumuman = () => {
  const theme = useTheme();
  const w = theme.admin.warna;
  const zona = useSchoolTimezone();
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const penyimpanKunci = penyimpanSesi(userId, sekolahId);
  const mengirimSejak = useRef(null);
  const [buat, setBuat] = useState({ buka: false, urut: 0 });
  const [rincian, setRincian] = useState({ buka: false, id: null, cakupan: '', urut: 0 });
  const toast = useToast();

  const daftar = useQuery({
    ...opsiDaftar(axiosInstance),
    refetchInterval: (kueri) => selangMengirim(kueri.state.data, mengirimSejak),
  });
  const galat = daftar.isError ? petaGalat(daftar.error) : null;
  const belumTersedia = Boolean(galat?.belumTersedia);
  // Data lama tetap tampil bila penyegaran gagal, kecuali endpoint memang tidak ada.
  const butir = belumTersedia ? null : daftar.data?.slice(0, JUMLAH_TERBARU);

  const berhasilKirim = (badan, data) => {
    setBuat((lama) => ({ ...lama, buka: false }));
    mengirimSejak.current = null;
    const judul = judulTerbuat(data?.status, Boolean(badan.jadwal_kirim_at));
    toast({
      judul,
      teks: judul === 'Pengumuman dijadwalkan' && badan.jadwal_kirim_at
        ? `${badan.judul}. Dikirim ${formatWaktu(badan.jadwal_kirim_at, zona)}.` : badan.judul,
    });
  };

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
              onClick={() => setRincian((lama) => ({ buka: true, id: p.id, cakupan: p.cakupan, urut: lama.urut + 1 }))}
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
          disabled={belumTersedia || (daftar.isPending && !butir)}
          onClick={() => setBuat((lama) => ({ buka: true, urut: lama.urut + 1 }))}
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

      {buat.urut > 0 && (
        <DialogBuatPengumuman
          key={`buat-${buat.urut}`}
          open={buat.buka}
          onClose={() => setBuat((lama) => ({ ...lama, buka: false }))}
          penyimpanKunci={penyimpanKunci}
          onBerhasil={berhasilKirim}
        />
      )}
      {rincian.urut > 0 && (
        <DialogRincianPengumuman
          key={`rinci-${rincian.urut}`}
          id={rincian.id}
          cakupanAwal={rincian.cakupan}
          open={rincian.buka}
          onClose={() => setRincian((lama) => ({ ...lama, buka: false }))}
        />
      )}
    </Kartu>
  );
};

export default KartuPengumuman;
