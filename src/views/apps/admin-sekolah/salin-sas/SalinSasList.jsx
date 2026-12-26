import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Tab, Tabs, Typography } from '@mui/material';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import DialogKeputusan from 'src/apps/admin-sekolah/salin-sas/DialogKeputusan';
import SalinSasTable from 'src/apps/admin-sekolah/salin-sas/List/SalinSasTable';
import useKeputusanSalinSas from 'src/apps/admin-sekolah/salin-sas/useKeputusanSalinSas';
import { ambilDaftar, KUNCI_SALIN_SAS, SARINGAN, uraiGalatDaftar } from 'src/apps/admin-sekolah/salin-sas/salinSas';
import usePesanAlert from 'src/hooks/usePesanAlert';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';

const JUDUL = 'Salin nilai SAS';
const KOSONG = {
  MENUNGGU: 'Tidak ada permintaan yang menunggu',
  DISETUJUI: 'Belum ada permintaan yang disetujui',
  DITOLAK: 'Belum ada permintaan yang ditolak',
  SEMUA: 'Belum ada permintaan salin nilai SAS',
};

// 4xx pasti berulang hasilnya, jadi hanya jaringan dan 5xx yang dicoba lagi sendiri.
const ulangDaftar = (gagal, galat) => (!galat?.response || galat.response.status >= 500) && gagal < 2;

export const IsiSalinSas = ({ userId }) => {
  const timeZone = useSchoolTimezone();
  const [status, setStatus] = useState('MENUNGGU');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [success, setSuccess, kunciSukses] = usePesanAlert();
  const [error, setError, kunciError] = usePesanAlert();

  const daftar = useQuery({
    queryKey: [KUNCI_SALIN_SAS, userId, status, page, rowsPerPage],
    queryFn: ({ signal }) => ambilDaftar(axiosInstance, { status, page, rowsPerPage }, signal),
    enabled: Boolean(userId),
    // Menjaga jumlah menunggu dan paginasi selama memuat; tidak pernah lintas akun.
    placeholderData: (lama, kueriLama) => (kueriLama?.queryKey[1] === userId ? lama : undefined),
    retry: ulangDaftar,
  });

  const keputusan = useKeputusanSalinSas({
    onBerhasil: (pesan) => { setError(''); setSuccess(pesan); },
    onGagal: (pesan) => { setSuccess(''); setError(pesan); },
  });

  // Sesudah keputusan, halaman terakhir bisa habis: mundur ke halaman terakhir yang masih ada.
  if (daftar.data && !daftar.isPlaceholderData && page > 0 && page * rowsPerPage >= daftar.data.total) {
    setPage(Math.max(0, Math.ceil(daftar.data.total / rowsPerPage) - 1));
  }

  const galat = daftar.isError ? uraiGalatDaftar(daftar.error) : null;
  const data = galat ? undefined : daftar.data;
  // Baris dari saringan atau halaman lain tidak pernah ditampilkan.
  const belumSesuai = !data || daftar.isPlaceholderData;

  const isiDaftar = () => {
    if (galat) {
      return (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => daftar.refetch()}>Coba lagi</Button>}>
          {galat.pesan}
        </Alert>
      );
    }
    return (
      <SalinSasTable
        daftar={belumSesuai ? [] : data.list}
        total={data?.total ?? 0}
        page={data ? page : 0}
        rowsPerPage={rowsPerPage}
        onPageChange={(_e, baru) => setPage(baru)}
        onRowsPerPageChange={(e) => {
          setRowsPerPage(parseInt(e.target.value, 10));
          setPage(0);
        }}
        onSetujui={(butir) => keputusan.buka('setujui', butir)}
        onTolak={(butir) => keputusan.buka('tolak', butir)}
        timeZone={timeZone}
        isLoading={belumSesuai}
        kosong={KOSONG[status]}
      />
    );
  };

  const isi = () => {
    if (galat?.keterangan) return <Alert severity="info">{galat.pesan}</Alert>;
    return (
      <>
        <Tabs
          value={status}
          onChange={(_e, baru) => { setStatus(baru); setPage(0); }}
          variant="scrollable"
          allowScrollButtonsMobile
          aria-label="Saring menurut status"
          sx={{ mb: 2 }}
        >
          {SARINGAN.map((s) => (
            <Tab
              key={s.nilai}
              value={s.nilai}
              label={s.nilai === 'MENUNGGU' && data ? `${s.label} (${data.menunggu})` : s.label}
            />
          ))}
        </Tabs>
        {isiDaftar()}
      </>
    );
  };

  return (
    <ParentCard title={JUDUL}>
      <Alerts key={`${kunciError}-${kunciSukses}`} error={error} success={success} />
      <Box sx={{ mb: 2 }}>
        <Typography variant="body2" color="text.secondary">
          Permintaan guru baru untuk menyalin nilai SAS dari kelas LAD guru lama ke kelasnya.
        </Typography>
      </Box>
      {isi()}
      {keputusan.target && (
        <DialogKeputusan
          target={keputusan.target}
          alasan={keputusan.alasan}
          setAlasan={keputusan.setAlasan}
          galat={keputusan.galat}
          sisaTunggu={keputusan.sisaTunggu}
          sibuk={keputusan.sibuk}
          onKirim={keputusan.kirim}
          onTutup={keputusan.tutup}
        />
      )}
    </ParentCard>
  );
};

IsiSalinSas.propTypes = { userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]) };

const SalinSasList = () => {
  const userId = useSelector((state) => state.user?.userId) ?? null;
  return (
    <PageContainer title={JUDUL} description="Persetujuan salin nilai SAS kelas LAD">
      {/* `key` akun: saringan, halaman, pesan, dan dialog tidak terbawa saat akun berganti. */}
      <IsiSalinSas key={userId} userId={userId} />
    </PageContainer>
  );
};

export default SalinSasList;
