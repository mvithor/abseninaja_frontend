import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";
import { IconPlus } from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import AddButton from "src/components/button-group/AddButton";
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
  buatPermintaanHapusPegawaiGuru,
  perluMuatUlangSetelahGalatHapus,
  siapkanVariabelHapusAkun,
} from "src/components/hapus/permintaanHapus";
import { sasaranHapusPegawai } from "src/components/hapus/sasaranHapus";
import PegawaiGuruTable from "src/apps/admin-sekolah/data-guru/List/PegawaiGuruTable";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DialogNonaktif from 'src/apps/pegawai-status/DialogNonaktif';
import useNonaktifkanPegawai from 'src/apps/pegawai-status/useNonaktifkanPegawai';
import axiosInstance from "src/utils/axiosInstance";
import { bacaPenolakanHapus } from "src/utils/penolakanHapus";
import { muatUlangDasborGuru } from 'src/apps/admin-sekolah/kunciAngkaDasbor';

const fetchPegawaiGuru = async () => {
  try {
    const response = await axiosInstance.get('/api/v1/admin-sekolah/guru');
    return response.data.data;
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Error fetching pegawai guru:', error);
    }
    throw new Error('Terjadi kesalahan saat mengambil data guru. Silakan coba lagi');
  }
};

const getNama = (row) => (row?.User?.name || '').trim();

const PegawaiGuruList = () => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const dialogHapus = useDialogHapus();

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Nonaktifkan = mekanisme umum semua pegawai: alasan wajib, riwayat tersimpan, dan akun bisa diaktifkan kembali.
  const nonaktif = useNonaktifkanPegawai({
    onHasil: ({ sukses, galat }) => {
      setSuccess(sukses);
      setError(galat);
      setTimeout(() => {
        setSuccess('');
        setError('');
      }, galat ? 10000 : 4000);
    },
  });

  const { data: guru = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ['pegawaiGuru'],
    queryFn: fetchPegawaiGuru,
  });

  const { target: targetHapus, galat: galatHapus, perbaruiSasaran } = dialogHapus;
  useEffect(() => {
    if (!targetHapus || !galatHapus?.adalahKonfirmasiNamaSalah) return;
    const sasaranTerbaru = sinkronkanSasaranDialog(targetHapus, guru, sasaranHapusPegawai);
    if (sasaranTerbaru) perbaruiSasaran(sasaranTerbaru);
  }, [targetHapus, galatHapus, guru, perbaruiSasaran]);

  const deleteMutation = useMutation({
    ...OPSI_MUTASI_HAPUS,
    mutationFn: async (variabel) => {
      const { url, opsi } = buatPermintaanHapusPegawaiGuru(variabel);
      const response = await axiosInstance.delete(url, opsi);
      return response.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['pegawaiGuru'] });
      muatUlangDasborGuru(queryClient);
      const hasil = dialogHapus.catatBerhasil(data, {
        idSasaran: variables.id,
        nama: variables.nama,
        pesanBawaan: "Pegawai guru berhasil dihapus",
      });
      setSuccess(hasil.pesan);
      setTimeout(() => {
        setSuccess("");
      }, 3000);
    },
    onError: (err, variables) => {
      const penolakan = bacaPenolakanHapus(err, {
        pesanBawaan: 'Terjadi kesalahan saat menghapus data pegawai',
      });
      dialogHapus.catatGalat(penolakan, {
        idSasaran: variables.id,
        nama: variables.nama,
      });
      if (perluMuatUlangSetelahGalatHapus(penolakan)) {
        queryClient.invalidateQueries({ queryKey: ['pegawaiGuru'] });
      }
    }
  });

  const handleSearchChange = (event) => {
    setSearchQuery(event.target.value);
    setPage(0); // ✅ reset page saat search berubah
  };

  const filteredPegawaiGuru = useMemo(() => {
    const list = Array.isArray(guru) ? guru : [];
    const q = String(searchQuery || '').toLowerCase().trim();

    return list
      .filter((row) => {
        // ✅ aman walau AkunPegawai null
        const nama = getNama(row).toLowerCase();
        if (!q) return true;
        return nama.includes(q);
      })
      .sort((a, b) => {
        const an = getNama(a);
        const bn = getNama(b);
        return an.localeCompare(bn, 'id', { sensitivity: 'base' });
      });
  }, [guru, searchQuery]);

  // Sesudah Nonaktifkan atau Hapus, halaman terakhir bisa habis: mundur ke halaman terakhir yang masih berisi.
  useEffect(() => {
    if (rowsPerPage > 0 && page > 0 && page * rowsPerPage >= filteredPegawaiGuru.length) {
      setPage(Math.max(0, Math.ceil(filteredPegawaiGuru.length / rowsPerPage) - 1));
    }
  }, [filteredPegawaiGuru.length, page, rowsPerPage]);

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleAdd = () => {
    navigate('/dashboard/admin-sekolah/pegawai/guru/tambah-guru');
  };

  const handleEdit = (id) => {
    navigate(`/dashboard/admin-sekolah/pegawai/guru/edit/${id}`);
  };

  const handleDelete = (konfirmasiNama) => {
    const variabel = siapkanVariabelHapusAkun(dialogHapus.target, konfirmasiNama);
    if (!variabel) return;
    dialogHapus.bersihkanGalat();
    deleteMutation.mutate(variabel);
  };

  const handleOpenConfirmDialog = (row) => {
    const sasaran = sasaranHapusPegawai(row);
    if (!sasaran) {
      setError("Data guru tidak ditemukan");
      return;
    }
    dialogHapus.buka(sasaran);
  };

  const handleRowsPerPageChange = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  return (
    <PageContainer title="Pegawai Guru" description="Pegawai Guru">
      <ParentCard title="Pegawai Guru">
        <Alerts error={error} success={success} />
        <PanelPeringatanHapus
          peringatan={dialogHapus.daftarPeringatan}
          onTutup={dialogHapus.bersihkanPeringatan}
          sx={{ mb: 2 }}
        />

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
            width: '100%',
            mb: 3,
          }}
        >
          <SearchButton
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Cari Nama Guru"
          />
          <AddButton
            icon={<IconPlus size={20} color="white" />}
            onClick={handleAdd}
          >
            Tambah Guru
          </AddButton>
          <FilterButton />
        </Box>

        <PegawaiGuruTable
          guru={filteredPegawaiGuru}
          page={page}
          rowsPerPage={rowsPerPage}
          handleChangePage={handleChangePage}
          handleChangeRowsPerPage={handleRowsPerPageChange}
          handleEdit={handleEdit}
          handleDelete={handleOpenConfirmDialog}
          handleNonaktifkan={nonaktif.buka}
          isLoading={isLoading}
          isError={isError}
          errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"}
        />
      </ParentCard>

      <DialogKonfirmasiHapus
        open={dialogHapus.open}
        entitas="data guru"
        nama={dialogHapus.target?.nama ?? ''}
        memproses={deleteMutation.isPending}
        galat={dialogHapus.galat}
        onBatal={dialogHapus.tutup}
        onKonfirmasi={handleDelete}
      />
      <DialogNonaktif {...nonaktif.dialog} />
    </PageContainer>
  );
};

export default PegawaiGuruList;
