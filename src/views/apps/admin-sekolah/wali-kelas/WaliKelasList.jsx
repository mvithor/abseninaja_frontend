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
import Alerts from "src/components/alerts/Alerts";
import DeleteButton from "src/components/button-group/DeleteButton";
import PageContainer from "src/components/container/PageContainer";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { usangkanOpsiRekap } from 'src/apps/admin-sekolah/opsiDropdown';
import { useLayar } from 'src/portals/konteksLayar';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import { KolomCari, Segmen } from 'src/components/ui/Alat';
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from 'src/components/ui/Keadaan';
import WaliKelasKartu from 'src/apps/admin-sekolah/wali-kelas/List/WaliKelasKartu';
import { BingkaiData, SubInfo, TombolTambah } from 'src/apps/admin-sekolah/data-sekolah/bagian';
import PilihSatu from 'src/apps/admin-sekolah/data-sekolah/PilihSatu';
import { pilihanJurusan, susunWaliKelas, tingkatKelas, unik } from 'src/apps/admin-sekolah/data-sekolah/aturan';
import { opsiKelas, opsiWaliKelas } from 'src/apps/admin-sekolah/data-sekolah/kueri';
import { opsiJurusanAktif } from 'src/apps/waka-kurikulum/akses/aksesWaka';

const WaliKelasList = () => {
    const [saring, setSaring] = useState({ q: '', tingkat: '', jurusanId: '' });
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [deleteWaliKelas, setDeleteWaliKelas] = useState(null);
    const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
    const navigate = useNavigate();
    const layar = useLayar('wali-kelas');
    const queryClient = useQueryClient();

    const { data: wali = [], isLoading, isError, error: queryError, refetch } = useQuery(opsiWaliKelas);
    const kelas = useQuery(opsiKelas);
    const fiturJurusan = useQuery(opsiJurusanAktif(axiosInstance));

    const deleteMutation = useMutation({
        mutationFn: async (id) => {
            const response = await axiosInstance.delete(`/api/v1/admin-sekolah/wali-kelas/${id}`);
            return response.data;
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ['waliKelas'] }); 
            usangkanOpsiRekap(queryClient);
            setSuccess(data.msg || "Wali kelas berhasil dihapus"); 
            setTimeout(() => {
                setSuccess("");
            }, 3000);
        },
        onError: (error) => {
            const errorDetails = error.response?.data?.errors || []; 
            const errorMsg = error.response?.data?.msg || 'Terjadi kesalahan saat menghapus data pegawai';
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
        navigate('/dashboard/admin-sekolah/wali-kelas/tambah-wali-kelas')
    };

    const handleEdit = (id) => {
        navigate(`/dashboard/admin-sekolah/wali-kelas/edit/${id}`);
    };

    const handleDelete = async () => {
        if (!deleteWaliKelas) {
            setError("Wali kelas tidak ditemukan");
            return;
        }
        deleteMutation.mutate(deleteWaliKelas);
        setConfirmDialogOpen(false);
        setDeleteWaliKelas(null);
    };

    const handleOpenConfirmDialog = (id) => {
        setDeleteWaliKelas(id);
        setConfirmDialogOpen(true);
    };

    const handleCloseConfirmDialog = () => {
        setConfirmDialogOpen(false);
        setDeleteWaliKelas(null);
    };

    const ubahSaring = (ubah) => setSaring((lama) => ({ ...lama, ...ubah }));
    const tampilJurusan = fiturJurusan.data?.enabled === true;
    const semua = susunWaliKelas(kelas.data ?? [], wali ?? []);
    // Pilihan yang sudah hilang dari data kembali ke "Semua", supaya label dan isi daftar sama.
    const jurusanHilang = (kelas.data?.length ?? 0) > 0 && saring.jurusanId !== ''
        && !pilihanJurusan(kelas.data).some(([id]) => id === saring.jurusanId);
    const tingkatHilang = semua.length > 0 && saring.tingkat !== '' && !semua.map((x) => tingkatKelas(x.kelas)).includes(saring.tingkat);
    if (jurusanHilang || tingkatHilang) {
        setSaring((lama) => ({ ...lama, ...(jurusanHilang && { jurusanId: '' }), ...(tingkatHilang && { tingkat: '' }) }));
    }
    const kata = saring.q.trim().toLowerCase();
    const jurusanId = tampilJurusan ? saring.jurusanId : '';
    const tampil = semua.filter(({ kelas: k, wali: w }) => (
        (!saring.tingkat || tingkatKelas(k) === saring.tingkat)
        && (!jurusanId || String(k.Jurusan?.id ?? k.jurusan_id) === jurusanId)
        && (!kata || [k.nama_kelas, w?.nama_wali_kelas].some((t) => t?.toLowerCase().includes(kata)))
    ));
    const tahun = wali?.[0]?.tahun_ajaran;

    let isi;
    if (isLoading || kelas.isLoading) {
        isi = <KeadaanMuat teks="Memuat daftar wali kelas" />;
    } else if (isError || kelas.isError) {
        isi = (
            <KeadaanGagal
                judul="Daftar wali kelas gagal dimuat"
                pesan={(queryError ?? kelas.error)?.message}
                onUlang={() => { refetch(); kelas.refetch(); }}
            />
        );
    } else if (!semua.length) {
        isi = (
            <section className="kt">
                <KeadaanKosong
                    ikon="klsg"
                    judul="Belum ada wali kelas"
                    teks={layar.boleh('tambah') ? 'Wali kelas yang ditambahkan tampil di sini.' : 'Wali kelas muncul setelah diisi oleh admin sekolah.'}
                />
            </section>
        );
    } else {
        isi = (
            <>
                <div className="ds-bilah">
                    <div className={tampilJurusan ? 'ds-saring' : 'ds-saring tanpa-jurusan'}>
                        <KolomCari
                            nilai={saring.q}
                            onUbah={(q) => ubahSaring({ q })}
                            petunjuk="Cari nama wali atau kelas"
                            label="Cari nama wali atau kelas"
                        />
                        {tampilJurusan && (
                            <PilihSatu
                                id="wali-jurusan"
                                label="Jurusan"
                                nilai={saring.jurusanId}
                                opsi={[['', 'Semua jurusan'], ...pilihanJurusan(kelas.data ?? [])]}
                                onPilih={(id) => ubahSaring({ jurusanId: id })}
                            />
                        )}
                        <Segmen
                            label="Tingkat"
                            nilai={saring.tingkat}
                            onPilih={(tingkat) => ubahSaring({ tingkat })}
                            opsi={['', ...unik(semua.map((x) => tingkatKelas(x.kelas)))].map((t) => ({
                                nilai: t, label: t || 'Semua', jumlah: semua.filter((x) => !t || tingkatKelas(x.kelas) === t).length,
                            }))}
                        />
                    </div>
                </div>
                {tampil.length ? (
                    <WaliKelasKartu
                        daftar={tampil}
                        tampilJurusan={tampilJurusan}
                        tanpaKontak={layar.disembunyikan('nomor-telepon')}
                        bacaSaja={layar.bacaSaja}
                        onTambah={handleAdd}
                        onEdit={handleEdit}
                        onHapus={handleOpenConfirmDialog}
                    />
                ) : (
                    <section className="kt">
                        <KeadaanKosong ikon="cari" judul="Tidak ada wali kelas yang cocok" teks="Coba kata lain atau atur ulang saringan.">
                            <button type="button" className="dabt lunak" onClick={() => ubahSaring({ q: '', tingkat: '', jurusanId: '' })}>
                                Atur ulang saringan
                            </button>
                        </KeadaanKosong>
                    </section>
                )}
            </>
        );
    }

    return (
        <PageContainer title="Wali kelas" description="Wali kelas">
            <Box sx={{ mb: -5 }}>
                <BingkaiData>
                    <KepalaHalaman
                        judul="Wali Kelas"
                        sub={[(
                            <SubInfo
                                key="sub"
                                teks={`Wali kelas${tahun ? ` tahun ajaran ${tahun}` : ' tahun ajaran aktif'}`}
                                judul="Wali kelas"
                                info={layar.disembunyikan('nomor-telepon')
                                    ? 'Halaman ini hanya untuk melihat. Wali kelas diatur oleh admin sekolah. Nomor telepon wali kelas disembunyikan untuk Waka.'
                                    : 'Kelas tanpa wali kelas tetap ditampilkan.'}
                                sumber="Data wali kelas dan kelas tahun ajaran aktif"
                            />
                        )]}
                    >
                        {layar.boleh('tambah') && <TombolTambah label="Tambah wali" onClick={handleAdd} />}
                    </KepalaHalaman>
                    <Alerts error={error} success={success}/>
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
                    Hapus data wali kelas ini?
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

export default WaliKelasList;
