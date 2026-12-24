import { useEffect, useReducer, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress
} from "@mui/material";
import { IconPlus } from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import AddButton from "src/components/button-group/AddButton";
import FilterButton from "src/components/button-group/FilterButton";
import SearchButton from "src/components/button-group/SearchButton";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import PanelPenolakanHapus from "src/components/hapus/PanelPenolakanHapus";
import {
  DURASI_PESAN_SUKSES_HAPUS,
  KEADAAN_AWAL_HAPUS_SEDERHANA,
  pesanBawaanGalatHapus,
  putuskanHapusSederhana,
  reducerHapusSederhana,
} from "src/components/hapus/keadaanHapusSederhana";
import {
  OPSI_MUTASI_HAPUS,
  buatPermintaanHapusTingkat,
  perluMuatUlangSetelahGalatHapus,
} from "src/components/hapus/permintaanHapus";
import TingkatTable from "src/apps/admin-sekolah/tingkat/List/TingkatTable";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { bacaHasilHapus, bacaPenolakanHapus } from "src/utils/penolakanHapus";
import { ambilTingkat, usangkanOpsiTingkat } from 'src/apps/admin-sekolah/opsiDropdown';
import { useLayar } from 'src/portals/konteksLayar';

const fetchTingkat = async () => {
    try {
        return await ambilTingkat(axiosInstance);
    } catch (error) {
        if (process.env.NODE_ENV !== 'production') {
            console.error('Error fetching tingkat:', error);
        }
        throw new Error('Terjadi kesalahan saat mengambil data tingkat kelas. Silakan coba lagi.');
    }
};

const TingkatList = () => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");
  const [hapusState, dispatchHapus] = useReducer(
    reducerHapusSederhana,
    KEADAAN_AWAL_HAPUS_SEDERHANA,
  );
  const kunciHapusRef = useRef(false);
  const pewaktuSuksesRef = useRef(null);
  const navigate = useNavigate();
  const layar = useLayar('tingkat');

  useEffect(() => () => clearTimeout(pewaktuSuksesRef.current), []);

  const jadwalBersihkanSukses = (durasi = DURASI_PESAN_SUKSES_HAPUS) => {
    clearTimeout(pewaktuSuksesRef.current);
    pewaktuSuksesRef.current = setTimeout(() => {
      dispatchHapus({ type: 'PEWAKTU_SUKSES_HABIS' });
    }, durasi);
  };

  const { data: tingkat = [], isLoading, isError, error: queryError } = useQuery({
    queryKey: ['tingkatKelas'],
    queryFn: fetchTingkat
  });
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    ...OPSI_MUTASI_HAPUS,
    mutationFn: async (id) => {
      const { url } = buatPermintaanHapusTingkat(id);
      const response = await axiosInstance.delete(url);
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['tingkatKelas'] });
      usangkanOpsiTingkat(queryClient);
      const hasil = bacaHasilHapus(data, { pesanBawaan: "Tingkat kelas berhasil dihapus" });
      dispatchHapus({ type: 'HAPUS_BERHASIL', pesan: hasil.pesan });
      setError("");
      jadwalBersihkanSukses();
    },
    onError: (err) => {
      const pesanBawaan = pesanBawaanGalatHapus(
        err,
        'Terjadi kesalahan saat menghapus tingkat kelas',
      );
      const penolakan = bacaPenolakanHapus(err, { pesanBawaan });
      clearTimeout(pewaktuSuksesRef.current);
      dispatchHapus({ type: 'HAPUS_GALAT', galat: penolakan });
      setError('');
      if (perluMuatUlangSetelahGalatHapus(penolakan)) {
        queryClient.invalidateQueries({ queryKey: ['tingkatKelas'] });
      usangkanOpsiTingkat(queryClient);
      }
    },
    onSettled: () => {
      kunciHapusRef.current = false;
    },
  });

  const handleSearchChange = (event) => {
    setSearchQuery(event.target.value);
  };

  const filteredTingkat = tingkat
    .filter((tingkat) => 
      tingkat.nama_tingkat.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => {
        // Jika nama_tingkat berupa angka
        const numA = parseInt(a.nama_tingkat, 10);
        const numB = parseInt(b.nama_tingkat, 10);

        if (!isNaN(numA) && !isNaN(numB)) {
            return numA - numB; // Sorting berdasarkan angka
        }

        // Jika nama_tingkat berupa string (misal "VII", "VIII")
        const romanToInt = (roman) => {
            const romanMap = { I: 1, V: 5, X: 10 };
            let value = 0;

            for (let i = 0; i < roman.length; i++) {
                const current = romanMap[roman[i]];
                const next = romanMap[roman[i + 1]];

                if (next > current) {
                    value += next - current;
                    i++;
                } else {
                    value += current;
                }
            }
            return value;
        };

        const intA = romanToInt(a.nama_tingkat.toUpperCase());
        const intB = romanToInt(b.nama_tingkat.toUpperCase());
        return intA - intB; // Sorting berdasarkan nilai angka dari roman numeral
    });

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleAdd = () => {
    navigate('/dashboard/admin-sekolah/tingkat/tambah-tingkat')
  };

  const handleEdit = (id) => {
    navigate(`/dashboard/admin-sekolah/tingkat/edit/${id}`)
  };

  const handleDelete = () => {
    const keputusan = putuskanHapusSederhana({
      idSasaran: hapusState.idSasaran,
      memproses: deleteMutation.isPending,
      terkunci: kunciHapusRef.current,
    });
    if (!keputusan.kirim) {
      if (keputusan.alasan === 'TIDAK_ADA_SASARAN') {
        setError("Tingkat kelas tidak ditemukan");
      }
      return;
    }
    kunciHapusRef.current = true;
    dispatchHapus({ type: 'MULAI_HAPUS' });
    deleteMutation.mutate(keputusan.id);
  };

  const handleOpenConfirmDialog = (id) => {
    dispatchHapus({ type: 'BUKA_DIALOG', id });
  };

  const handleCloseConfirmDialog = () => {
    if (deleteMutation.isPending || kunciHapusRef.current) return;
    dispatchHapus({ type: 'TUTUP_DIALOG' });
  };

  const handleRowsPerPageChange = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  return (
    <PageContainer title="Tingkat Kelas" description="Tingkat Kelas">
        <ParentCard title="Tingkat Kelas">
            <Alerts error={error} success={hapusState.pesanSukses}/>
            <PanelPenolakanHapus
              penolakan={hapusState.penolakan}
              onTutup={() => dispatchHapus({ type: 'TUTUP_PENOLAKAN' })}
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
                    mt: -1
                    }}
                >
                <SearchButton
                    value={searchQuery}
                    onChange={handleSearchChange}
                    placeholder="Cari Tingkat Kelas"
                />
                {layar.boleh('tambah') && (
                  <AddButton
                    icon={<IconPlus size={20} color="white" />} 
                    onClick={handleAdd}
                    >
                    Tambah Tingkat
                  </AddButton>
                )}
                <FilterButton/>
                
            </Box>
            <TingkatTable
                bacaSaja={layar.bacaSaja}
                tingkat={filteredTingkat}
                page={page}
                rowsPerPage={rowsPerPage}
                handleChangePage={handleChangePage}
                handleChangeRowsPerPage={handleRowsPerPageChange}
                handleEdit={handleEdit}
                handleDelete={handleOpenConfirmDialog}
                isLoading={isLoading}
                isError={isError}
                errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"} 
            />
        </ParentCard>
        <Dialog
            open={hapusState.dialogTerbuka}
            onClose={handleCloseConfirmDialog}
            disableEscapeKeyDown={deleteMutation.isPending}
            maxWidth="sm"
            fullWidth
        >
            <DialogContent>
            <Typography variant="h5" align="center" sx={{ mt: 2, mb: 2 }}>
                Hapus tingkat kelas ini?
            </Typography>
            </DialogContent>
            <DialogActions sx={{ justifyContent: 'center', mb: 2 }}>
            <Button
                sx={{ mr: 3 }}
                variant="outlined"
                color="secondary"
                onClick={handleCloseConfirmDialog}
                disabled={deleteMutation.isPending}
            >
                Batal
            </Button>
            <Button
                sx={{
                mr: 3,
                backgroundColor: "#F48C06",
                '&:hover': { backgroundColor: "#f7a944" }
                }}
                variant="contained"
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
            >
                {deleteMutation.isPending ? <CircularProgress size={24} /> : 'Hapus'}
            </Button>
            </DialogActions>
        </Dialog>
    </PageContainer>
  );
};

export default TingkatList;