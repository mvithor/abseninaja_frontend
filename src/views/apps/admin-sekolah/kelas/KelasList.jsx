import { useEffect, useReducer, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Dialog,
  DialogContent,
  DialogActions,
  Button,
  CircularProgress
} from "@mui/material";
import Alerts from "src/components/alerts/Alerts";
import PageContainer from "src/components/container/PageContainer";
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
  buatPermintaanHapusKelas,
  perluMuatUlangSetelahGalatHapus,
} from "src/components/hapus/permintaanHapus";
import KelasTable from "src/apps/admin-sekolah/kelas/List/KelasTable";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import BarisPerHalaman from "src/components/ui/BarisPerHalaman.jsx";
import { BARIS_AWAL, potongHalaman } from "src/components/ui/barisPerHalaman.js";
import KepalaHalaman from "src/components/ui/KepalaHalaman";
import KeteranganSumber from "src/components/ui/KeteranganSumber";
import { KolomCari, Segmen } from "src/components/ui/Alat";
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from "src/components/ui/Keadaan";
import KartuAngka from "src/components/ui/KartuAngka";
import { BingkaiData, TombolTambah } from "src/apps/admin-sekolah/data-sekolah/bagian";
import PilihSatu from "src/apps/admin-sekolah/data-sekolah/PilihSatu";
import {
  petaWali, pilihanJurusan, ringkasanKelas, saringKelas, teksAngka, tingkatKelas, unik, urutkanKelas,
} from "src/apps/admin-sekolah/data-sekolah/aturan";
import { opsiKelas, opsiWaliKelas } from "src/apps/admin-sekolah/data-sekolah/kueri";
import { opsiJurusanAktif } from "src/apps/waka-kurikulum/akses/aksesWaka";
import { bacaHasilHapus, bacaPenolakanHapus } from "src/utils/penolakanHapus";
import { usangkanOpsiKelas } from 'src/apps/admin-sekolah/opsiDropdown';
import { useLayar } from 'src/portals/konteksLayar';

const KelasList = () => {
    const lokasi = useLocation();
    const [halaman, setHalaman] = useState(0);
    const [perHalaman, setPerHalaman] = useState(BARIS_AWAL);
    // Dari kartu tingkat atau jurusan datang dengan saringan; dari menu kosong.
    const [saring, setSaring] = useState(() => ({
        q: '', tingkat: lokasi.state?.tingkat ?? '', jurusanId: String(lokasi.state?.jurusanId ?? ''),
    }));
    const [error, setError] = useState("");
    const [hapusState, dispatchHapus] = useReducer(
        reducerHapusSederhana,
        KEADAAN_AWAL_HAPUS_SEDERHANA,
    );
    const kunciHapusRef = useRef(false);
    const pewaktuSuksesRef = useRef(null);
    const [kelulusanTarget, setKelulusanTarget] = useState(null); // { id, nama_kelas }
    const [kelulusanDialogOpen, setKelulusanDialogOpen] = useState(false);
    const navigate = useNavigate();
    const layar = useLayar('kelas');

    useEffect(() => () => clearTimeout(pewaktuSuksesRef.current), []);

    const jadwalBersihkanSukses = (durasi = DURASI_PESAN_SUKSES_HAPUS) => {
        clearTimeout(pewaktuSuksesRef.current);
        pewaktuSuksesRef.current = setTimeout(() => {
            dispatchHapus({ type: 'PEWAKTU_SUKSES_HABIS' });
        }, durasi);
    };

    const { data: kelas = [], isLoading, isError, error: queryError, refetch } = useQuery(opsiKelas);
    const wali = useQuery(opsiWaliKelas);
    const fiturJurusan = useQuery(opsiJurusanAktif(axiosInstance));
      const queryClient = useQueryClient();

      const kelulusanMutation = useMutation({
        mutationFn: async (id) => {
          const response = await axiosInstance.post(`/api/v1/admin-sekolah/kelas/${id}/kelulusan`);
          return response.data;
        },
        onSuccess: (data) => {
          queryClient.invalidateQueries({ queryKey: ['kelas'] });
          usangkanOpsiKelas(queryClient);
          dispatchHapus({
            type: 'SET_SUKSES',
            pesan: data.msg || 'Kelas berhasil ditandai lulus. Seluruh siswa dipindahkan ke data alumni.',
          });
          jadwalBersihkanSukses(4000);
        },
        onError: (error) => {
          const msg = error.response?.data?.msg || 'Terjadi kesalahan saat memproses kelulusan';
          setError(msg);
          setTimeout(() => setError(''), 3000);
        },
      });

      const deleteMutation = useMutation({
        ...OPSI_MUTASI_HAPUS,
        mutationFn: async (id) => {
            const { url } = buatPermintaanHapusKelas(id);
            const response = await axiosInstance.delete(url);
            return response.data;
        },
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: ['kelas'] });
          usangkanOpsiKelas(queryClient);
            const hasil = bacaHasilHapus(data, { pesanBawaan: "Kelas berhasil dihapus" });
            dispatchHapus({ type: 'HAPUS_BERHASIL', pesan: hasil.pesan });
            setError("");
            jadwalBersihkanSukses();
        },
        onError: (err) => {
            const pesanBawaan = pesanBawaanGalatHapus(err, 'Terjadi kesalahan saat menghapus kelas');
            const penolakan = bacaPenolakanHapus(err, { pesanBawaan });
            clearTimeout(pewaktuSuksesRef.current);
            dispatchHapus({ type: 'HAPUS_GALAT', galat: penolakan });
            setError('');
            if (perluMuatUlangSetelahGalatHapus(penolakan)) {
                queryClient.invalidateQueries({ queryKey: ['kelas'] });
          usangkanOpsiKelas(queryClient);
            }
        },
        onSettled: () => {
            kunciHapusRef.current = false;
        },
    });

    const ubahSaring = (ubah) => {
        setSaring((lama) => ({ ...lama, ...ubah }));
        setHalaman(0);
    };

    const handleAdd = () => {
        navigate('/dashboard/admin-sekolah/kelas/tambah-kelas')
    };

    const handleEdit = (id) => {
        navigate(`/dashboard/admin-sekolah/kelas/edit/${id}`)
    };

    const handleDetail = (id) => {
        navigate(`/dashboard/admin-sekolah/kelas/detail/${id}`)
    }

    const handleLulus = (id, nama_kelas) => {
        setKelulusanTarget({ id, nama_kelas });
        setKelulusanDialogOpen(true);
    };

    const handleConfirmLulus = () => {
        if (!kelulusanTarget) return;
        kelulusanMutation.mutate(kelulusanTarget.id);
        setKelulusanDialogOpen(false);
        setKelulusanTarget(null);
    };

    const handleCloseKelulusanDialog = () => {
        setKelulusanDialogOpen(false);
        setKelulusanTarget(null);
    };

    const handleDelete = () => {
        const keputusan = putuskanHapusSederhana({
            idSasaran: hapusState.idSasaran,
            memproses: deleteMutation.isPending,
            terkunci: kunciHapusRef.current,
        });
        if (!keputusan.kirim) {
            if (keputusan.alasan === 'TIDAK_ADA_SASARAN') {
                setError("Kelas tidak ditemukan");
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
    
    const semua = urutkanKelas(kelas);
    // Daftar wali yang belum atau gagal dimuat = tidak diketahui, bukan "belum ada wali".
    const peta = wali.data && !wali.isError ? petaWali(wali.data) : null;
    const tampilJurusan = fiturJurusan.data?.enabled === true;
    // Pilihan yang sudah hilang dari data kembali ke "Semua", supaya label dan isi daftar sama.
    const jurusanHilang = semua.length > 0 && saring.jurusanId !== ''
        && !pilihanJurusan(semua).some(([id]) => id === saring.jurusanId);
    const tingkatHilang = semua.length > 0 && saring.tingkat !== '' && !semua.map(tingkatKelas).includes(saring.tingkat);
    if (jurusanHilang || tingkatHilang) {
        setSaring((lama) => ({ ...lama, ...(jurusanHilang && { jurusanId: '' }), ...(tingkatHilang && { tingkat: '' }) }));
    }
    const aktif = { ...saring, jurusanId: tampilJurusan ? saring.jurusanId : '' };
    const ringkas = ringkasanKelas(semua, peta);
    const cocok = saringKelas(semua, aktif, peta);
    const halamanAman = perHalaman < 0 ? 0 : Math.min(halaman, Math.max(0, Math.ceil(cocok.length / perHalaman) - 1));
    const tahun = wali.data?.[0]?.tahun_ajaran;
    const info = layar.bacaSaja
        ? 'Halaman ini hanya untuk melihat. Kelas dan wali kelas diatur oleh admin sekolah. Daftar nama murid tidak dibuka untuk Waka.'
        : 'Jumlah murid dihitung dari murid berstatus aktif.';
    const tanpaWali = ringkas.tanpaWali;
    const ketTanpaWali = tanpaWali === null ? 'Data wali kelas belum dapat dimuat'
        : tanpaWali.length ? `${tanpaWali.slice(0, 2).join(', ')}${tanpaWali.length > 2 ? ' dan lainnya' : ''}` : 'Semua kelas sudah punya';

    let isi;
    if (isLoading) {
        isi = <KeadaanMuat teks="Memuat daftar kelas" />;
    } else if (isError) {
        isi = <KeadaanGagal judul="Daftar kelas gagal dimuat" pesan={queryError?.message} onUlang={() => refetch()} />;
    } else if (!semua.length) {
        isi = (
            <section className="kt">
                <KeadaanKosong
                    ikon="klsg"
                    judul="Belum ada kelas"
                    teks={layar.boleh('tambah') ? 'Kelas yang ditambahkan tampil di sini.' : 'Kelas muncul setelah diisi oleh admin sekolah.'}
                />
            </section>
        );
    } else {
        isi = (
            <>
                <div className="bm-kpi">
                    <KartuAngka
                        label="Jumlah kelas"
                        angka={ringkas.jumlah}
                        keterangan={tampilJurusan ? `${ringkas.tingkat} tingkat, ${ringkas.jurusan} jurusan` : `${ringkas.tingkat} tingkat`}
                    />
                    <KartuAngka label="Jumlah murid" angka={teksAngka(ringkas.total)} keterangan="Di semua kelas" />
                    <KartuAngka
                        label="Rata-rata per kelas"
                        angka={teksAngka(ringkas.rata)}
                        keterangan={ringkas.rata === null ? 'Belum diketahui' : `Antara ${ringkas.terkecil} dan ${ringkas.terbesar} murid`}
                    />
                    <KartuAngka label="Belum ada wali kelas" angka={tanpaWali === null ? '-' : tanpaWali.length} keterangan={ketTanpaWali} />
                </div>
                <section className="kt ds-daftar">
                    <div className="ds-judul">
                        <div className="ds-lbl">
                            <h2>Daftar kelas</h2>
                            <KeteranganSumber judul="Data kelas" teks={info} sumber="Data kelas dan wali kelas tahun ajaran aktif" />
                        </div>
                    </div>
                    <div className="ds-bilah">
                        <div className={tampilJurusan ? 'ds-saring' : 'ds-saring tanpa-jurusan'}>
                            <KolomCari
                                nilai={saring.q}
                                onUbah={(q) => ubahSaring({ q })}
                                petunjuk="Cari kelas atau wali kelas"
                                label="Cari kelas atau wali kelas"
                            />
                            {tampilJurusan && (
                                <PilihSatu
                                    id="kelas-jurusan"
                                    label="Jurusan"
                                    nilai={saring.jurusanId}
                                    opsi={[['', 'Semua jurusan'], ...pilihanJurusan(semua)]}
                                    onPilih={(jurusanId) => ubahSaring({ jurusanId })}
                                />
                            )}
                            <Segmen
                                label="Tingkat"
                                nilai={saring.tingkat}
                                onPilih={(tingkat) => ubahSaring({ tingkat })}
                                opsi={['', ...unik(semua.map(tingkatKelas))].map((t) => ({
                                    nilai: t, label: t || 'Semua', jumlah: semua.filter((k) => !t || tingkatKelas(k) === t).length,
                                }))}
                            />
                        </div>
                    </div>
                    {cocok.length ? (
                        <>
                            <KelasTable
                                kelas={potongHalaman(cocok, halamanAman, perHalaman)}
                                peta={peta}
                                tampilJurusan={tampilJurusan}
                                bacaSaja={layar.bacaSaja}
                                onJadwal={layar.ada('jadwal-mapel') ? (id) => navigate(`${layar.alamat('jadwal-mapel')}?kelas_id=${id}`) : undefined}
                                onDetail={handleDetail}
                                onEdit={handleEdit}
                                onLulus={handleLulus}
                                onHapus={handleOpenConfirmDialog}
                            />
                            <BarisPerHalaman
                                total={cocok.length}
                                halaman={halamanAman}
                                perHalaman={perHalaman}
                                onHalaman={setHalaman}
                                onPerHalaman={(n) => { setPerHalaman(n); setHalaman(0); }}
                            />
                        </>
                    ) : (
                        <KeadaanKosong ikon="cari" judul="Tidak ada kelas yang cocok" teks="Coba kata lain atau atur ulang saringan.">
                            <button type="button" className="dabt lunak" onClick={() => ubahSaring({ q: '', tingkat: '', jurusanId: '' })}>
                                Atur ulang saringan
                            </button>
                        </KeadaanKosong>
                    )}
                </section>
            </>
        );
    }

    return (
        <PageContainer title="Kelas" description="Data Kelas">
            <Box sx={{ mb: -5 }}>
                <BingkaiData>
                    <KepalaHalaman
                        judul="Kelas"
                        sub={[`Kelas, wali kelas, dan jumlah murid${tahun ? ` tahun ajaran ${tahun}` : ''}`]}
                    >
                        {layar.boleh('tambah') && <TombolTambah label="Tambah kelas" onClick={handleAdd} />}
                    </KepalaHalaman>
                    <Alerts error={error} success={hapusState.pesanSukses}/>
                    <PanelPenolakanHapus
                        penolakan={hapusState.penolakan}
                        onTutup={() => dispatchHapus({ type: 'TUTUP_PENOLAKAN' })}
                    />
                    {isi}
                </BingkaiData>
            </Box>
            {/* Dialog Konfirmasi Kelulusan */}
            <Dialog open={kelulusanDialogOpen} onClose={handleCloseKelulusanDialog} maxWidth="sm" fullWidth>
                <DialogContent>
                    <Typography variant="h5" align="center" sx={{ mt: 2, mb: 1 }}>
                        Tandai Kelas Lulus
                    </Typography>
                    <Typography variant="body2" align="center" color="text.secondary" sx={{ mb: 1 }}>
                        Kelas: <strong>{kelulusanTarget?.nama_kelas}</strong>
                    </Typography>
                    <Typography variant="body2" align="center" color="error" sx={{ mb: 2 }}>
                        Tindakan ini bersifat permanen. Seluruh siswa di kelas ini akan ditandai lulus,
                        akun mereka dinonaktifkan, dan data dipindahkan ke Manajemen Alumni.
                        Siswa tidak akan muncul lagi di daftar kelas dan daftar siswa aktif.
                    </Typography>
                </DialogContent>
                <DialogActions sx={{ justifyContent: 'center', mb: 2 }}>
                    <Button sx={{ mr: 2 }} variant="outlined" color="secondary" onClick={handleCloseKelulusanDialog}>
                        Batal
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleConfirmLulus}
                        disabled={kelulusanMutation.isPending}
                        sx={{ color: '#fff', backgroundColor: '#973BE0', '&:hover': { backgroundColor: '#7d2dbd' } }}
                    >
                        {kelulusanMutation.isPending ? <CircularProgress size={24} /> : 'Ya, Tandai Lulus'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Dialog Konfirmasi Hapus */}
            <Dialog
                open={hapusState.dialogTerbuka}
                onClose={handleCloseConfirmDialog}
                disableEscapeKeyDown={deleteMutation.isPending}
                maxWidth="sm"
                fullWidth
            >
                <DialogContent>
                <Typography variant="h5" align="center" sx={{ mt: 2, mb: 2 }}>
                    Hapus kelas ini?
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

export default KelasList;