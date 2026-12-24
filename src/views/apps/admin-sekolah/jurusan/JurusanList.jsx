import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";
import PageContainer from "src/components/container/PageContainer";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { useLayar } from 'src/portals/konteksLayar';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import { KolomCari } from 'src/components/ui/Alat';
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from 'src/components/ui/Keadaan';
import JurusanKartu from 'src/apps/admin-sekolah/jurusan/List/JurusanKartu';
import { BingkaiData, SubInfo, TombolTambah } from 'src/apps/admin-sekolah/data-sekolah/bagian';
import { urutkanJurusan } from 'src/apps/admin-sekolah/data-sekolah/aturan';
import { opsiKelas } from 'src/apps/admin-sekolah/data-sekolah/kueri';

const fetchJurusanList = async () => {
  const res = await axiosInstance.get("/api/v1/admin-sekolah/jurusan");
  return Array.isArray(res.data?.data) ? res.data.data : [];
};

const JurusanList = () => {
  const [cari, setCari] = useState("");

  const navigate = useNavigate();
  const layar = useLayar('jurusan');

  const { data: jurusanList = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["jurusan-list"],
    queryFn: fetchJurusanList,
    refetchOnWindowFocus: false,
  });
  const kelas = useQuery(opsiKelas);
  const daftarKelas = kelas.data && !kelas.isError ? kelas.data : null;

  const q = cari.trim().toLowerCase();
  const tampil = urutkanJurusan(q ? jurusanList.filter((j) => (j.nama || "").toLowerCase().includes(q)) : jurusanList);

  const handleAdd = () => navigate("/dashboard/admin-sekolah/jurusan/tambah-jurusan");
  const handleEdit = (id) => navigate(`/dashboard/admin-sekolah/jurusan/edit/${id}`);
  const handleKelolaKajur = (id) => navigate(`/dashboard/admin-sekolah/jurusan/${id}/kepala-jurusan`);

  let isi;
  if (isLoading) {
    isi = <KeadaanMuat teks="Memuat daftar jurusan" />;
  } else if (isError) {
    isi = <KeadaanGagal judul="Daftar jurusan gagal dimuat" onUlang={() => refetch()} />;
  } else if (!jurusanList.length) {
    isi = (
      <section className="kt">
        <KeadaanKosong
          ikon="klsg"
          judul="Belum ada jurusan"
          teks={layar.boleh('tambah') ? 'Jurusan yang ditambahkan tampil di sini.' : 'Jurusan muncul setelah diisi oleh admin sekolah.'}
        />
      </section>
    );
  } else {
    isi = (
      <>
        {kelas.isError && <KeadaanGagal judul="Daftar kelas gagal dimuat" onUlang={() => kelas.refetch()} />}
        {!layar.bacaSaja && <div className="ds-alat"><KolomCari nilai={cari} onUbah={setCari} petunjuk="Cari nama jurusan" label="Cari nama jurusan" /></div>}
        {tampil.length ? (
          <div className="ds-wadah">
            <div className="ds-kartu ds-kartu-jurusan">
              {tampil.map((j) => (
                <JurusanKartu
                  key={j.id}
                  jurusan={j}
                  kelas={daftarKelas}
                  bacaSaja={layar.bacaSaja}
                  onLihat={(jurusanId) => navigate(layar.alamat('kelas'), { state: { jurusanId } })}
                  onEdit={handleEdit}
                  onKepala={handleKelolaKajur}
                />
              ))}
            </div>
          </div>
        ) : (
          <section className="kt"><KeadaanKosong ikon="cari" judul="Tidak ada jurusan yang cocok" /></section>
        )}
      </>
    );
  }

  return (
    <PageContainer title="Jurusan" description="Kelola Jurusan">
      <Box sx={{ mb: -5 }}>
        <BingkaiData>
          <KepalaHalaman
            judul="Jurusan"
            sub={[(
              <SubInfo
                key="sub"
                teks="Jurusan dan kepala jurusan tahun ajaran aktif"
                judul="Jurusan"
                info={layar.bacaSaja
                  ? 'Halaman ini hanya untuk melihat. Jurusan dan kepala jurusan diatur oleh admin sekolah. Jumlah kelas dan murid dihitung dari daftar kelas.'
                  : 'Jumlah kelas dan murid dihitung dari daftar kelas.'}
                sumber="Data jurusan, kepala jurusan, dan kelas tahun ajaran aktif"
              />
            )]}
          >
            {layar.boleh('tambah') && <TombolTambah label="Tambah jurusan" onClick={handleAdd} />}
          </KepalaHalaman>
          {isi}
        </BingkaiData>
      </Box>
    </PageContainer>
  );
};

export default JurusanList;
