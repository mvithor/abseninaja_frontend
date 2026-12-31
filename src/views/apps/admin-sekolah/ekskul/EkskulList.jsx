import { useEffect, useReducer, useRef, useState } from "react";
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
import {
  DURASI_PESAN_SUKSES_HAPUS,
  KEADAAN_AWAL_HAPUS_SEDERHANA,
  pesanBawaanGalatHapus,
  putuskanHapusSederhana,
  reducerHapusSederhana,
} from "src/components/hapus/keadaanHapusSederhana";
import {
  OPSI_MUTASI_HAPUS,
  PESAN_KONFIRMASI_HAPUS_EKSKUL,
  buatPermintaanHapusEkskul,
  perluMuatUlangSetelahGalatHapus,
} from "src/components/hapus/permintaanHapus";
import EkskulTable from "src/apps/admin-sekolah/ekskul/List/EkskulTable";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import SemesterKosong from "src/components/semester-kosong/SemesterKosong";
import { adalahTanpaSemesterAktif } from "src/utils/semesterKosong";
import { bacaHasilHapus, bacaPenolakanHapus } from "src/utils/penolakanHapus";

const fetchEkskul = async () => {
    try {
        const response = await axiosInstance.get('/api/v1/admin-sekolah/ekskul');
        return response.data.data
    } catch (error) {
        if (adalahTanpaSemesterAktif(error)) throw error;
        if (process.env.NODE_ENV !== 'production') {
            console.error('Error fetching ekskul:', error);
        }
        throw new Error('Terjadi kesalahan saat mengambil data ekskul. Silakan coba lagi.'); 
    }
};

const EkskulList = () => {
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
    const queryClient = useQueryClient();

    useEffect(() => () => clearTimeout(pewaktuSuksesRef.current), []);

    const jadwalBersihkanSukses = (durasi = DURASI_PESAN_SUKSES_HAPUS) => {
        clearTimeout(pewaktuSuksesRef.current);
        pewaktuSuksesRef.current = setTimeout(() => {
            dispatchHapus({ type: 'PEWAKTU_SUKSES_HABIS' });
        }, durasi);
    };

    const { data: ekskul = [], isLoading, isError, error: queryError } = useQuery({
        queryKey: ['ekskul'],
        queryFn: fetchEkskul
    });
    // Libur semester: keadaan kosong, bukan galat.
    const semesterKosong = adalahTanpaSemesterAktif(queryError);

    const deleteMutation = useMutation({
        ...OPSI_MUTASI_HAPUS,
        mutationFn: async (id) => {
            const { url } = buatPermintaanHapusEkskul(id);
            const response = await axiosInstance.delete(url);
            return response.data;
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ['ekskul'] });
            const hasil = bacaHasilHapus(data, { pesanBawaan: "Ekstrakurikuler berhasil dihapus" });
            dispatchHapus({ type: 'HAPUS_BERHASIL', pesan: hasil.pesan });
            setError("");
            jadwalBersihkanSukses();
        },
        onError: (err) => {
            const pesanBawaan = pesanBawaanGalatHapus(
                err,
                'Terjadi kesalahan saat menghapus data ekstrakurikuler',
            );
            const penolakan = bacaPenolakanHapus(err, { pesanBawaan });
            clearTimeout(pewaktuSuksesRef.current);
            dispatchHapus({ type: 'HAPUS_GALAT', galat: penolakan });
            setError('');
            if (perluMuatUlangSetelahGalatHapus(penolakan)) {
                queryClient.invalidateQueries({ queryKey: ['ekskul'] });
            }
        },
        onSettled: () => {
            kunciHapusRef.current = false;
        },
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
        const keputusan = putuskanHapusSederhana({
            idSasaran: hapusState.idSasaran,
            memproses: deleteMutation.isPending,
            terkunci: kunciHapusRef.current,
        });
        if (!keputusan.kirim) {
            if (keputusan.alasan === 'TIDAK_ADA_SASARAN') {
                setError("Data ekstrakurikuler tidak ditemukan");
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
        <PageContainer title="Ekstrakurikuler" description="Ekstrakurikuler">
            <ParentCard title="Ekstrakurikuler">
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
                {semesterKosong ? (
                  <SemesterKosong peran="admin" />
                ) : (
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
                )}
            </ParentCard>
            <Dialog
                open={hapusState.dialogTerbuka}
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
                    {PESAN_KONFIRMASI_HAPUS_EKSKUL}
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