import { useCallback, useEffect, useMemo, useState } from 'react';
import { Box, Button, MenuItem, Stack, TextField } from '@mui/material';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import Alerts from 'src/components/alerts/Alerts';
import SearchButton from 'src/components/button-group/SearchButton';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import MuridTidakDiSekolahTable from 'src/apps/admin-sekolah/data-siswa/Nonaktif/MuridTidakDiSekolahTable';
import DialogAktifkanMurid from 'src/apps/admin-sekolah/data-siswa/Nonaktif/DialogAktifkanMurid';
import {
  OPSI_MUTASI_AKTIFKAN_MURID,
  STATUS_FILTER_MURID,
  bacaDaftarMuridTidakDiSekolah,
  bacaGalatDaftarMuridTidakDiSekolah,
  bacaHasilAktifkanMurid,
  bangunParamsMuridTidakDiSekolah,
  buatPermintaanAktifkanMurid,
  klasifikasiGalatAktifkanMurid,
} from 'src/apps/admin-sekolah/data-siswa/Nonaktif/muridTidakDiSekolah';
import useDebouncedValue from 'src/hooks/useDebouncedValue';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';

const DAFTAR_KOSONG = [];

const fetchKelasDropdown = async () => {
  const res = await axiosInstance.get('/api/v1/admin-sekolah/dropdown/kelas');
  return Array.isArray(res.data?.data) ? res.data.data : [];
};

const MuridTidakDiSekolahList = () => {
  const queryClient = useQueryClient();
  const timeZone = useSchoolTimezone();

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [cari, setCari] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [kelasTerakhirId, setKelasTerakhirId] = useState('');
  const q = useDebouncedValue(cari.trim(), 400);

  const [success, setSuccess] = useState('');
  const [peringatanList, setPeringatanList] = useState([]);
  const [targetAktifkan, setTargetAktifkan] = useState(null);
  const [galatAktifkan, setGalatAktifkan] = useState(null);

  const params = useMemo(
    () => bangunParamsMuridTidakDiSekolah({
      status: statusFilter,
      q,
      kelasTerakhirId,
      page,
      rowsPerPage,
    }),
    [statusFilter, q, kelasTerakhirId, page, rowsPerPage],
  );

  const { data: kelasOptions = DAFTAR_KOSONG } = useQuery({
    queryKey: ['kelasOptions'],
    queryFn: fetchKelasDropdown,
    staleTime: 300000,
    refetchOnWindowFocus: false,
  });

  const { data: responsDaftar, isLoading, isFetching, isError, error: queryError } = useQuery({
    queryKey: ['murid-nonaktif', params],
    queryFn: async () => {
      const res = await axiosInstance.get('/api/v1/admin-sekolah/siswa/nonaktif', { params });
      return bacaDaftarMuridTidakDiSekolah(res.data);
    },
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  const rows = responsDaftar?.data ?? DAFTAR_KOSONG;
  const total = responsDaftar?.total ?? 0;

  useEffect(() => {
    if (page > 0 && responsDaftar && !isFetching && responsDaftar.data.length === 0) {
      setPage((p) => Math.max(0, p - 1));
    }
  }, [page, responsDaftar, isFetching]);

  const aktifkanMutation = useMutation({
    ...OPSI_MUTASI_AKTIFKAN_MURID,
    mutationFn: async (variabel) => {
      const permintaan = buatPermintaanAktifkanMurid(variabel);
      if (!permintaan) throw new Error('Permintaan pengaktifan murid tidak valid.');
      const res = await axiosInstance.post(permintaan.url, permintaan.data);
      return res.data;
    },
    onSuccess: (res, variables) => {
      queryClient.invalidateQueries({ queryKey: ['murid-nonaktif'] });
      queryClient.invalidateQueries({ queryKey: ['siswa-paged'] });
      const hasil = bacaHasilAktifkanMurid(res);
      setTargetAktifkan(null);
      setGalatAktifkan(null);
      setSuccess(hasil.pesan);
      if (hasil.daftarPeringatan.length > 0) {
        setPeringatanList((prev) => [
          ...prev,
          ...hasil.daftarPeringatan.map((teks, idx) => ({
            id: `${Date.now()}-${prev.length}-${idx}`,
            nama: variables.nama,
            teks,
          })),
        ]);
      }
    },
    onError: (err) => {
      const info = klasifikasiGalatAktifkanMurid(err);
      setGalatAktifkan(info);
      if (info.muatUlang) {
        queryClient.invalidateQueries({ queryKey: ['murid-nonaktif'] });
      }
    },
  });

  const handleChangePage = useCallback((_e, halamanBaru) => setPage(halamanBaru), []);
  const handleChangeRowsPerPage = useCallback((e) => {
    setRowsPerPage(parseInt(e.target.value, 10));
    setPage(0);
  }, []);

  const handleBukaAktifkan = useCallback((item) => {
    setGalatAktifkan(null);
    setTargetAktifkan(item);
  }, []);

  const handleTutupAktifkan = () => {
    if (aktifkanMutation.isPending) return;
    setTargetAktifkan(null);
    setGalatAktifkan(null);
  };

  const handleKonfirmasiAktifkan = (variabel) => {
    setGalatAktifkan(null);
    aktifkanMutation.mutate(variabel);
  };

  const adaSaringanAktif = Boolean(cari.trim() || statusFilter || kelasTerakhirId);

  const handleResetSaringan = () => {
    setCari('');
    setStatusFilter('');
    setKelasTerakhirId('');
    setPage(0);
  };

  return (
    <PageContainer title="Murid Tidak di Sekolah" description="Daftar murid nonaktif sementara dan keluar dari sekolah">
      <ParentCard title="Murid Tidak di Sekolah">
        <Alerts error="" success={success} />

        {peringatanList.length > 0 && (
          <Stack spacing={1} sx={{ mb: 2 }}>
            {peringatanList.map((item) => (
              <AlertOtomatis
                key={item.id}
                severity="warning"
                durasi={0}
                tombolTutup
                onTutup={() => setPeringatanList((prev) => prev.filter((p) => p.id !== item.id))}
              >
                {item.nama ? `${item.nama}: ${item.teks}` : item.teks}
              </AlertOtomatis>
            ))}
          </Stack>
        )}

        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1.5,
            mb: 2.5,
          }}
        >
          <SearchButton
            value={cari}
            onChange={(e) => {
              setCari(e.target.value);
              setPage(0);
            }}
            placeholder="Cari nama murid atau NISN"
          />

          <TextField
            select
            size="small"
            label="Status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            sx={{ minWidth: 190 }}
            slotProps={{
              select: { displayEmpty: true },
              inputLabel: { shrink: true },
            }}
          >
            {STATUS_FILTER_MURID.map((opsi) => (
              <MenuItem key={opsi.nilai || 'semua'} value={opsi.nilai}>
                {opsi.label}
              </MenuItem>
            ))}
          </TextField>

          <TextField
            select
            size="small"
            label="Kelas Terakhir"
            value={kelasTerakhirId}
            onChange={(e) => {
              setKelasTerakhirId(e.target.value);
              setPage(0);
            }}
            sx={{ minWidth: 190 }}
            slotProps={{
              select: { displayEmpty: true },
              inputLabel: { shrink: true },
            }}
          >
            <MenuItem value="">Semua Kelas</MenuItem>
            {kelasOptions.map((kelas) => (
              <MenuItem key={kelas.id} value={String(kelas.id)}>
                {kelas.nama_kelas}
              </MenuItem>
            ))}
          </TextField>

          {adaSaringanAktif && (
            <Button variant="outlined" color="secondary" size="small" onClick={handleResetSaringan}>
              Reset Saringan
            </Button>
          )}
        </Box>

        <MuridTidakDiSekolahTable
          data={rows}
          total={total}
          page={page}
          rowsPerPage={rowsPerPage}
          adaSaringanAktif={adaSaringanAktif}
          handleChangePage={handleChangePage}
          handleChangeRowsPerPage={handleChangeRowsPerPage}
          handleAktifkan={handleBukaAktifkan}
          timeZone={timeZone}
          isLoading={isLoading}
          isError={isError}
          errorMessage={bacaGalatDaftarMuridTidakDiSekolah(queryError)}
        />
      </ParentCard>

      <DialogAktifkanMurid
        open={Boolean(targetAktifkan)}
        murid={targetAktifkan}
        kelasOptions={kelasOptions}
        memproses={aktifkanMutation.isPending}
        galat={galatAktifkan}
        onBatal={handleTutupAktifkan}
        onKonfirmasi={handleKonfirmasiAktifkan}
      />
    </PageContainer>
  );
};

export default MuridTidakDiSekolahList;
