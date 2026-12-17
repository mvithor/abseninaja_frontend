// Portal Presensi Pegawai: "Riwayat". Satu panggilan GET /riwayat per bulan; berpindah bulan memakai cache.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Box, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import axiosInstance from 'src/utils/axiosInstance';
import useLogout from 'src/hooks/useLogout';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { opsiRiwayatSaya } from 'src/apps/presensi-pegawai/kueriPresensi';
import { PESAN_FITUR_MATI } from 'src/apps/presensi-pegawai/aturanPresensi';
import { keteranganPresensiMulai } from 'src/apps/presensi-pegawai/presensiMulai';
import KartuPresensi from 'src/apps/presensi-pegawai/KartuPresensi';
import CatatanPemantauan from 'src/apps/presensi-pegawai/CatatanPemantauan';
import DaftarRiwayat from 'src/apps/presensi-pegawai/DaftarRiwayat';
import PemilihBulan from 'src/apps/presensi-pegawai/PemilihBulan';
import { PanelGalat, PanelMemuat } from 'src/apps/presensi-pegawai/PanelKeadaan';

const RiwayatPresensi = () => {
  const userId = useSelector((state) => state.user.userId);
  const zonaToken = useSchoolTimezone();
  const keluar = useLogout();
  const bulanIni = hariIniDiZona(zonaToken).slice(0, 7);
  const [bulan, setBulan] = useState(bulanIni);
  const kueri = useQuery(opsiRiwayatSaya(axiosInstance, userId, bulan));
  const zona = kueri.data?.zona || zonaToken;
  const sebelumDicatat = keteranganPresensiMulai(kueri.data?.presensi_mulai, `${bulan}-01`);

  let isi;
  if (kueri.isPending) {
    isi = <PanelMemuat teks="Memuat riwayat..." />;
  } else if (kueri.isError) {
    isi = (
      <PanelGalat
        galat={kueri.error}
        judulFiturMati={PESAN_FITUR_MATI}
        onUlang={() => kueri.refetch()}
        mengulang={kueri.isFetching}
        onMasukUlang={keluar}
      />
    );
  } else if (kueri.data.daftar.length === 0) {
    isi = (
      <KartuPresensi component="div" role="status">
        <Typography variant="body2" color="text.secondary">{sebelumDicatat ?? 'Belum ada catatan presensi pada bulan ini.'}</Typography>
      </KartuPresensi>
    );
  } else {
    isi = <DaftarRiwayat daftar={kueri.data.daftar} zona={zona} tampilkanAlasanKoreksi />;
  }

  return (
    <PageContainer title="Riwayat Presensi" description="Riwayat presensi pegawai per bulan">
      <Box sx={{ maxWidth: 560, mx: 'auto', display: 'grid', gap: 2 }}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>Riwayat</Typography>
          <CatatanPemantauan sx={{ mt: 1 }} />
          {sebelumDicatat && kueri.data.daftar.length > 0 && <CatatanPemantauan teks={sebelumDicatat} sx={{ mt: 1 }} />}
        </Box>
        <PemilihBulan bulan={bulan} bulanMaks={bulanIni} onUbah={setBulan} />
        <Box aria-busy={kueri.isFetching}>{isi}</Box>
      </Box>
    </PageContainer>
  );
};

export default RiwayatPresensi;
