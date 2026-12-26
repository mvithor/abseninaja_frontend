import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";
import { IconPlus } from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import AddButton from "src/components/button-group/AddButton";
import FilterButton from "src/components/button-group/FilterButton";
import SearchButton from "src/components/button-group/SearchButton";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import DialogKonfirmasiHapus from "src/components/hapus/DialogKonfirmasiHapus";
import PanelPeringatanHapus from "src/components/hapus/PanelPeringatanHapus";
import useDialogHapus from "src/components/hapus/useDialogHapus";
import { sinkronkanSasaranDialog } from "src/components/hapus/keadaanDialogHapus";
import {
  OPSI_MUTASI_HAPUS,
  buatPermintaanHapusPegawaiStaf,
  perluMuatUlangSetelahGalatHapus,
  siapkanVariabelHapusAkun,
} from "src/components/hapus/permintaanHapus";
import { sasaranHapusPegawai } from "src/components/hapus/sasaranHapus";
import PegawaiStafTable from "src/apps/admin-sekolah/data-staf/List/PegawaiStafTable";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DialogNonaktif from 'src/apps/pegawai-status/DialogNonaktif';
import useNonaktifkanPegawai from 'src/apps/pegawai-status/useNonaktifkanPegawai';
import axiosInstance from "src/utils/axiosInstance";
import { bacaPenolakanHapus } from "src/utils/penolakanHapus";

const fetchPegawaiStaf = async () => {
  try {
    const response = await axiosInstance.get('/api/v1/admin-sekolah/staf');
    return response.data.data;
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Error fetching pegawai staf:', error);
    }
    throw new Error('Terjadi kesalahan saat mengambil data staf. Silakan coba lagi.');
  }
};

const PegawaiStafList = () => {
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

  const { data: staf = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ['pegawaiStaf'],
    queryFn: fetchPegawaiStaf,
  });

  const { target: targetHapus, galat: galatHapus, perbaruiSasaran } = dialogHapus;
  useEffect(() => {
    if (!targetHapus || !galatHapus?.adalahKonfirmasiNamaSalah) return;
    const sasaranTerbaru = sinkronkanSasaranDialog(targetHapus, staf, sasaranHapusPegawai);
    if (sasaranTerbaru) perbaruiSasaran(sasaranTerbaru);
  }, [targetHapus, galatHapus, staf, perbaruiSasaran]);

  const deleteMutation = useMutation({
    ...OPSI_MUTASI_HAPUS,
    mutationFn: async (variabel) => {
      const { url, opsi } = buatPermintaanHapusPegawaiStaf(variabel);
      const response = await axiosInstance.delete(url, opsi);
      return response.data;
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['pegawaiStaf'] });
      const hasil = dialogHapus.catatBerhasil(data, {
        idSasaran: variables.id,
        nama: variables.nama,
        pesanBawaan: "Pegawai staf berhasil dihapus",
      });
      setSuccess(hasil.pesan);
      setTimeout(() => setSuccess(""), 3000);
    },
    onError: (err, variables) => {
      const penolakan = bacaPenolakanHapus(err, {
        pesanBawaan: "Terjadi kesalahan saat menghapus data",
      });
      dialogHapus.catatGalat(penolakan, {
        idSasaran: variables.id,
        nama: variables.nama,
      });
      if (perluMuatUlangSetelahGalatHapus(penolakan)) {
        queryClient.invalidateQueries({ queryKey: ['pegawaiStaf'] });
      }
    }
  });

  const handleSearchChange = (event) => {
    setSearchQuery(event.target.value);
    setPage(0);
  };

  const filteredPegawaiStaf = useMemo(() => {
    const q = String(searchQuery || '').toLowerCase().trim();

    return (staf || [])
      .filter((row) => {
        const nama = String(row?.User?.name || '').toLowerCase();
        return nama.includes(q);
      })
      .sort((a, b) => {
        const na = String(a?.User?.name || '');
        const nb = String(b?.User?.name || '');
        return na.localeCompare(nb);
      });
  }, [staf, searchQuery]);

  // Sesudah Nonaktifkan atau Hapus, halaman terakhir bisa habis: mundur ke halaman terakhir yang masih berisi.
  useEffect(() => {
    if (rowsPerPage > 0 && page > 0 && page * rowsPerPage >= filteredPegawaiStaf.length) {
      setPage(Math.max(0, Math.ceil(filteredPegawaiStaf.length / rowsPerPage) - 1));
    }
  }, [filteredPegawaiStaf.length, page, rowsPerPage]);

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleAdd = () => {
    navigate('/dashboard/admin-sekolah/pegawai/staf/tambah-staf');
  };

  const handleEdit = (id) => {
    navigate(`/dashboard/admin-sekolah/pegawai/staf/edit/${id}`);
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
      setError("Data staf tidak ditemukan");
      setTimeout(() => setError(""), 3000);
      return;
    }
    dialogHapus.buka(sasaran);
  };

  const handleRowsPerPageChange = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  return (
    <PageContainer title="Pegawai Staf" description="Pegawai Staf">
      <ParentCard title="Pegawai Staf">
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
            mb: 2,
          }}
        >
          <SearchButton
            value={searchQuery}
            onChange={handleSearchChange}
            placeholder="Cari Nama Staf"
          />

          <AddButton
            icon={<IconPlus size={20} color="white" />}
            onClick={handleAdd}
          >
            Tambah Staf
          </AddButton>

          <FilterButton />
        </Box>

        <PegawaiStafTable
          staf={filteredPegawaiStaf}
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
        entitas="data staf"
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

export default PegawaiStafList;
