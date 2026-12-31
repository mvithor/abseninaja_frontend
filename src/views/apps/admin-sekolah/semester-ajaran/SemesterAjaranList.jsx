import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { Alert, Box } from "@mui/material";
import PageContainer from "src/components/container/PageContainer";
import { KolomCari } from "src/components/ui/Alat";
import { KeadaanGagal, KeadaanKosong, KeadaanMuat } from "src/components/ui/Keadaan";
import KepalaHalaman from "src/components/ui/KepalaHalaman";
import RingkasanAjaran from "src/apps/admin-sekolah/tahun-ajaran/List/RingkasanAjaran";
import { BingkaiData, SubInfo, TombolTambah } from "src/apps/admin-sekolah/data-sekolah/bagian";
import { ringkasanAjaran, susunAjaran } from "src/apps/admin-sekolah/kalender-waktu/aturan";
import { opsiTahunAjaran } from "src/apps/admin-sekolah/kalender-waktu/kueri";
import "src/apps/admin-sekolah/kalender-waktu/kalenderWaktu.css";
import { hariIniSekolah } from "src/utils/waktuSekolah";
import SemesterAjaranTable from "src/apps/admin-sekolah/semester-ajaran/List/SemesterAjaranTable";
import DialogSalinSemester from "src/apps/admin-sekolah/semester-ajaran/salin/DialogSalinSemester";
import { keputusanUrlSalin, targetDialogSalin } from "src/apps/admin-sekolah/semester-ajaran/salin/salinSemester";
import { PARAM_SALIN } from "src/apps/admin-sekolah/semester-ajaran/aktivasiSemester";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import { useLayar } from 'src/portals/konteksLayar';

const SEMESTER_KOSONG = Object.freeze([]);

const fetchSemester = async () => {
  try {
    const response = await axiosInstance.get('/api/v1/admin-sekolah/semester-ajaran');
    return response.data.data;
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('Error fetching semester ajaran:', error);
    }
    throw new Error('Terjadi kesalahan saat mengambil data semester ajaran. Silakan coba lagi');
  }
};

const SemesterAjaranList = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();
  const layar = useLayar('semester-ajaran');
  // Waka hanya melihat pratinjau: tanpa tambah, ubah, dan tombol Salin.
  const hanyaPratinjau = !layar.boleh('salin');
  const [searchParams, setSearchParams] = useSearchParams();
  // baris target yang dialognya sedang terbuka (potret saat dibuka): muat ulang daftar di latar tidak menutup dialog
  const [targetSalin, setTargetSalin] = useState(null);
  const [peringatanSalin, setPeringatanSalin] = useState("");

  const { data: semester = SEMESTER_KOSONG, isLoading, isFetching, isError, error: queryError, refetch } = useQuery({
    queryKey: ['semester'],
    queryFn: fetchSemester
  });
  // tahun ajaran hanya untuk kartu angka dan judul kelompok; daftar semester tetap tampil bila gagal
  const tahun = useQuery(opsiTahunAjaran);
  const zona = useSelector((state) => state.user?.timezone_sekolah);

  // dialog salin dibuka dari aksi baris, atau dari ?salin=<id> (arahan form tambah/ubah semester)
  const urlSalin = keputusanUrlSalin({
    idUrl: searchParams.get(PARAM_SALIN),
    daftar: semester,
    // semester yang baru ditambahkan belum ada di cache lama: tunggu muat ulang (atau coba lagi bila gagal) lebih dulu
    memuat: isLoading || isFetching || isError,
  });

  // ?salin= ditangani SEKALI lalu dibuang dari riwayat (replace): Kembali dari Ubah Semester tidak membuka dialog lagi
  useEffect(() => {
    if (urlSalin.aksi !== "buka" && urlSalin.aksi !== "peringatan") return;
    if (urlSalin.aksi === "buka") setTargetSalin((sekarang) => sekarang ?? urlSalin.target);
    else setPeringatanSalin(urlSalin.peringatan);
    setSearchParams((sebelum) => {
      const berikut = new URLSearchParams(sebelum);
      berikut.delete(PARAM_SALIN);
      return berikut;
    }, { replace: true });
  }, [urlSalin.aksi, urlSalin.target, urlSalin.peringatan, setSearchParams]);

  const bukaSalin = (id) => {
    const { target } = targetDialogSalin({ idDialog: id, daftar: semester });
    if (target) setTargetSalin(target);
  };

  const tutupSalin = () => {
    setTargetSalin(null);
  };

  const handleAdd = () => {
    navigate('/dashboard/admin-sekolah/semester-ajaran/tambah');
  };

  const handleEdit = (id) => {
    navigate(`/dashboard/admin-sekolah/semester-ajaran/edit/${id}`);
  };

  const kata = searchQuery.trim().toLowerCase();
  const tersaring = kata
    ? semester.filter((row) => {
      const namaTahun = (row?.TahunAjaran?.tahun_ajaran || "").toLowerCase();
      const sem = (row?.semester || "").toLowerCase();
      return namaTahun.includes(kata) || sem.includes(kata);
    })
    : semester;
  const daftarTahun = Array.isArray(tahun.data) && !tahun.isError ? tahun.data : null;
  const hariIni = hariIniSekolah(zona);
  const kelompok = susunAjaran(daftarTahun, tersaring).filter((t) => !kata || t.semester.length > 0);

  let isi;
  if (isLoading || tahun.isLoading) {
    isi = <KeadaanMuat teks="Memuat daftar semester" />;
  } else if (isError) {
    isi = <KeadaanGagal judul="Daftar semester gagal dimuat" pesan={queryError?.message} onUlang={() => refetch()} />;
  } else if (!semester.length && !daftarTahun?.length) {
    isi = (
      <section className="kt">
        <KeadaanKosong ikon="klsk" judul="Belum ada semester" teks="Semester yang ditambahkan tampil di sini." />
      </section>
    );
  } else {
    isi = (
      <>
        <RingkasanAjaran butir={ringkasanAjaran(daftarTahun, semester, hariIni)} />
        {tahun.isError && (
          <KeadaanGagal judul="Daftar tahun ajaran gagal dimuat" pesan={tahun.error?.message} onUlang={() => tahun.refetch()} />
        )}
        <section className="kt ds-daftar">
          <div className="ds-judul">
            <h2>Daftar semester</h2>
          </div>
          <div className="ds-alat">
            <KolomCari nilai={searchQuery} onUbah={setSearchQuery} petunjuk="Cari tahun ajaran atau semester" label="Cari tahun ajaran atau semester" />
          </div>
          {kelompok.length ? (
            <SemesterAjaranTable
              kelompok={kelompok}
              hariIni={hariIni}
              handleEdit={layar.boleh('ubah') ? handleEdit : undefined}
              handleSalin={bukaSalin}
              hanyaPratinjau={hanyaPratinjau}
              adaSemesterLain={semester.length > 1}
            />
          ) : (
            <KeadaanKosong ikon="cari" judul="Tidak ada semester yang cocok" />
          )}
        </section>
      </>
    );
  }

  return (
    <PageContainer title="Semester | Tahun Ajaran" description="Semester dan Tahun Ajaran">
      <Box sx={{ mb: -5 }}>
        <BingkaiData>
          <KepalaHalaman
            judul="Semester"
            sub={[(
              <SubInfo
                key="sub"
                teks="Semester di tiap tahun ajaran"
                judul="Semester"
                info="Aktif: sedang dipakai. Terkunci: datanya tidak bisa diubah lagi. Terbuka: masih bisa diubah. Salin semester: menyalin isi semester lain ke semester yang belum terkunci."
                sumber="Data tahun ajaran dan semester"
              />
            )]}
          >
            {layar.boleh('tambah') && <TombolTambah label="Tambah periode" onClick={handleAdd} />}
          </KepalaHalaman>

          {peringatanSalin && !isError && (
            <Alert severity="warning" onClose={() => setPeringatanSalin("")}>
              {peringatanSalin}
            </Alert>
          )}

          {isi}
        </BingkaiData>
      </Box>
      {targetSalin && (
        <DialogSalinSemester
          key={targetSalin.id}
          target={targetSalin}
          daftarSemester={semester}
          onTutup={tutupSalin}
          hanyaPratinjau={hanyaPratinjau}
        />
      )}
    </PageContainer>
  );
};

export default SemesterAjaranList;
