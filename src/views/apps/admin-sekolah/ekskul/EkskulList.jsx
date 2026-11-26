import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Dialog,
  DialogContent,
  DialogActions,
  Button,
} from "@mui/material";
import { IconPlus } from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import AddButton from "src/components/button-group/AddButton";
import FilterButton from "src/components/button-group/FilterButton";
import SearchButton from "src/components/button-group/SearchButton";
import DeleteButton from "src/components/button-group/DeleteButton";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import PanelPenolakanHapus from "src/components/hapus/PanelPenolakanHapus";
import EkskulTable from "src/apps/admin-sekolah/ekskul/List/EkskulTable";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { bacaHasilHapus, bacaPenolakanHapus } from "src/utils/penolakanHapus";

const fetchEkskul = async () => {
    try {
        const response = await axiosInstance.get('/api/v1/admin-sekolah/ekskul');
        return response.data.data
    } catch (error) {
        if (process.env.NODE_ENV !== 'production') {
            console.error('Error fetching ekskul:', error);
        }
        throw new Error('Terjadi kesalahan saat mengambil data ekskul. Silakan coba lagi.'); 
    }
};

const EkskulList = () => {
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(5);
    const [searchQuery, setSearchQuery] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [penolakanHapus, setPenolakanHapus] = useState(null);
    const [deleteEkskul, setDeleteEkskul] = useState(null);
    const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data: ekskul = [], isLoading, isError, error: queryError } = useQuery({
        queryKey: ['ekskul'],
        queryFn: fetchEkskul
    });

    const deleteMutation = useMutation({
        mutationFn: async (id) => {
            const response = await axiosInstance.delete(`/api/v1/admin-sekolah/ekskul/${id}`);
            return response.data;
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ['ekskul'] });
            const hasil = bacaHasilHapus(data, { pesanBawaan: "Ekstrakurikuler berhasil dihapus" });
            setPenolakanHapus(null);
            setError("");
            setSuccess(hasil.pesan);
            setConfirmDialogOpen(false);
            setDeleteEkskul(null);
            setTimeout(() => {
                setSuccess("");
            }, 3000);
        },
        onError: (err) => {
            const errorDetails = err?.response?.data?.errors || [];
            const pesanBawaan = errorDetails.length > 0
                ? errorDetails.join(', ')
                : 'Terjadi kesalahan saat menghapus data ekstrakurikuler';
            const penolakan = bacaPenolakanHapus(err, { pesanBawaan });
            setPenolakanHapus(penolakan);
            setError('');
            setSuccess('');
            setConfirmDialogOpen(false);
            setDeleteEkskul(null);
            if (penolakan?.hasilTidakPasti) {
                queryClient.invalidateQueries({ queryKey: ['ekskul'] });
            }
        }
    });

    const handleSearchChange = (event) => {
        setSearchQuery(event.target.value);
    };
    
    const filteredEkskul = ekskul.filter((ekskul) => 
        ekskul.nama_ekskul.toLowerCase().includes(searchQuery.toLowerCase())
    );
     
    const handleChangePage = (event, newPage) => {
        setPage(newPage);
    };

    const handleAdd = () => {
        navigate('/dashboard/admin-sekolah/ekskul/tambah-ekskul')
    };

    const handleEdit = (id) => {
        navigate(`/dashboard/admin-sekolah/ekskul/edit/${id}`)
    };

    const handleDelete = () => {
        if (!deleteEkskul) {
            setError("Data ekstrakurikuler tidak ditemukan");
            return;
        }
        setPenolakanHapus(null);
        deleteMutation.mutate(deleteEkskul);
    };

    const handleOpenConfirmDialog = (id) => {
        setDeleteEkskul(id);
        setConfirmDialogOpen(true);
    };

    const handleCloseConfirmDialog = () => {
        if (deleteMutation.isPending) return;
        setConfirmDialogOpen(false);
        setDeleteEkskul(null);
    };

    const handleRowsPerPageChange = (event) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    return (
        <PageContainer title="Ekstrakurikuler" description="Ekstrakurikuler">
            <ParentCard title="Ekstrakurikuler">
                <Alerts error={error} success={success}/>
                <PanelPenolakanHapus
                    penolakan={penolakanHapus}
                    onTutup={() => setPenolakanHapus(null)}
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
                    placeholder="Cari Ekstrakurikuler"
                />
                <AddButton
                    icon={<IconPlus size={20} color="white" />} 
                    onClick={handleAdd}
                    >
                    Tambah Ekskul
                </AddButton>
                <FilterButton/>
                </Box>
                <EkskulTable
                    ekskul={filteredEkskul}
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
                open={confirmDialogOpen}
                onClose={handleCloseConfirmDialog}
                disableEscapeKeyDown={deleteMutation.isPending}
                maxWidth="sm"
                fullWidth
            >
                <DialogContent>
                <Typography variant="h5" align="center" sx={{ mt: 2, mb: 1.5 }}>
                    Hapus ekstrakurikuler?
                </Typography>
                <Typography variant="body2" color="text.secondary" align="center" sx={{ mb: 1 }}>
                    Tindakan ini bersifat permanen. Pembina, jadwal, dan pendaftaran murid yang belum disetujui akan ikut terhapus.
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
                <DeleteButton
                    onClick={handleDelete}
                    isLoading={deleteMutation.isPending}
                >
                    Hapus
                </DeleteButton>
                </DialogActions>
            </Dialog>
        </PageContainer>
    );
};

export default EkskulList;