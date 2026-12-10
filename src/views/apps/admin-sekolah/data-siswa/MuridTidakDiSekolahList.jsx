import { useCallback, useEffect, useMemo, useState } from 'react';
import { Box, Button, MenuItem, Stack } from '@mui/material';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import Alerts from 'src/components/alerts/Alerts';
import SearchButton from 'src/components/button-group/SearchButton';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import MuridTidakDiSekolahTable from 'src/apps/admin-sekolah/data-siswa/Nonaktif/MuridTidakDiSekolahTable';
import DialogAktifkanMurid from 'src/apps/admin-sekolah/data-siswa/Nonaktif/DialogAktifkanMurid';
import DialogStatusMurid from 'src/apps/admin-sekolah/data-siswa/List/DialogStatusMurid';
import {
  OPSI_MUTASI_AKTIFKAN_MURID,
  STATUS_FILTER_MURID,
  bacaDaftarMuridTidakDiSekolah,
  bacaHasilAktifkanMurid,
  bangunParamsMuridTidakDiSekolah,
  buatPermintaanAktifkanMurid,
  keadaanTampilDaftarMuridTidakDiSekolah,
  klasifikasiGalatAktifkanMurid,
  nilaiAwalStatusDariBaris,
  ulangiMuatDaftarMuridTidakDiSekolah,
} from 'src/apps/admin-sekolah/data-siswa/Nonaktif/muridTidakDiSekolah';
import {
  OPSI_MUTASI_STATUS_MURID,
  TINDAKAN_STATUS_MURID,
  bacaGalatStatusMurid,
  bacaHasilStatusMurid,
  bukaDialogStatusMurid,
  buatPermintaanStatusMurid,
  kunciSasaranMurid,
  perluMuatUlangSetelahGalatStatus,
} from 'src/apps/admin-sekolah/data-siswa/statusMurid';
import {
  buatGalatTanpaKirim,
  catatHasilMutasiPadaKunci,
  useKunciHasilTidakPasti,
} from 'src/utils/hasilTidakPasti';
import useDebouncedValue from 'src/hooks/useDebouncedValue';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';

const DAFTAR_KOSONG = [];
const KUNCI_DAFTAR_TIDAK_DI_SEKOLAH = Object.freeze([Object.freeze(['murid-nonaktif'])]);
const TUTUP = Object.freeze({ terbuka: false, sasaran: null });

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
  // Sasaran disimpan saat dialog menutup supaya isinya tidak berganti selama memudar (A-L1).
  const [dialogAktifkan, setDialogAktifkan] = useState(TUTUP);
  const [galatAktifkan, setGalatAktifkan] = useState(null);
  const [dialogStatus, setDialogStatus] = useState(TUTUP);
  const [galatStatus, setGalatStatus] = useState(null);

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

  const {
    data: responsDaftar, status: statusKueri, fetchStatus, isFetching, isPlaceholderData, error: queryError,
  } = useQuery({
    queryKey: ['murid-nonaktif', params],
    queryFn: async () => {
      const res = await axiosInstance.get('/api/v1/admin-sekolah/siswa/nonaktif', { params });
      return bacaDaftarMuridTidakDiSekolah(res.data);
    },
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    retry: ulangiMuatDaftarMuridTidakDiSekolah,
  });

  const keadaan = keadaanTampilDaftarMuridTidakDiSekolah({
    data: responsDaftar,
    status: statusKueri,
    fetchStatus,
    isPlaceholderData,
    error: queryError,
  });
  const total = keadaan.jenis === 'data' || keadaan.jenis === 'kosong' ? (responsDaftar?.total ?? 0) : 0;

  const sasaranAktifkan = dialogAktifkan.sasaran;
  const sasaranStatus = dialogStatus.sasaran;
  const kunciAktifkan = useKunciHasilTidakPasti(kunciSasaranMurid(sasaranAktifkan?.id), {
    daftarKunciKueri: KUNCI_DAFTAR_TIDAK_DI_SEKOLAH,
  });
  const kunciStatus = useKunciHasilTidakPasti(kunciSasaranMurid(sasaranStatus?.id), {
    daftarKunciKueri: KUNCI_DAFTAR_TIDAK_DI_SEKOLAH,
  });

  useEffect(() => {
    if (page > 0 && responsDaftar && !isFetching && !isPlaceholderData && responsDaftar.data.length === 0) {
      setPage((p) => Math.max(0, p - 1));
    }
  }, [page, responsDaftar, isFetching, isPlaceholderData]);

  const tambahPeringatan = (nama, daftarTeks) => {
    if (daftarTeks.length === 0) return;
    setPeringatanList((prev) => [
      ...prev,
      ...daftarTeks.map((teks, idx) => ({
        id: `${Date.now()}-${prev.length}-${idx}`,
        nama,
        teks,
      })),
    ]);
  };

  const aktifkanMutation = useMutation({
    ...OPSI_MUTASI_AKTIFKAN_MURID,
    mutationFn: async (variabel) => {
      const permintaan = buatPermintaanAktifkanMurid(variabel ?? {});
      if (!permintaan) throw buatGalatTanpaKirim('Permintaan pengaktifan murid tidak valid.');
      const res = await axiosInstance.post(permintaan.url, permintaan.data);
      return res.data;
    },
    onSuccess: (res, variables, konteks) => {
      catatHasilMutasiPadaKunci({ kunci: kunciSasaranMurid(variables.id), hasilTidakPasti: false, sesi: konteks?.sesiKunci });
      queryClient.invalidateQueries({ queryKey: ['murid-nonaktif'] });
      queryClient.invalidateQueries({ queryKey: ['siswa-paged'] });
      const hasil = bacaHasilAktifkanMurid(res);
      setDialogAktifkan((prev) => ({ ...prev, terbuka: false }));
      setGalatAktifkan(null);
      setSuccess(hasil.pesan);
      tambahPeringatan(variables.nama, hasil.daftarPeringatan);
    },
    onError: (err, variables, konteks) => {
      const info = klasifikasiGalatAktifkanMurid(err);
      catatHasilMutasiPadaKunci({
        kunci: kunciSasaranMurid(variables?.id),
        hasilTidakPasti: info.hasilTidakPasti,
        pesan: info.pesan,
        sesi: konteks?.sesiKunci,
      });
      setGalatAktifkan(info.hasilTidakPasti ? null : info);
      if (info.muatUlang) {
        queryClient.invalidateQueries({ queryKey: ['murid-nonaktif'] });
      }
      if (info.jenis === 'KELAS_TIDAK_ADA') {
        queryClient.invalidateQueries({ queryKey: ['kelasOptions'] });
      }
    },
  });

  const statusMutation = useMutation({
    ...OPSI_MUTASI_STATUS_MURID,
    mutationFn: async (variabel) => {
      const permintaan = buatPermintaanStatusMurid(variabel);
      if (!permintaan) throw buatGalatTanpaKirim('Permintaan perubahan status murid tidak valid.');
      const res = await axiosInstance.post(permintaan.url, permintaan.data);
      return res.data;
    },
    onSuccess: (res, variables, konteks) => {
      catatHasilMutasiPadaKunci({ kunci: kunciSasaranMurid(variables.id), hasilTidakPasti: false, sesi: konteks?.sesiKunci });
      queryClient.invalidateQueries({ queryKey: ['murid-nonaktif'] });
      queryClient.invalidateQueries({ queryKey: ['siswa-paged'] });
      const hasil = bacaHasilStatusMurid(res, variables.tindakan);
      setDialogStatus((prev) => ({ ...prev, terbuka: false }));
      setGalatStatus(null);
      setSuccess(hasil.pesan);
      tambahPeringatan(variables.nama, hasil.peringatan ? [hasil.peringatan] : []);
    },
    onError: (err, variables, konteks) => {
      const info = bacaGalatStatusMurid(err);
      catatHasilMutasiPadaKunci({
        kunci: kunciSasaranMurid(variables.id),
        hasilTidakPasti: info.hasilTidakPasti,
        pesan: info.pesan,
        sesi: konteks?.sesiKunci,
      });
      setGalatStatus(info.hasilTidakPasti ? null : info);
      if (perluMuatUlangSetelahGalatStatus(info)) {
        queryClient.invalidateQueries({ queryKey: ['murid-nonaktif'] });
      }
    },
  });

  const sedangMemproses = aktifkanMutation.isPending || statusMutation.isPending;

  const handleChangePage = useCallback((_e, halamanBaru) => setPage(halamanBaru), []);
  const handleChangeRowsPerPage = useCallback((e) => {
    setRowsPerPage(parseInt(e.target.value, 10));
    setPage(0);
  }, []);

  const handleAksi = useCallback((item, aksi) => {
    if (sedangMemproses || !item || !aksi) return;
    if (aksi.jenis === 'aktifkan') {
      setGalatAktifkan(null);
      setDialogAktifkan({ terbuka: true, sasaran: item });
      return;
    }
    const sasaran = bukaDialogStatusMurid(item, aksi.tindakan, {
      ulang: aksi.ulang,
      nilaiAwal: nilaiAwalStatusDariBaris(item, { tindakan: aksi.tindakan, ulang: aksi.ulang }),
    });
    if (!sasaran) return;
    setGalatStatus(null);
    setDialogStatus({ terbuka: true, sasaran });
  }, [sedangMemproses]);

  const handleTutupAktifkan = () => {
    if (aktifkanMutation.isPending || kunciAktifkan.sedangMuatUlang) return;
    setDialogAktifkan((prev) => ({ ...prev, terbuka: false }));
    setGalatAktifkan(null);
  };

  const handleKonfirmasiAktifkan = (variabel) => {
    if (!variabel || kunciAktifkan.terkunci || aktifkanMutation.isPending) return;
    setGalatAktifkan(null);
    aktifkanMutation.mutate(variabel);
  };

  const handleTutupStatus = () => {
    if (statusMutation.isPending || kunciStatus.sedangMuatUlang) return;
    setDialogStatus((prev) => ({ ...prev, terbuka: false }));
    setGalatStatus(null);
  };

  const handleKonfirmasiStatus = ({ tindakan, alasanKode, catatan }) => {
    if (!dialogStatus.terbuka || !sasaranStatus || kunciStatus.terkunci || statusMutation.isPending) return;
    setGalatStatus(null);
    statusMutation.mutate({
      id: sasaranStatus.id,
      nama: sasaranStatus.nama,
      tindakan,
      alasanKode,
      catatan,
    });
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
            alignItems: 'flex-end',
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

          <Box>
            <CustomFormLabel htmlFor="status_murid" sx={{ mt: 0 }}>
              Status
            </CustomFormLabel>
            <CustomSelect
              id="status_murid"
              name="status_murid"
              size="small"
              displayEmpty
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              sx={{ minWidth: 190 }}
            >
              {STATUS_FILTER_MURID.map((opsi) => (
                <MenuItem key={opsi.nilai || 'semua'} value={opsi.nilai}>
                  {opsi.label}
                </MenuItem>
              ))}
            </CustomSelect>
          </Box>

          <Box>
            <CustomFormLabel htmlFor="kelas_terakhir_murid" sx={{ mt: 0 }}>
              Kelas Terakhir
            </CustomFormLabel>
            <CustomSelect
              id="kelas_terakhir_murid"
              name="kelas_terakhir_murid"
              size="small"
              displayEmpty
              value={kelasTerakhirId}
              onChange={(e) => {
                setKelasTerakhirId(e.target.value);
                setPage(0);
              }}
              sx={{ minWidth: 190 }}
            >
              <MenuItem value="">Semua Kelas</MenuItem>
              {kelasOptions.map((kelas) => (
                <MenuItem key={kelas.id} value={String(kelas.id)}>
                  {kelas.nama_kelas}
                </MenuItem>
              ))}
            </CustomSelect>
          </Box>

          {adaSaringanAktif && (
            <Button variant="outlined" color="secondary" size="small" onClick={handleResetSaringan}>
              Reset Saringan
            </Button>
          )}
        </Box>

        <MuridTidakDiSekolahTable
          keadaan={keadaan}
          total={total}
          page={page}
          rowsPerPage={rowsPerPage}
          adaSaringanAktif={adaSaringanAktif}
          handleChangePage={handleChangePage}
          handleChangeRowsPerPage={handleChangeRowsPerPage}
          handleAksi={handleAksi}
          timeZone={timeZone}
        />
      </ParentCard>

      <DialogAktifkanMurid
        open={dialogAktifkan.terbuka}
        murid={sasaranAktifkan}
        kelasOptions={kelasOptions}
        memproses={aktifkanMutation.isPending}
        galat={galatAktifkan}
        entriKunci={kunciAktifkan.entri}
        onMuatUlang={kunciAktifkan.muatUlang}
        onBatal={handleTutupAktifkan}
        onKonfirmasi={handleKonfirmasiAktifkan}
      />

      <DialogStatusMurid
        open={dialogStatus.terbuka}
        tindakan={sasaranStatus?.tindakan ?? TINDAKAN_STATUS_MURID.NONAKTIFKAN}
        nama={sasaranStatus?.nama ?? ''}
        statusAsal={sasaranStatus?.statusAsal ?? null}
        ulang={Boolean(sasaranStatus?.ulang)}
        nilaiAwal={sasaranStatus?.nilaiAwal ?? null}
        memproses={statusMutation.isPending}
        galat={galatStatus}
        entriKunci={kunciStatus.entri}
        labelDaftar="daftar murid tidak di sekolah"
        onMuatUlang={kunciStatus.muatUlang}
        onBatal={handleTutupStatus}
        onKonfirmasi={handleKonfirmasiStatus}
      />
    </PageContainer>
  );
};

export default MuridTidakDiSekolahList;
