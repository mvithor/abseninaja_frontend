import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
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
import KeteranganSumber from "src/components/ui/KeteranganSumber";
import HariKartu from "src/apps/admin-sekolah/Hari/List/HariKartu";
import HariTable from "src/apps/admin-sekolah/Hari/List/HariTable";
import { pisahkanHari } from "src/apps/admin-sekolah/Hari/aturanHari";
import { BingkaiData, SubInfo, TombolTambah } from "src/apps/admin-sekolah/data-sekolah/bagian";
import { susunHari } from "src/apps/admin-sekolah/kalender-waktu/aturan";
import { opsiSemuaWaktu } from "src/apps/admin-sekolah/kalender-waktu/kueri";
import "src/apps/admin-sekolah/kalender-waktu/kalenderWaktu.css";
import axiosInstance from "src/utils/axiosInstance";
import { hariIniSekolah } from "src/utils/waktuSekolah";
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

const INFO_HARI = 'KBM: kegiatan belajar mengajar. Pulang Cepat: tetap KBM, tetapi pulang lebih awal. Ekstrakurikuler: tanpa KBM, hanya kegiatan. Jam belajar dan jumlah jam pelajaran diambil dari menu Jam Pelajaran. Tanggal libur dicatat di Agenda Akademik.';

const HariList = () => {
    const [cari, setCari] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [deleteHari, setDeleteHari] = useState(null);
    const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
    const navigate = useNavigate();
    const layar = useLayar('hari');
    const queryClient = useQueryClient();
    const zona = useSelector((state) => state.user?.timezone_sekolah);

    const { data: hari = [], isLoading, isError, error: queryError, refetch } = useQuery({
        queryKey: ['hari'],
        queryFn: fetchHari
    });
    const waktu = useQuery(opsiSemuaWaktu);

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

    const kata = layar.bacaSaja ? '' : cari.trim().toLowerCase();
    const cocok = (nama) => String(nama ?? '').toLowerCase().includes(kata);
    const { pola, lama } = pisahkanHari(hari);
    const lamaTampil = lama.filter((h) => cocok(h.nama_hari));
    const daftarWaktu = Array.isArray(waktu.data) && !waktu.isError ? waktu.data : null;
    const kartu = susunHari(pola, daftarWaktu, hariIniSekolah(zona)).filter((k) => cocok(k.nama));

    let isi;
    if (isLoading || waktu.isLoading) {
        isi = <KeadaanMuat teks="Memuat pola hari" />;
    } else if (isError) {
        isi = <KeadaanGagal judul="Data hari gagal dimuat" pesan={queryError?.message} onUlang={() => refetch()} />;
    } else {
        isi = (
            <>
                {waktu.isError && (
                    <KeadaanGagal judul="Jam pelajaran gagal dimuat" pesan={waktu.error?.message} onUlang={() => waktu.refetch()} />
                )}
                {!layar.bacaSaja && hari.length > 0 && (
                    <div className="ds-alat"><KolomCari nilai={cari} onUbah={setCari} petunjuk="Cari hari" label="Cari hari" /></div>
                )}
                {!pola.length && (
                    <section className="kt">
                        <KeadaanKosong
                            ikon="klsk"
                            judul="Belum ada hari"
                            teks={`Selama belum diisi${layar.bacaSaja ? ' admin sekolah' : ''}, sistem menganggap Senin sampai Sabtu hari belajar dan Minggu libur.`}
                        />
                    </section>
                )}
                {pola.length > 0 && kartu.length > 0 && (
                    <div className="hr-wadah">
                        <div className="hr-kartu">
                            {kartu.map((k) => (
                                <HariKartu key={k.kunci} hari={k} bacaSaja={layar.bacaSaja} onEdit={handleEdit} onHapus={handleOpenConfirmDialog} />
                            ))}
                        </div>
                    </div>
                )}
                {kata && !kartu.length && !lamaTampil.length && (
                    <section className="kt"><KeadaanKosong ikon="cari" judul="Tidak ada hari yang cocok" /></section>
                )}
                {lamaTampil.length > 0 && (
                    <section className="kt ds-daftar">
                        <div className="ds-judul">
                            <div className="ds-lbl">
                                <h2>Tanggal khusus lama</h2>
                                <KeteranganSumber
                                    judul="Tanggal khusus lama"
                                    teks="Baris bertanggal khusus yang dibuat sebelum ada Agenda Akademik, dan masih dibaca sistem. Tanggal khusus yang baru dicatat di Agenda Akademik."
                                    sumber="Data hari"
                                />
                            </div>
                            {layar.ada('agenda-akademik') && (
                                <Link className="dabt lunak" to={layar.alamat('agenda-akademik')}>Buka Agenda Akademik</Link>
                            )}
                        </div>
                        <HariTable
                            bacaSaja={layar.bacaSaja}
                            hari={lamaTampil}
                            handleEdit={handleEdit}
                            handleDelete={handleOpenConfirmDialog}
                        />
                    </section>
                )}
            </>
        );
    }

    return (
        <PageContainer title="Hari" description="Hari">
            <Box sx={{ mb: -5 }}>
                <BingkaiData>
                    <KepalaHalaman
                        judul="Hari"
                        sub={[(
                            <SubInfo
                                key="sub"
                                teks="Pola hari sekolah dalam sepekan"
                                judul="Hari"
                                info={layar.bacaSaja ? `Halaman ini hanya untuk melihat. Hari diatur oleh admin sekolah. ${INFO_HARI}` : INFO_HARI}
                                sumber="Data hari dan jam pelajaran"
                            />
                        )]}
                    >
                        {layar.boleh('tambah') && <TombolTambah label="Tambah hari" onClick={handleAdd} />}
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
