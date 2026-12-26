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
  buatPermintaanHapusTingkat,
  perluMuatUlangSetelahGalatHapus,
} from "src/components/hapus/permintaanHapus";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { bacaHasilHapus, bacaPenolakanHapus } from "src/utils/penolakanHapus";
import { ambilTingkat, usangkanOpsiTingkat } from 'src/apps/admin-sekolah/opsiDropdown';
import { useLayar } from 'src/portals/konteksLayar';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import { KolomCari } from 'src/components/ui/Alat';
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from 'src/components/ui/Keadaan';
import TingkatKartu from 'src/apps/admin-sekolah/tingkat/List/TingkatKartu';
import { BingkaiData, SubInfo, TombolTambah } from 'src/apps/admin-sekolah/data-sekolah/bagian';
import { petaWali } from 'src/apps/admin-sekolah/data-sekolah/aturan';
import { opsiKelas, opsiWaliKelas } from 'src/apps/admin-sekolah/data-sekolah/kueri';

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
  const [error, setError] = useState("");
  const [cari, setCari] = useState("");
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

  // Urutan jenjang sudah dari server; tidak diurutkan ulang di layar.
  const { data: tingkat = [], isLoading, isError, error: queryError, refetch } = useQuery({
    queryKey: ['tingkatKelas'],
    queryFn: fetchTingkat
  });
  const kelas = useQuery(opsiKelas);
  const wali = useQuery(opsiWaliKelas);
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

  const kata = layar.bacaSaja ? '' : cari.trim().toLowerCase();
  const tampil = kata ? tingkat.filter((t) => t.nama_tingkat.toLowerCase().includes(kata)) : tingkat;
  const peta = wali.data && !wali.isError ? petaWali(wali.data) : null;
  const tahun = wali.data?.[0]?.tahun_ajaran;
  const daftarKelas = kelas.data && !kelas.isError ? kelas.data : null;

  let isi;
  if (isLoading) {
    isi = <KeadaanMuat teks="Memuat daftar tingkat" />;
  } else if (isError) {
    isi = <KeadaanGagal judul="Daftar tingkat gagal dimuat" pesan={queryError?.message} onUlang={() => refetch()} />;
  } else if (!tingkat.length) {
    isi = (
      <section className="kt">
        <KeadaanKosong
          ikon="klsg"
          judul="Belum ada tingkat"
          teks={layar.boleh('tambah') ? 'Tingkat yang ditambahkan tampil di sini.' : 'Tingkat muncul setelah diisi oleh admin sekolah.'}
        />
      </section>
    );
  } else {
    isi = (
      <>
        {kelas.isError && <KeadaanGagal judul="Daftar kelas gagal dimuat" onUlang={() => kelas.refetch()} />}
        {!layar.bacaSaja && <div className="ds-alat"><KolomCari nilai={cari} onUbah={setCari} petunjuk="Cari tingkat kelas" label="Cari tingkat kelas" /></div>}
        {tampil.length ? (
          <div className="ds-kartu">
            {tampil.map((t) => (
              <TingkatKartu
                key={t.id}
                tingkat={t}
                kelas={daftarKelas}
                peta={peta}
                bacaSaja={layar.bacaSaja}
                onLihat={(nama) => navigate(layar.alamat('kelas'), { state: { tingkat: nama } })}
                onEdit={handleEdit}
                onHapus={handleOpenConfirmDialog}
              />
            ))}
          </div>
        ) : (
          <section className="kt"><KeadaanKosong ikon="cari" judul="Tidak ada tingkat yang cocok" /></section>
        )}
      </>
    );
  }

  return (
    <PageContainer title="Tingkat Kelas" description="Tingkat Kelas">
        <Box sx={{ mb: -5 }}>
          <BingkaiData>
            <KepalaHalaman
              judul="Tingkat"
              sub={[(
                <SubInfo
                  key="sub"
                  teks={`Tingkat kelas di sekolah${tahun ? ` tahun ajaran ${tahun}` : ''}`}
                  judul="Tingkat"
                  info={layar.bacaSaja
                    ? 'Halaman ini hanya untuk melihat. Tingkat diatur oleh admin sekolah. Jumlah kelas, murid, dan wali kelas dihitung dari daftar kelas.'
                    : 'Jumlah kelas, murid, dan wali kelas dihitung dari daftar kelas.'}
                  sumber="Data tingkat, kelas, dan wali kelas tahun ajaran aktif"
                />
              )]}
            >
              {layar.boleh('tambah') && <TombolTambah label="Tambah tingkat" onClick={handleAdd} />}
            </KepalaHalaman>
            <Alerts error={error} success={hapusState.pesanSukses}/>
            <PanelPenolakanHapus
              penolakan={hapusState.penolakan}
              onTutup={() => dispatchHapus({ type: 'TUTUP_PENOLAKAN' })}
            />
            {isi}
          </BingkaiData>
        </Box>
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