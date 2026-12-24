// src/apps/admin-sekolah/user-siswa/list/UserSiswaList.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";
import Alerts from "src/components/alerts/Alerts";
import SearchButton from "src/components/button-group/SearchButton";
import FilterButton from "src/components/button-group/FilterButton";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import DialogKonfirmasiHapus from "src/components/hapus/DialogKonfirmasiHapus";
import PanelPeringatanHapus from "src/components/hapus/PanelPeringatanHapus";
import useDialogHapus from "src/components/hapus/useDialogHapus";
import { sinkronkanSasaranDialog } from "src/components/hapus/keadaanDialogHapus";
import {
  OPSI_MUTASI_HAPUS,
  buatPermintaanHapusUserSiswa,
  perluMuatUlangSetelahGalatHapus,
  siapkanVariabelHapusAkun,
} from "src/components/hapus/permintaanHapus";
import { sasaranHapusUserSiswa } from "src/components/hapus/sasaranHapus";
import UserSiswaTable from "src/apps/admin-sekolah/user-siswa/list/UserSiswaTable";
import NotificationPrefsDrawer from "src/apps/admin-sekolah/user-guru/prefs/NotificationPrefsDrawer";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import DialogAksiPengguna from "src/apps/pengguna/DialogAksiPengguna";
import { segarkanSesudahUbahPengguna } from "src/apps/pengguna/segarkanSesudahUbah";
import { bacaPenolakanHapus } from "src/utils/penolakanHapus";

const fetchUserSiswa = async () => {
  const response = await axiosInstance.get('/api/v1/admin-sekolah/users/siswa');
  return Array.isArray(response.data?.data) ? response.data.data : [];
};

const UserSiswaList = () => {

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [aksiAkun, setAksiAkun] = useState(null);
  const dialogHapus = useDialogHapus();

  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefsUser, setPrefsUser] = useState({ id: null, name: "" });

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: userSiswa = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ['userSiswa'],
    queryFn: fetchUserSiswa
  });

  const { target: targetHapus, galat: galatHapus, perbaruiSasaran } = dialogHapus;
  useEffect(() => {
    if (!targetHapus || !galatHapus?.adalahKonfirmasiNamaSalah) return;
    const sasaranTerbaru = sinkronkanSasaranDialog(targetHapus, userSiswa, sasaranHapusUserSiswa);
    if (sasaranTerbaru) perbaruiSasaran(sasaranTerbaru);
  }, [targetHapus, galatHapus, userSiswa, perbaruiSasaran]);

  const deleteMutation = useMutation({
    ...OPSI_MUTASI_HAPUS,
    mutationFn: async (variabel) => {
      const { url, opsi } = buatPermintaanHapusUserSiswa(variabel);
      const response = await axiosInstance.delete(url, opsi);
      return response.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['userSiswa'] });
      const hasil = dialogHapus.catatBerhasil(data, {
        idSasaran: variables.id,
        nama: variables.nama,
        pesanBawaan: "Pengguna murid berhasil dihapus",
      });
      setSuccess(hasil.pesan);
      setTimeout(() => setSuccess(""), 3000);
    },
    onError: (err, variables) => {
      const penolakan = bacaPenolakanHapus(err, {
        pesanBawaan: "Terjadi kesalahan saat menghapus pengguna murid",
      });
      dialogHapus.catatGalat(penolakan, {
        idSasaran: variables.id,
        nama: variables.nama,
      });
      if (perluMuatUlangSetelahGalatHapus(penolakan)) {
        queryClient.invalidateQueries({ queryKey: ['userSiswa'] });
      }
    }
  });

  const handleSearchChange = (e) => setSearchQuery(e.target.value);
  const filteredUserSiswa = (userSiswa || [])
    .filter((s) => (s?.name || "").toLowerCase().includes((searchQuery || "").toLowerCase()))
    .sort((a, b) => (a?.name || "").localeCompare(b?.name || ""));

  const handleChangePage = (_e, newPage) => setPage(newPage);
  const handleRowsPerPageChange = (e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); };

  const handleEdit = (akun) => setAksiAkun({ jenis: 'ubah', akun });
  const handleAturSandi = (akun) => setAksiAkun({ jenis: 'sandi', akun });
  const handleAksiBerhasil = (pesan, jenis) => {
    setSuccess(pesan);
    setTimeout(() => setSuccess(''), 4000);
    if (jenis === 'ubah') segarkanSesudahUbahPengguna(queryClient, 'userSiswa');
  };

  const handleOpenPrefs = (userId, userName) => {
    setPrefsUser({ id: userId, name: userName || "" });
    setPrefsOpen(true);
  };
  const handleClosePrefs = () => setPrefsOpen(false);

  const handleOpenConfirmDialog = (row) => {
    const sasaran = sasaranHapusUserSiswa(row);
    if (!sasaran) {
      setError("Data tidak ditemukan");
      return;
    }
    dialogHapus.buka(sasaran);
  };
  const handleDelete = (konfirmasiNama) => {
    const variabel = siapkanVariabelHapusAkun(dialogHapus.target, konfirmasiNama);
    if (!variabel) return;
    dialogHapus.bersihkanGalat();
    deleteMutation.mutate(variabel);
  };

  const handleAksiSaranHapus = () => {
    dialogHapus.tutup();
    navigate('/dashboard/admin-sekolah/siswa');
  };

  return (
    <PageContainer title="Pengguna Murid" description="Pengguna Murid">
      <ParentCard title="Pengguna Murid">
        <Alerts error={error} success={success} />
        <PanelPeringatanHapus
          peringatan={dialogHapus.daftarPeringatan}
          onTutup={dialogHapus.bersihkanPeringatan}
          sx={{ mb: 2 }}
        />

        <Box sx={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:2, width:'100%', mb:3 }}>
          <SearchButton value={searchQuery} onChange={handleSearchChange} placeholder="Cari Nama Murid" />
          <FilterButton />
        </Box>

        <UserSiswaTable
          userSiswa={filteredUserSiswa}
          page={page}
          rowsPerPage={rowsPerPage}
          handleChangePage={handleChangePage}
          handleChangeRowsPerPage={handleRowsPerPageChange}
          handleEdit={handleEdit}
          handleAturSandi={handleAturSandi}
          handleOpenPrefs={handleOpenPrefs}  
          handleDelete={handleOpenConfirmDialog}
          isLoading={isLoading}
          isError={isError}
          errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"}
        />
      </ParentCard>

      {/* dialog hapus */}
      <DialogKonfirmasiHapus
        open={dialogHapus.open}
        entitas="akun murid"
        nama={dialogHapus.target?.nama ?? ''}
        memproses={deleteMutation.isPending}
        galat={dialogHapus.galat}
        onBatal={dialogHapus.tutup}
        onKonfirmasi={handleDelete}
        onAksiSaran={handleAksiSaranHapus}
        labelAksiSaran="Buka Data Murid"
      />

      <DialogAksiPengguna aksi={aksiAkun} onTutup={() => setAksiAkun(null)} onBerhasil={handleAksiBerhasil} />

      {/* drawer preferensi notifikasi (reusable) */}
      <NotificationPrefsDrawer
        open={prefsOpen}
        onClose={handleClosePrefs}
        userId={prefsUser.id}
        userName={prefsUser.name}
        onSaved={() => {
          setSuccess('Preferensi notifikasi disimpan');
          setTimeout(() => setSuccess(''), 2500);
        }}
      />
    </PageContainer>
  );
};

export default UserSiswaList;
