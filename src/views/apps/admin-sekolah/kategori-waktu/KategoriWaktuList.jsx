import { useState } from "react";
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
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Alerts from "src/components/alerts/Alerts";
import PageContainer from "src/components/container/PageContainer";
import { KolomCari } from "src/components/ui/Alat";
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from "src/components/ui/Keadaan";
import KepalaHalaman from "src/components/ui/KepalaHalaman";
import KategoriWaktuKartu from "src/apps/admin-sekolah/kategori-waktu/List/KategoriWaktuKartu";
import { BingkaiData, SubInfo, TombolTambah } from "src/apps/admin-sekolah/data-sekolah/bagian";
import { susunKategori } from "src/apps/admin-sekolah/kalender-waktu/aturan";
import { opsiSemuaWaktu } from "src/apps/admin-sekolah/kalender-waktu/kueri";
import "src/apps/admin-sekolah/kalender-waktu/kalenderWaktu.css";
import axiosInstance from "src/utils/axiosInstance";
import { useLayar } from 'src/portals/konteksLayar';

const fetchKategoriWaktu = async () => {
    try {
        const response = await axiosInstance.get('/api/v1/admin-sekolah/kategori-waktu');
        return response.data.data;
    } catch (error) {
        if (process.env.NODE_ENV !== 'production') {
            console.error('Error fetching kategori waktu:', error);
        }
        throw new Error('Terjadi kesalahan saat mengambil data kategori waktu. Silakan coba lagi.');
    }
};

const INFO_KATEGORI = 'Hanya jam berkategori KBM (kegiatan belajar mengajar) yang bisa diisi mata pelajaran. Berapa kali dipakai, total waktu, hari, dan jam dihitung dari menu Jam Pelajaran.';

const KategoriWaktuList = () => {
    const [cari, setCari] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [deleteKategoriWaktu, setDeleteKategoriWaktu] = useState(null);
    const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
    const navigate = useNavigate();
    const layar = useLayar('kategori-waktu');

    const { data: kategoriWaktu = [], isLoading, isError, error: queryError, refetch } = useQuery({
        queryKey: ['kategoriWaktu'],
        queryFn: fetchKategoriWaktu
    });
    const waktu = useQuery(opsiSemuaWaktu);
    const queryClient = useQueryClient();

    const deleteMutation = useMutation({
        mutationFn: async (id) => {
            const response = await axiosInstance.delete(`/api/v1/admin-sekolah/kategori-waktu/${id}`);
            return response.data;
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ['kategoriWaktu'] });
            setSuccess(data.msg || "Kategori waktu berhasil dihapus");
            setTimeout(() => {
              setSuccess("");
            }, 3000);
        },
        onError: (error) => {
            const errorDetails = error.response?.data?.errors || []; 
            const errorMsg = error.response?.data?.msg || 'Terjadi kesalahan saat menghapus kategori waktu';
            if (errorDetails.length > 0) {
                setError(errorDetails.join(', '));
            } else {
                setError(errorMsg);
            }
            setSuccess('');
            setTimeout(() => setError(''), 3000); 
        }
    });

    const handleAdd = () => {
        navigate('/dashboard/admin-sekolah/kategori-waktu/tambah-kategori')
    };

    const handleEdit = (id) => {
        navigate(`/dashboard/admin-sekolah/kategori-waktu/edit/${id}`);
    }

    const handleDelete = async () => {
        if (!deleteKategoriWaktu) {
          setError("Kategori waktu tidak ditemukan");
        return;
        }
        deleteMutation.mutate(deleteKategoriWaktu);
        setConfirmDialogOpen(false);
        setDeleteKategoriWaktu(null);
    };
    
    const handleOpenConfirmDialog = (id) => {
        setDeleteKategoriWaktu(id);
        setConfirmDialogOpen(true);
    };
    
    const handleCloseConfirmDialog = () => {
        setConfirmDialogOpen(false);
        setDeleteKategoriWaktu(null);
    };

    const kata = layar.bacaSaja ? '' : cari.trim().toLowerCase();
    const daftarWaktu = Array.isArray(waktu.data) && !waktu.isError ? waktu.data : null;
    const entri = susunKategori(kategoriWaktu, daftarWaktu)
        .filter((e) => String(e.nama ?? '').toLowerCase().includes(kata));

    let isi;
    if (isLoading || waktu.isLoading) {
        isi = <KeadaanMuat teks="Memuat kategori waktu" />;
    } else if (isError) {
        isi = <KeadaanGagal judul="Kategori waktu gagal dimuat" pesan={queryError?.message} onUlang={() => refetch()} />;
    } else if (!kategoriWaktu.length) {
        isi = (
            <section className="kt">
                <KeadaanKosong
                    ikon="klsk"
                    judul="Belum ada kategori waktu"
                    teks={layar.boleh('tambah') ? 'Kategori waktu yang ditambahkan tampil di sini.' : 'Kategori waktu muncul setelah diisi oleh admin sekolah.'}
                />
            </section>
        );
    } else {
        isi = (
            <>
                {waktu.isError && (
                    <KeadaanGagal judul="Jam pelajaran gagal dimuat" pesan={waktu.error?.message} onUlang={() => waktu.refetch()} />
                )}
                {!layar.bacaSaja && (
                    <div className="ds-alat"><KolomCari nilai={cari} onUbah={setCari} petunjuk="Cari kategori waktu" label="Cari kategori waktu" /></div>
                )}
                {entri.length ? (
                    <div className="ktw-wadah">
                        <div className="ktw-kartu">
                            {entri.map((e) => (
                                <KategoriWaktuKartu
                                    key={e.kategori.id}
                                    entri={e}
                                    bacaSaja={layar.bacaSaja}
                                    onEdit={handleEdit}
                                    onHapus={handleOpenConfirmDialog}
                                />
                            ))}
                        </div>
                    </div>
                ) : (
                    <section className="kt"><KeadaanKosong ikon="cari" judul="Tidak ada kategori yang cocok" /></section>
                )}
            </>
        );
    }

    return (
        <PageContainer title="Kategori Waktu" description="Kategori Waktu">
            <Box sx={{ mb: -5 }}>
                <BingkaiData>
                    <KepalaHalaman
                        judul="Kategori Waktu"
                        sub={[(
                            <SubInfo
                                key="sub"
                                teks="Jenis waktu yang dipakai di jam pelajaran"
                                judul="Kategori waktu"
                                info={layar.bacaSaja
                                    ? `Halaman ini hanya untuk melihat. Kategori waktu diatur oleh admin sekolah. ${INFO_KATEGORI}`
                                    : INFO_KATEGORI}
                                sumber="Data kategori waktu dan jam pelajaran"
                            />
                        )]}
                    >
                        {layar.boleh('tambah') && <TombolTambah label="Tambah kategori" onClick={handleAdd} />}
                    </KepalaHalaman>
                    <Alerts error={error} success={success} />
                    {isi}
                </BingkaiData>
            </Box>
            <Dialog
                open={confirmDialogOpen}
                onClose={handleCloseConfirmDialog}
                maxWidth="sm"
                fullWidth
            >
                <DialogContent>
                <Typography variant="h5" align="center" sx={{ mt: 2, mb: 2 }}>
                    Hapus kategori waktu ini?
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

export default KategoriWaktuList;
