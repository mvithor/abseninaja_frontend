// Blok 7 (hal 10): delapan kelas dengan murid tidak hadir terbanyak.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Typography } from '@mui/material';
import { IconArrowRight } from '@tabler/icons-react';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { tanggalDiZona } from '../aturan/waktu.js';
import { KELAS_DI_KARTU, delapanTeratas } from '../sumber/peta.js';
import { kueriPeta } from '../kueri.js';
import Kartu, { IsiKueri, Keterangan } from '../umum/Kartu.jsx';
import { AKSI_KARTU, useSekarang } from '../umum/layar.js';
import PetaPanas, { LegendaPeta } from './PetaPanas.jsx';
import DialogSemuaKelas from './DialogSemuaKelas.jsx';

const KelasPerluDicek = () => {
  const zona = useSchoolTimezone();
  const hariIni = tanggalDiZona(zona, useSekarang());
  const kueri = useQuery(kueriPeta());
  const [semua, setSemua] = useState(false);
  const adaKelas = Boolean(kueri.data?.kelas?.length && kueri.data?.hari?.length);

  return (
    <Kartu
      judul="Kelas yang perlu dicek"
      idJudul="judul-peta"
      kecil
      aksi={(
        <Button variant="text" size="small" sx={AKSI_KARTU} aria-haspopup="dialog" disabled={!adaKelas} endIcon={<IconArrowRight size={16} />} onClick={() => setSemua(true)}>
          Semua kelas
        </Button>
      )}
    >
      <IsiKueri kueri={kueri} tinggi={300}>
        {({ hari, kelas }) => {
          if (kelas.length === 0) return <Keterangan>Belum ada kelas pada tahun ajaran aktif.</Keterangan>;
          if (hari.length === 0) return <Keterangan>Belum ada hari sekolah yang tercatat.</Keterangan>;
          const teratas = delapanTeratas(kelas);
          return (
            <>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                {kelas.length > KELAS_DI_KARTU ? `${teratas.length} dari ${kelas.length} kelas` : `${kelas.length} kelas`}
                {` dengan murid tidak hadir terbanyak dalam ${hari.length} hari. Angka: murid tidak hadir.`}
              </Typography>
              <PetaPanas hari={hari} kelas={teratas} hariIni={hariIni} judul="Murid tidak hadir per kelas per hari" />
              <LegendaPeta />
              {semua && <DialogSemuaKelas hari={hari} kelas={kelas} hariIni={hariIni} onTutup={() => setSemua(false)} />}
            </>
          );
        }}
      </IsiKueri>
    </Kartu>
  );
};

export default KelasPerluDicek;
