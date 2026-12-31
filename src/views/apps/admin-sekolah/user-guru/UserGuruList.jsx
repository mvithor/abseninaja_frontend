import { useEffect, useMemo, useState } from "react";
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
  buatPermintaanHapusUserGuru,
  perluMuatUlangSetelahGalatHapus,
  siapkanVariabelHapusAkun,
} from "src/components/hapus/permintaanHapus";
import { sasaranHapusUserPegawai } from "src/components/hapus/sasaranHapus";
import UserGuruTable from "src/apps/admin-sekolah/user-guru/list/UserGuruTable";
import NotificationPrefsDrawer from "src/apps/admin-sekolah/user-guru/prefs/NotificationPrefsDrawer";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import DialogAksiPengguna from "src/apps/pengguna/DialogAksiPengguna";
import { segarkanSesudahUbahPengguna } from "src/apps/pengguna/segarkanSesudahUbah";
import { bacaPenolakanHapus } from "src/utils/penolakanHapus";
import { muatUlangDasborGuru } from 'src/apps/admin-sekolah/kunciAngkaDasbor';

const fetchUserGuru = async () => {
  const response = await axiosInstance.get('/api/v1/admin-sekolah/users/guru');
  return response.data.data;
};

const UserGuruList = () => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [aksiAkun, setAksiAkun] = useState(null);
  const dialogHapus = useDialogHapus();

  // state drawer prefs
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefsUser, setPrefsUser] = useState({ id: null, name: '' });

  const queryClient = useQueryClient();

  const { data: userGuru = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ['userGuru'],
    queryFn: fetchUserGuru
  });

  const { target: targetHapus, galat: galatHapus, perbaruiSasaran } = dialogHapus;
  useEffect(() => {
    if (!targetHapus || !galatHapus?.adalahKonfirmasiNamaSalah) return;
    const sasaranTerbaru = sinkronkanSasaranDialog(targetHapus, userGuru, sasaranHapusUserPegawai);
    if (sasaranTerbaru) perbaruiSasaran(sasaranTerbaru);
  }, [targetHapus, galatHapus, userGuru, perbaruiSasaran]);

  const deleteMutation = useMutation({
    ...OPSI_MUTASI_HAPUS,
    mutationFn: async (variabel) => {
      const { url, opsi } = buatPermintaanHapusUserGuru(variabel);
      const response = await axiosInstance.delete(url, opsi);
      return response.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['userGuru'] });
      muatUlangDasborGuru(queryClient);
      const hasil = dialogHapus.catatBerhasil(data, {
        idSasaran: variables.id,
        nama: variables.nama,
        pesanBawaan: "Pengguna guru berhasil dihapus",
      });
      setSuccess(hasil.pesan);
      setTimeout(() => setSuccess(""), 3000);
    },
    onError: (err, variables) => {
      const penolakan = bacaPenolakanHapus(err, {
        pesanBawaan: 'Terjadi kesalahan saat menghapus pengguna guru',
      });
      dialogHapus.catatGalat(penolakan, {
        idSasaran: variables.id,
        nama: variables.nama,
      });
      if (perluMuatUlangSetelahGalatHapus(penolakan)) {
        queryClient.invalidateQueries({ queryKey: ['userGuru'] });
      }
    }
  });

  const handleSearchChange = (event) => {
    setSearchQuery(event.target.value);
    setPage(0);
  };

  const filteredUserGuru = useMemo(() => {
    const safe = Array.isArray(userGuru) ? userGuru : [];
    const q = String(searchQuery || '').trim().toLowerCase();

    return safe
      .filter((g) => {
        const name = g?.AkunPegawai?.name || '';
        return q ? String(name).toLowerCase().includes(q) : true;
      })
      .sort((a, b) => {
        const aName = (a?.AkunPegawai?.name || '').toLowerCase();
        const bName = (b?.AkunPegawai?.name || '').toLowerCase();
        return aName.localeCompare(bName);
      });
  }, [userGuru, searchQuery]);

  const handleChangePage = (event, newPage) => setPage(newPage);

  const handleRowsPerPageChange = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleEdit = (akun) => setAksiAkun({ jenis: 'ubah', akun });
  const handleAturSandi = (akun) => setAksiAkun({ jenis: 'sandi', akun });
  const handleAksiBerhasil = (pesan, jenis) => {
    setSuccess(pesan);
    setTimeout(() => setSuccess(''), 4000);
    if (jenis === 'ubah') segarkanSesudahUbahPengguna(queryClient, 'userGuru');
  };

  // delete flow
  const handleOpenConfirmDialog = (row) => {
    const sasaran = sasaranHapusUserPegawai(row);
    if (!sasaran) {
      setError('User tidak valid');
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

  // prefs flow
  const handleOpenPrefs = (userId, name) => {
    setPrefsUser({ id: userId, name: name || '' });
    setPrefsOpen(true);
  };
  const handleClosePrefs = () => setPrefsOpen(false);

  return (
    <PageContainer title="Pengguna Guru" description="Pengguna Guru">
      <ParentCard title="Pengguna Guru">
        <Alerts error={error} success={success} />
        <PanelPeringatanHapus
          peringatan={dialogHapus.daftarPeringatan}
          onTutup={dialogHapus.bersihkanPeringatan}
          sx={{ mb: 2 }}
        />

        <Box sx={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:2, width:'100%', mb:3 }}>
          <SearchButton value={searchQuery} onChange={handleSearchChange} placeholder="Cari Nama Guru" />
          <FilterButton />
        </Box>

        <UserGuruTable
          userGuru={filteredUserGuru}
          page={page}
          rowsPerPage={rowsPerPage}
          handleChangePage={handleChangePage}
          handleChangeRowsPerPage={handleRowsPerPageChange}
          handleEdit={handleEdit}
          handleAturSandi={handleAturSandi}
          handleDelete={handleOpenConfirmDialog}
          handleOpenPrefs={handleOpenPrefs}
          isLoading={isLoading}
          isError={isError}
          errorMessage={queryError?.response?.data?.msg || queryError?.message || "Terjadi kesalahan saat memuat data"}
        />
      </ParentCard>

      {/* Dialog konfirmasi hapus */}
      <DialogKonfirmasiHapus
        open={dialogHapus.open}
        entitas="akun guru"
        nama={dialogHapus.target?.nama ?? ''}
        memproses={deleteMutation.isPending}
        galat={dialogHapus.galat}
        onBatal={dialogHapus.tutup}
        onKonfirmasi={handleDelete}
      />

      <DialogAksiPengguna aksi={aksiAkun} onTutup={() => setAksiAkun(null)} onBerhasil={handleAksiBerhasil} />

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

export default UserGuruList;
