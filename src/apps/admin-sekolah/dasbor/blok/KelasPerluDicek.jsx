// Blok 7 (hal 10): delapan kelas dengan murid tidak hadir terbanyak.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Typography } from '@mui/material';
import { IconArrowRight, IconLayoutGrid } from '@tabler/icons-react';
import { adalahTanpaSemesterAktif } from '../../../../utils/semesterKosong.js';
import { KELAS_DI_KARTU, delapanTeratas, tandaiTanpaData } from '../sumber/peta.js';
import { kueriPeta, kueriRingkasan, useHariSekolah } from '../kueri.js';
import Kartu, { IsiKueri } from '../umum/Kartu.jsx';
import Kosong from '../umum/Kosong.jsx';
import useKeadaan from '../useKeadaan.js';
import { AKSI_KARTU } from '../umum/layar.js';
import PetaPanas, { LegendaPeta } from './PetaPanas.jsx';
import DialogSemuaKelas from './DialogSemuaKelas.jsx';

const TANPA_KELAS = (
  <Kosong ikon={IconLayoutGrid} judul="Belum ada kelas" keterangan="Kelas dengan murid tidak hadir terbanyak akan muncul di sini." ringkas />
);
const TANPA_ABSENSI = (
  <Kosong ikon={IconLayoutGrid} judul="Belum ada data kehadiran" keterangan="Kelas dengan murid tidak hadir terbanyak muncul setelah absensi pertama." ringkas />
);

// Kartu mengisi sisa tinggi kolomnya. Judul dan keterangan tetap di atas, legenda di kaki, sisanya milik peta;
// keadaan tanpa data berada di tengah, dan kerangka muat memenuhi ruangnya.
const KARTU_REGANG = Object.freeze({ flexGrow: 1, display: 'flex', flexDirection: 'column' });
const ISI_REGANG = Object.freeze({
  flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', borderRadius: 0,
  '& > .MuiSkeleton-root': { flexGrow: 1 },
});

const KelasPerluDicek = () => {
  const hariIni = useHariSekolah();
  const kueri = useQuery(kueriPeta(hariIni));
  // Kunci yang sama dengan blok ringkasan: tidak ada permintaan tambahan.
  const { data: ringkasan } = useQuery(kueriRingkasan(hariIni));
  const [semua, setSemua] = useState(false);
  const hariSama = !kueri.data?.tanggal || kueri.data.tanggal === hariIni;
  const keadaan = useKeadaan();
  const blokKosong = ({ hari, kelas }) => {
    if (kelas.length === 0) return TANPA_KELAS;
    return hari.length === 0 || keadaan.baru || keadaan.awal ? TANPA_ABSENSI : null;
  };
  const terisi = hariSama && Array.isArray(kueri.data?.kelas);
  const adaKelas = Boolean(terisi && !blokKosong(kueri.data));
  // Di blok kosong tidak ada tombol: tidak ada daftar kelas yang bisa dibuka.
  const tanpaAksi = (terisi && !adaKelas) || (keadaan.baru && adalahTanpaSemesterAktif(kueri.error));

  return (
    <Kartu
      judul="Kelas yang perlu dicek"
      idJudul="judul-peta"
      kecil
      sx={KARTU_REGANG}
      aksi={tanpaAksi ? null : (
        <Button variant="text" size="small" sx={AKSI_KARTU} aria-haspopup="dialog" disabled={!adaKelas} endIcon={<IconArrowRight size={16} />} onClick={() => setSemua(true)}>
          Semua kelas
        </Button>
      )}
    >
      <Box sx={ISI_REGANG}>
        <IsiKueri kueri={kueri} tinggi={300} hariIni={hariIni} tanpaSemester={keadaan.baru ? TANPA_KELAS : undefined}>
          {({ hari, kelas: semuaKelas }) => {
            const kelas = tandaiTanpaData(semuaKelas, ringkasan);
            const kosong = blokKosong({ hari, kelas });
            if (kosong) return kosong;
            const teratas = delapanTeratas(kelas);
            return (
              <>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  {kelas.length > KELAS_DI_KARTU ? `${teratas.length} dari ${kelas.length} kelas` : `${kelas.length} kelas`}
                  {` dengan murid tidak hadir terbanyak dalam ${hari.length} hari. Angka: murid tidak hadir.`}
                </Typography>
                <PetaPanas hari={hari} kelas={teratas} hariIni={hariIni} judul="Murid tidak hadir per kelas per hari" regang />
                <Box sx={{ mt: 'auto', borderRadius: 0 }}><LegendaPeta /></Box>
                {semua && <DialogSemuaKelas hari={hari} kelas={kelas} hariIni={hariIni} onTutup={() => setSemua(false)} />}
              </>
            );
          }}
        </IsiKueri>
      </Box>
    </Kartu>
  );
};

export default KelasPerluDicek;
