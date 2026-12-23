import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import { useToast } from "src/apps/admin-sekolah/dasbor/umum/konteksToast";
import CatatanInternal from "src/apps/guru-bk/pengaduan/Detail/CatatanInternal";
import IsiPengaduan from "src/apps/guru-bk/pengaduan/Detail/IsiPengaduan";
import KelolaPengaduanPanel from "src/apps/guru-bk/pengaduan/Detail/KelolaPengaduanPanel";
import LaciPengaduan from "src/apps/guru-bk/pengaduan/Detail/LaciPengaduan";
import PercakapanPelapor from "src/apps/guru-bk/pengaduan/Detail/PercakapanPelapor";
import { STATUS_AKTIF, URL_PENGADUAN } from "src/apps/guru-bk/pengaduan/pengaduanUtil";
import BilahGalatBk from "src/apps/guru-bk/tampilan/BilahGalatBk";
import { RangkaBaris } from "src/apps/guru-bk/tampilan/potonganBk";
import { aksesDitolak, belumTerbukti, cobaUlangBk } from "src/components/jurnal-bk/aksesBk";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import axiosInstance from "src/utils/axiosInstance";

// Isi laci rincian pengaduan di atas papan (rute /pengaduan/:id).
const PengaduanDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { search, state } = useLocation();
  const timezone = useSchoolTimezone();
  const toast = useToast();
  const [kabar, setKabar] = useState("");
  const safeId = useMemo(() => (id && isUUID(id) ? id : null), [id]);
  const { data: konteks } = useKonteksBk();

  useEffect(() => {
    if (!safeId) navigate(URL_PENGADUAN);
  }, [safeId, navigate]);

  const kueri = useQuery({
    queryKey: ["bk-pengaduan-detail", safeId],
    queryFn: async () => (await axiosInstance.get(`${BK_API}/pengaduan/${safeId}`)).data?.data,
    enabled: !!safeId,
    refetchInterval: 30_000, // balasan pelapor bisa masuk saat laci terbuka
    gcTime: 0, // isi pengaduan tidak disimpan sesudah laci ditutup
    retry: cobaUlangBk,
  });
  const { data, isError, error, refetch } = kueri;
  const ditolak = isError && aksesDitolak(error);
  const p = ditolak ? undefined : data;

  // Ditolak (juga saat polling): pengaduan ditugaskan ulang ke BK lain atau di luar lingkup. Kembali ke kotak masuk.
  useEffect(() => {
    if (ditolak) {
      navigate(`${URL_PENGADUAN}${search}`, {
        replace: true,
        state: { pesan: "Pengaduan tidak ditemukan atau sudah tidak ditugaskan ke akun ini." },
      });
    }
  }, [ditolak, navigate, search]);

  const tampilPesan = (pesan) => {
    setKabar(`${pesan.judul}. ${pesan.teks || ""}`.trim());
    toast(pesan);
  };
  const tutup = () => navigate(`${URL_PENGADUAN}${search}`);
  // Formulir Catat Penanganan di dalam laci belum dibuat: tempatnya di sini, sementara memakai halaman tambah jurnal.
  const catatJurnal = () => navigate(`/dashboard/guru-bk/jurnal/tambah?pengaduan=${p.id}`);

  return (
    <LaciPengaduan kode={p?.kode_tiket} judul="Detail pengaduan" kabar={kabar} onTutup={tutup}>
      {p ? (
        <>
          <IsiPengaduan pengaduan={p} timezone={timezone} />
          <KelolaPengaduanPanel
            key={`kelola-${p.id}`}
            pengaduan={p}
            isKoordinator={Boolean(konteks?.is_koordinator)}
            bkId={konteks?.id}
            awalTutup={Boolean(state?.tutup)}
            onPesan={tampilPesan}
            onCatatJurnal={catatJurnal}
          />
          <PercakapanPelapor key={p.id} pengaduan={p} timezone={timezone} bisaBalas={STATUS_AKTIF.includes(p.status?.kode)} />
          <CatatanInternal key={`catatan-${p.id}`}pengaduan={p} timezone={timezone} />
        </>
      ) : belumTerbukti(kueri) && !ditolak ? (
        <BilahGalatBk judul="Rincian belum bisa dimuat" onCobaLagi={() => refetch()}>
          {error?.response?.data?.msg || "Periksa sambungan lalu muat ulang rincian ini."}
        </BilahGalatBk>
      ) : (
        <RangkaBaris jumlah={4} tinggi={96} />
      )}
    </LaciPengaduan>
  );
};

export default PengaduanDetail;
