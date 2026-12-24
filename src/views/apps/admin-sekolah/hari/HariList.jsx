import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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
import HariTable from "src/apps/admin-sekolah/Hari/List/HariTable";
import { pisahkanHari } from "src/apps/admin-sekolah/Hari/aturanHari";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { muatUlangAngkaDasbor } from 'src/apps/admin-sekolah/kunciAngkaDasbor';
import { useLayar } from 'src/portals/konteksLayar';

const fetchHari = async () => {
    try {
        const response = await axiosInstance.get('/api/v1/admin-sekolah/hari');
        return response.data.data;
    } catch (error) {
        if (process.env.NODE_ENV !== 'production') {
            console.error('Error fetching hari:', error);
        }
        throw new Error('Terjadi kesalahan saat mengambil data hari. Silakan coba lagi'); 
    };
};

const HariList = () => {
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [pageLama, setPageLama] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [deleteHari, setDeleteHari] = useState(null);
    const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
    const navigate = useNavigate();
    const layar = useLayar('hari');
    const queryClient = useQueryClient();

    const { data: hari = [], isLoading, isError, error: queryError } = useQuery({
        queryKey: ['hari'],
        queryFn: fetchHari
    });

    const deleteMutation = useMutation({
        mutationFn: async (id) => {
            const response = await axiosInstance.delete(`/api/v1/admin-sekolah/hari/${id}`);
            return response.data;
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ['hari'] });
            muatUlangAngkaDasbor(queryClient);
            setSuccess(data.msg || "Hari berhasil dihapus"); 
            setTimeout(() => {
                setSuccess("");
            }, 3000);
        },
        onError: (error) => {
            const errorDetails = error.response?.data?.errors || []; 
            const errorMsg = error.response?.data?.msg || 'Terjadi kesalahan saat menghapus data hari';
            if (errorDetails.length > 0) {
                setError(errorDetails.join(', '));
            } else {
                setError(errorMsg);
            }
            setSuccess('');
            setTimeout(() => setError(''), 3000); 
        }
    });

    const handleSearchChange = (event) => {
        setSearchQuery(event.target.value);
    };
    
    const filteredHari = hari.filter((hari) => 
        hari.nama_hari.toLowerCase().includes(searchQuery.toLowerCase())
    );
    const { pola, lama } = pisahkanHari(filteredHari);
    // Halaman terakhir bisa lenyap sesudah hapus atau pencarian.
    const halamanLama = rowsPerPage > 0 ? Math.min(pageLama, Math.max(Math.ceil(lama.length / rowsPerPage) - 1, 0)) : 0;
     
    const handleChangePage = (event, newPage) => {
        setPage(newPage);
    };

    const handleAdd = () => {
        navigate(layar.alamat('hari/tambah-hari'));
    };

    const handleEdit = (id) => {
        navigate(layar.alamat(`hari/edit/${id}`))
    };

    const handleDelete = async () => {
        if (!deleteHari) {
            setError("Data hari tidak ditemukan");
            return;
        }
        deleteMutation.mutate(deleteHari);
        setConfirmDialogOpen(false);
        setDeleteHari(null);
    };

    const handleOpenConfirmDialog = (id) => {
        setDeleteHari(id);
        setConfirmDialogOpen(true);
    };

    const handleCloseConfirmDialog = () => {
        setConfirmDialogOpen(false);
        setDeleteHari(null);
    };

    const handleRowsPerPageChange = (event) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
        setPageLama(0);
    };

    return (
        <PageContainer title="Hari" description="Hari">
            <ParentCard title="Hari">
                <Alerts error={error} success={success}/>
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
                    placeholder="Cari Hari"
                />
                {layar.boleh('tambah') && (
                    <AddButton
                        icon={<IconPlus size={20} color="white" />} 
                        onClick={handleAdd}
                        >
                        Tambah Hari
                    </AddButton>
                )}
                <FilterButton/>
                </Box>
                <HariTable
                    bacaSaja={layar.bacaSaja}
                    hari={pola}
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
                {lama.length > 0 && (
                    <Box component="section" aria-labelledby="judul-data-lama" sx={{ mt: 4 }}>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
                            <Box>
                                <Typography id="judul-data-lama" variant="h5" component="h2">Data lama</Typography>
                                <Typography variant="body2" color="text.secondary">
                                    Baris bertanggal khusus, masih dibaca sistem.{!layar.bacaSaja && ' Rapikan lewat Agenda Akademik.'}
                                </Typography>
                            </Box>
                            {layar.ada('agenda-akademik') && (
                                <Button variant="outlined" component={Link} to={layar.alamat('agenda-akademik')}>Buka Agenda Akademik</Button>
                            )}
                        </Box>
                        <HariTable
                            bacaSaja={layar.bacaSaja}
                            denganTanggal
                            hari={lama}
                            page={halamanLama}
                            rowsPerPage={rowsPerPage}
                            handleChangePage={(_event, baru) => setPageLama(baru)}
                            handleChangeRowsPerPage={handleRowsPerPageChange}
                            handleEdit={handleEdit}
                            handleDelete={handleOpenConfirmDialog}
                            isLoading={false}
                            isError={false}
                        />
                    </Box>
                )}
            </ParentCard>
            <Dialog
                open={confirmDialogOpen}
                onClose={handleCloseConfirmDialog}
                maxWidth="sm"
                fullWidth
            >
                <DialogContent>
                <Typography variant="h5" align="center" sx={{ mt: 2, mb: 2 }}>
                    Hapus data hari ini?
                </Typography>
                </DialogContent>
                <DialogActions sx={{ justifyContent: 'center', mb: 2 }}>
                <Button
                    sx={{ mr: 3 }}
                    variant="outlined"
                    color="secondary"
                    onClick={handleCloseConfirmDialog}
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

export default HariList;