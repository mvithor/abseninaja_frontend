import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import { IconPlus } from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import AlertOtomatis from "src/components/alerts/AlertOtomatis";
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
  buatPermintaanHapusUserAdmin,
  perluMuatUlangSetelahGalatHapus,
  siapkanVariabelHapusAkun,
} from "src/components/hapus/permintaanHapus";
import { sasaranHapusUserAdmin } from "src/components/hapus/sasaranHapus";
import UserAdminTable from "src/apps/admin-sekolah/user-admin/List/UserAdminTable";
import {
  OPSI_MUTASI_STATUS_ADMIN,
  bacaGalatStatusAdmin,
  bacaHasilStatusAdmin,
  buatPermintaanStatusAdmin,
  kontenDialogStatusAdmin,
  punyaStatusAkun,
} from "src/apps/admin-sekolah/user-admin/statusAdmin";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { bacaPenolakanHapus } from "src/utils/penolakanHapus";

const LARIK_KOSONG = Object.freeze([]);

const fetchUserAdmin = async () => {
    try {
        const response = await axiosInstance.get('/api/v1/admin-sekolah/users/admin');
        return response.data.data;
    } catch (error) {
        if (process.env.NODE_ENV !== 'production') {
            console.error('Error fetching user admin:', error);
        }
        throw new Error('Terjadi kesalahan saat mengambil pengguna admin. Silakan coba lagi'); 
    }
};

const UserAdminList = () => {
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(5);
    const [searchQuery, setSearchQuery] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [dialogStatus, setDialogStatus] = useState(null);
    const [galatStatus, setGalatStatus] = useState(null);
    const [sudahMuatUlangStatus, setSudahMuatUlangStatus] = useState(false);
    const [sedangMuatUlangDaftar, setSedangMuatUlangDaftar] = useState(false);
    const [peringatanStatus, setPeringatanStatus] = useState([]);
    const dialogHapus = useDialogHapus();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data: userAdmin = LARIK_KOSONG, isLoading, isError, error: queryError } = useQuery({
        queryKey: ['userAdmin'],
        queryFn: fetchUserAdmin
    });

    const tampilkanStatus = punyaStatusAkun(userAdmin);

    const { target: targetHapus, galat: galatHapus, perbaruiSasaran } = dialogHapus;
    useEffect(() => {
        if (!targetHapus || !galatHapus?.adalahKonfirmasiNamaSalah) return;
        const sasaranTerbaru = sinkronkanSasaranDialog(targetHapus, userAdmin, sasaranHapusUserAdmin);
        if (sasaranTerbaru) perbaruiSasaran(sasaranTerbaru);
    }, [targetHapus, galatHapus, userAdmin, perbaruiSasaran]);

    const deleteMutation = useMutation({
        ...OPSI_MUTASI_HAPUS,
        mutationFn: async (variabel) => {
            const { url, opsi } = buatPermintaanHapusUserAdmin(variabel);
            const response = await axiosInstance.delete(url, opsi);

            return response.data;
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['userAdmin'] });
            const hasil = dialogHapus.catatBerhasil(data, {
                idSasaran: variables.id,
                nama: variables.nama,
                pesanBawaan: 'Pengguna berhasil dihapus',
            });
            setSuccess(hasil.pesan);
            setTimeout(() => setSuccess(''), 3000);
        },
        onError: (err, variables) => {
            const penolakan = bacaPenolakanHapus(err, {
                pesanBawaan: 'Terjadi kesalahan saat menghapus pengguna',
            });
            dialogHapus.catatGalat(penolakan, {
                idSasaran: variables.id,
                nama: variables.nama,
            });
            if (perluMuatUlangSetelahGalatHapus(penolakan)) {
                queryClient.invalidateQueries({ queryKey: ['userAdmin'] });
            }
        },
    });
    
    
    

    const statusMutation = useMutation({
        ...OPSI_MUTASI_STATUS_ADMIN,
        mutationFn: async (variabel) => {
            const { url, body } = buatPermintaanStatusAdmin(variabel);
            const response = await axiosInstance.post(url, body);
            return response.data;
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({ queryKey: ['userAdmin'] });
            const hasil = bacaHasilStatusAdmin(data, variables.aksi);
            setSuccess(hasil.pesan);
            if (hasil.peringatan) {
                setPeringatanStatus((prev) => [
                    ...prev,
                    {
                        id: `${variables.userId}-${Date.now()}`,
                        nama: variables.nama,
                        teks: hasil.peringatan,
                    },
                ]);
            }
            setDialogStatus(null);
            setGalatStatus(null);
            setSudahMuatUlangStatus(false);
        },
        onError: (err, variables) => {
            const galat = bacaGalatStatusAdmin(err, variables.aksi);
            setGalatStatus(galat);
            setSudahMuatUlangStatus(false);
            if (galat.perluMuatUlang) {
                queryClient.invalidateQueries({ queryKey: ['userAdmin'] });
            }
        },
    });

    const handleSearchChange = (event) => {
        setSearchQuery(event.target.value);
    };
    
    const filteredUserAdmin = userAdmin
        .filter((userAdmin) => 
          userAdmin.name.toLowerCase().includes(searchQuery.toLowerCase())
        )
        .sort((a, b) => a.name.localeCompare(b.name));
    
    const handleChangePage = (event, newPage) => {
        setPage(newPage);
    };

    const handleAdd = () => {
        navigate('/dashboard/admin-sekolah/user-admin/tambah')
    }

    const handleEdit = (id) => {
        navigate(`#`)
    }

    const handleDelete = (konfirmasiNama) => {
        const variabel = siapkanVariabelHapusAkun(dialogHapus.target, konfirmasiNama);
        if (!variabel) return;
        dialogHapus.bersihkanGalat();
        deleteMutation.mutate(variabel);
    };

    const handleOpenConfirmDialog = (row) => {
        const sasaran = sasaranHapusUserAdmin(row);
        if (!sasaran) {
            setError('ID pengguna tidak valid.');
            return;
        }
        dialogHapus.buka(sasaran);
    };

    const handleRowsPerPageChange = (event) => {
        setRowsPerPage(parseInt(event.target.value, 10));
        setPage(0);
    };

    const handleBukaDialogStatus = (row, aksi) => {
        if (!row?.user_id || statusMutation.isPending) return;
        setGalatStatus(null);
        setSudahMuatUlangStatus(false);
        setDialogStatus({
            userId: row.user_id,
            nama: row.name || '',
            aksi,
        });
    };

    const handleTutupDialogStatus = () => {
        if (statusMutation.isPending || sedangMuatUlangDaftar) return;
        setDialogStatus(null);
        setGalatStatus(null);
        setSudahMuatUlangStatus(false);
    };

    const handleMuatUlangSetelahTidakPasti = async () => {
        if (sedangMuatUlangDaftar) return;
        setSedangMuatUlangDaftar(true);
        try {
            await queryClient.refetchQueries({ queryKey: ['userAdmin'] });
            setSudahMuatUlangStatus(true);
        } finally {
            setSedangMuatUlangDaftar(false);
        }
    };

    const handleKonfirmasiStatus = () => {
        if (!dialogStatus || statusMutation.isPending) return;
        if (galatStatus?.hasilTidakPasti && !sudahMuatUlangStatus) return;
        setGalatStatus(null);
        statusMutation.mutate(dialogStatus);
    };

    const handleTutupPeringatanStatus = (id) => {
        if (id === undefined) {
            setPeringatanStatus([]);
            return;
        }
        setPeringatanStatus((prev) => prev.filter((item) => item.id !== id));
    };

    const kontenDialog = dialogStatus ? kontenDialogStatusAdmin(dialogStatus) : null;
    const konfirmasiStatusTerkunci =
        statusMutation.isPending ||
        sedangMuatUlangDaftar ||
        Boolean(galatStatus?.hasilTidakPasti && !sudahMuatUlangStatus);

    return (
        <PageContainer title="Pengguna Administrator" description="Pengguna Administrator">
            <ParentCard title="Pengguna Administrator">
                <Alerts error={error} success={success}/>
                <PanelPeringatanHapus
                    peringatan={dialogHapus.daftarPeringatan}
                    onTutup={dialogHapus.bersihkanPeringatan}
                    sx={{ mb: 2 }}
                />
                <PanelPeringatanHapus
                    peringatan={peringatanStatus}
                    onTutup={handleTutupPeringatanStatus}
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
                    placeholder="Cari Nama Admin"
                />
                <AddButton
                    icon={<IconPlus size={20} color="white" />}
                    onClick={handleAdd}
                    >
                    Tambah Admin
                </AddButton>
                <FilterButton/>
                </Box>
                <UserAdminTable
                    userAdmin={filteredUserAdmin}
                    page={page}
                    rowsPerPage={rowsPerPage}
                    handleChangePage={handleChangePage}
                    handleChangeRowsPerPage={handleRowsPerPageChange}
                    handleEdit={handleEdit}
                    handleDelete={handleOpenConfirmDialog}
                    handleUbahStatus={handleBukaDialogStatus}
                    tampilkanStatus={tampilkanStatus}
                    isLoading={isLoading}
                    isError={isError}
                    errorMessage={queryError?.message || "Terjadi kesalahan saat memuat data"}
                />
            </ParentCard>
            <DialogKonfirmasiHapus
                open={dialogHapus.open}
                entitas="akun admin"
                nama={dialogHapus.target?.nama ?? ''}
                memproses={deleteMutation.isPending}
                galat={dialogHapus.galat}
                onBatal={dialogHapus.tutup}
                onKonfirmasi={handleDelete}
            />
            <Dialog
                open={Boolean(dialogStatus)}
                onClose={handleTutupDialogStatus}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>{kontenDialog?.judul}</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ mb: galatStatus ? 2 : 0 }}>
                        {kontenDialog?.deskripsi}
                    </Typography>
                    {galatStatus && (
                        <AlertOtomatis
                            severity={galatStatus.hasilTidakPasti ? "warning" : "error"}
                            durasi={0}
                            tombolTutup
                            onTutup={() => setGalatStatus(null)}
                        >
                            <Typography variant="body2">{galatStatus.pesan}</Typography>
                            {galatStatus.hasilTidakPasti && (
                                <Box sx={{ mt: 1 }}>
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        color="inherit"
                                        onClick={handleMuatUlangSetelahTidakPasti}
                                        disabled={sedangMuatUlangDaftar || statusMutation.isPending}
                                    >
                                        {sedangMuatUlangDaftar
                                            ? "Memuat Ulang..."
                                            : sudahMuatUlangStatus
                                                ? "Muat Ulang Lagi"
                                                : "Muat Ulang Daftar"}
                                    </Button>
                                </Box>
                            )}
                        </AlertOtomatis>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button
                        onClick={handleTutupDialogStatus}
                        disabled={statusMutation.isPending || sedangMuatUlangDaftar}
                    >
                        Batal
                    </Button>
                    <Button
                        variant="contained"
                        color={kontenDialog?.warnaKonfirmasi || "primary"}
                        onClick={handleKonfirmasiStatus}
                        disabled={konfirmasiStatusTerkunci}
                    >
                        {statusMutation.isPending ? "Memproses..." : kontenDialog?.labelKonfirmasi}
                    </Button>
                </DialogActions>
            </Dialog>
        </PageContainer>
    );
};

export default UserAdminList;