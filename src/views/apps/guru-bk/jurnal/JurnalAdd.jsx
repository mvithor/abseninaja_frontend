import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, CircularProgress } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import Alerts from "src/components/alerts/Alerts";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import JurnalForm from "src/apps/guru-bk/jurnal/JurnalForm";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import { invalidasiJurnal } from "src/components/jurnal-bk/jurnalConfig";
import { aksesDitolak, cobaUlangBk } from "src/components/jurnal-bk/aksesBk";
import PeringatanMurid from "src/components/jurnal-bk/PeringatanMurid";
import { useKunciBuka } from "src/components/jurnal-bk/useKunciBuka";
import { useMuridTujuan } from "src/components/jurnal-bk/useMuridTujuan";
import { KATEGORI_KE_JURNAL } from "src/components/pengaduan-bk/pengaduanConfig";
import { parseTanggalYMD, pesanGalat } from "src/components/perangkat-ajar/perangkatAjarConfig";
import axiosInstance from "src/utils/axiosInstance";

const ambil = (path) => async () => (await axiosInstance.get(`${BK_API}${path}`)).data?.data;
const uuidAtauNull = (v) => (isUUID(v || "") ? v : null);

// Sumber isi awal (opsional). Murid dibawa lewat state router `muridTerpilih` ({ id }), bukan lewat URL; nama dan kelas
// diambil dari server. Lewat query string:
//   ?jadwal=<id>     "Catat hasil" sesi konseling: tanggal, jam, siswa, layanan, topik terisi; sesi jadi selesai
//   ?pengaduan=<id>  dari pengaduan anonim: kategori dan judul berkode tiket terisi; pengaduan jadi ditindaklanjuti.
//                    Teks pengaduan TIDAK disalin: kalimat pelapor bisa terbaca lewat jurnal dan ekspor profil.
const JurnalAdd = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const { pathname, search, state } = useLocation();
  const muridDibawa = state?.muridTerpilih;
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  // Dibaca sekali, lalu state riwayat peramban dibersihkan.
  const [siswaId] = useState(() => uuidAtauNull(muridDibawa?.id));
  useEffect(() => {
    if (muridDibawa) navigate(`${pathname}${search}`, { replace: true, state: null });
  }, [muridDibawa, pathname, search, navigate]);
  const jadwalId = uuidAtauNull(searchParams.get("jadwal"));
  const pengaduanId = uuidAtauNull(searchParams.get("pengaduan"));

  const tujuan = useMuridTujuan(siswaId);
  // Sesi konseling membawa muridnya: sama seperti murid tujuan, hanya jawaban sejak formulir dibuka yang dipakai.
  const bukaJadwal = useKunciBuka(jadwalId);
  const jadwalQ = useQuery({
    queryKey: ["bk-jadwal-detail", jadwalId, bukaJadwal],
    queryFn: ambil(`/jadwal/${jadwalId}`),
    enabled: !!jadwalId,
    gcTime: 0,
    retry: cobaUlangBk,
  });
  const pengaduanQ = useQuery({
    queryKey: ["bk-pengaduan-detail", pengaduanId],
    queryFn: ambil(`/pengaduan/${pengaduanId}`),
    enabled: !!pengaduanId,
  });

  // Luring saat jadwal belum pernah dijawab: formulir ditunggu, supaya isian sesi tidak datang terlambat.
  const sedangAmbil = tujuan.memuat || (jadwalQ.isPending && jadwalQ.fetchStatus === "paused") || jadwalQ.isLoading || pengaduanQ.isLoading;
  // Formulir yang sudah terpasang tidak dibongkar lagi oleh pemeriksaan ulang, supaya ketikan tidak hilang.
  const [terpasang, setTerpasang] = useState(false);
  if (!sedangAmbil && !terpasang) setTerpasang(true);
  const memuat = sedangAmbil && !terpasang;
  const jadwal = aksesDitolak(jadwalQ.error) ? undefined : jadwalQ.data;
  const jadwalGagal = Boolean(jadwalId) && !jadwal && Boolean(jadwalQ.isError);
  const pengaduan = pengaduanQ.data;

  const nilaiAwal = jadwal
    ? {
        tanggal: parseTanggalYMD(jadwal.tanggal),
        jam_mulai: jadwal.jam_mulai,
        jam_selesai: jadwal.jam_selesai,
        jenis_layanan: jadwal.jenis_layanan?.kode,
        judul: jadwal.topik,
      }
    : pengaduan
      ? {
          kategori: KATEGORI_KE_JURNAL[pengaduan.kategori?.kode],
          judul: `Tindak lanjut pengaduan ${pengaduan.kode_tiket}: ${pengaduan.kategori?.label}`,
          rahasia: true,
        }
      : {};
  // Kosong sampai akses terbukti; formulir mengikuti bila murid datang belakangan atau kemudian ditolak.
  const siswaAwal = jadwal?.siswa || (tujuan.murid ? [tujuan.murid] : []);

  const mutation = useMutation({
    mutationFn: async (payload) =>
      (await axiosInstance.post(`${BK_API}/jurnal`, { ...payload, jadwal_id: jadwalId || undefined, pengaduan_id: pengaduanId || undefined })).data,
    onSuccess: (data) => {
      invalidasiJurnal(queryClient);
      ["bk-jadwal", "bk-jadwal-detail", "bk-pengaduan", "bk-pengaduan-detail"].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      setError("");
      setSuccess(data?.msg || "Catatan penanganan berhasil disimpan");
      setTimeout(() => navigate(-1), 1200);
    },
    onError: (err) => {
      setSuccess("");
      setError(pesanGalat(err, "Terjadi kesalahan saat menyimpan catatan"));
    },
  });

  return (
    <PageContainer title="Tambah Catatan Penanganan" description="Jurnal Harian Penanganan Siswa">
      <ParentCard title={jadwal ? "Catat Hasil Sesi Konseling" : "Tambah Catatan Penanganan"}>
        <Alerts error={error || (jadwalGagal && "Data sesi konseling tidak dapat dibuka, isian tidak diisi otomatis.")} success={success} />
        <PeringatanMurid {...tujuan} />
        {jadwal && (
          <Alert severity="info" sx={{ mb: 3 }}>
            Setelah disimpan, sesi &quot;{jadwal.topik}&quot; otomatis ditandai <strong>Selesai</strong>.
          </Alert>
        )}
        {pengaduan && (
          <Alert severity="info" sx={{ mb: 3 }}>
            Catatan ini akan ditautkan ke pengaduan {pengaduan.kode_tiket}. Pilih murid yang terlibat bila sudah teridentifikasi;
            jangan mencantumkan pelapor.
          </Alert>
        )}
        {memuat ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <JurnalForm
            siswaAwal={siswaAwal}
            nilaiAwal={nilaiAwal}
            keteranganUraian={pengaduanId ? "Jangan menyalin teks pengaduan: kalimat pelapor bisa mengarah ke identitasnya." : undefined}
            onSubmit={(payload) => mutation.mutate(payload)}
            onCancel={() => navigate(-1)}
            isSubmitting={mutation.isPending}
          />
        )}
      </ParentCard>
    </PageContainer>
  );
};

export default JurnalAdd;
