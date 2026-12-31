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
  buatPermintaanHapusStatusKehadiran,
  perluMuatUlangSetelahGalatHapus,
} from "src/components/hapus/permintaanHapus";
import StatusKehadiranTable from "src/apps/admin-sekolah/status-kehadiran/List/StatusKehadiranTable";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { bacaHasilHapus, bacaPenolakanHapus } from "src/utils/penolakanHapus";

const fetchStatusKehadiran = async () => {
    try {
        const response = await axiosInstance.get('/api/v1/admin-sekolah/status-kehadiran');
        return response.data.data;
    } catch (error) {
        if (process.env.NODE_ENV !== 'production') {
            console.error('Error fetching kategori waktu:', error);
        }
        throw new Error('Terjadi kesalahan saat mengambil data status kehadiran. Silakan coba lagi.');
    }
};

const StatusKehadiranList = () => {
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

    useEffect(() => () => clearTimeout(pewaktuSuksesRef.current), []);

    const jadwalBersihkanSukses = (durasi = DURASI_PESAN_SUKSES_HAPUS) => {
        clearTimeout(pewaktuSuksesRef.current);
        pewaktuSuksesRef.current = setTimeout(() => {
            dispatchHapus({ type: 'PEWAKTU_SUKSES_HABIS' });
        }, durasi);
    };

    const { data: statusKehadiran = [], isLoading, isError, error: queryError } = useQuery({
        queryKey: ['statusKehadiran'],
        queryFn: fetchStatusKehadiran
      });
    const queryClient = useQueryClient();

    const deleteMutation = useMutation({
        ...OPSI_MUTASI_HAPUS,
        mutationFn: async (id) => {
            const { url } = buatPermintaanHapusStatusKehadiran(id);
            const response = await axiosInstance.delete(url);
            return response.data;
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ['statusKehadiran'] });
            const hasil = bacaHasilHapus(data, { pesanBawaan: "Status kehadiran berhasil dihapus" });
            dispatchHapus({ type: 'HAPUS_BERHASIL', pesan: hasil.pesan });
            setError("");
            jadwalBersihkanSukses();
        },
        onError: (err) => {
            const pesanBawaan = pesanBawaanGalatHapus(
                err,
                'Terjadi kesalahan saat menghapus status kehadiran',
            );
            const penolakan = bacaPenolakanHapus(err, { pesanBawaan });
            clearTimeout(pewaktuSuksesRef.current);
            dispatchHapus({ type: 'HAPUS_GALAT', galat: penolakan });
            setError('');
            if (perluMuatUlangSetelahGalatHapus(penolakan)) {
                queryClient.invalidateQueries({ queryKey: ['statusKehadiran'] });
            }
        },
        onSettled: () => {
            kunciHapusRef.current = false;
        },
    });

    const handleSearchChange = (event) => {
        setSearchQuery(event.target.value);
      };
    
      const filteredStatusKehadiran = statusKehadiran
      .filter((statusKehadiran) =>
        statusKehadiran.nama_status.toLowerCase().includes(searchQuery.toLowerCase())
      )
      .sort((a, b) => {
        if (a.is_global !== b.is_global) {
          return Number(a.is_global) - Number(b.is_global);
        }
        return a.nama_status.localeCompare(b.nama_status);
      });
    
    
    const handleChangePage = (event, newPage) => {
        setPage(newPage);
    };

    const handleAdd = () => {
        navigate('/dashboard/admin-sekolah/status-kehadiran/tambah')
    }

    const handleEdit = (id) => {
        navigate(`/dashboard/admin-sekolah/status-kehadiran/edit/${id}`)
    }

    const handleDelete = () => {
        const keputusan = putuskanHapusSederhana({
            idSasaran: hapusState.idSasaran,
            memproses: deleteMutation.isPending,
            terkunci: kunciHapusRef.current,
        });
        if (!keputusan.kirim) {
            if (keputusan.alasan === 'TIDAK_ADA_SASARAN') {
                setError("Status kehadiran tidak ditemukan");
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
        <PageContainer title="Status Kehadiran" description="Status Kehadiran">
            <ParentCard title="Status Kehadiran">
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
                        mt: -2
                    }}
                    >
                    <SearchButton
                        value={searchQuery}
                        onChange={handleSearchChange}
                        placeholder="Cari Status Kehadiran"
                    />
                    <AddButton
                        icon={<IconPlus size={20} color="white" />}
                        onClick={handleAdd}
                    >
                        Tambah Status
                    </AddButton>
                    <FilterButton/>
                </Box>
                <StatusKehadiranTable
                    statusKehadiran={filteredStatusKehadiran}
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
                    Hapus status kehadiran ini?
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

export default StatusKehadiranList;