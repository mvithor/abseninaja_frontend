import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Box } from "@mui/material";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import { IconLock, IconPlus } from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import PageContainer from "src/components/container/PageContainer";
import JadwalFormDialog from "src/apps/guru-bk/jadwal/JadwalFormDialog";
import JadwalDetailDialog from "src/apps/guru-bk/jadwal/JadwalDetailDialog";
import KalenderBk from "src/apps/guru-bk/jadwal/KalenderBk";
import BilahJadwal from "src/apps/guru-bk/jadwal/BilahJadwal";
import RelJadwal from "src/apps/guru-bk/jadwal/RelJadwal";
import {
  geserPeriode,
  keMenit,
  keYMD,
  rentangTampilan,
} from "src/apps/guru-bk/jadwal/kalenderBkUtil";
import PenangananDetailDialog from "src/components/jurnal-bk/PenangananDetailDialog";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { BK_API, LINGKUP } from "src/components/pemetaan-siswa/pemetaanConfig";
import { formatTanggalPanjang, hariIniDi } from "src/components/jurnal-bk/jurnalConfig";
import { parseTanggalYMD } from "src/components/perangkat-ajar/perangkatAjarConfig";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import { FONT_ISI, FONT_JUDUL, JARAK, muatFontBk, useToken } from "src/apps/guru-bk/tampilan/tokenBk";
import { TombolUtama } from "src/apps/guru-bk/tampilan/potonganBk";
import axiosInstance from "src/utils/axiosInstance";

const fetchJadwal = async (params) =>
  (await axiosInstance.get(`${BK_API}/jadwal`, { params })).data?.data || [];

/** "HH:mm" sekarang di zona waktu sekolah. */
const jamSekolah = (timeZone) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(
    new Date(),
  );

// ?siswa=<id>&buat=1 membuka form jadwal baru dengan murid terisi (dari Riwayat Murid).
const JadwalKonselingPage = () => {
  const t = useToken();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const timezone = useSchoolTimezone();
  const hariIni = hariIniDi(timezone);
  const sekarangMenit = keMenit(jamSekolah(timezone));
  const [searchParams, setSearchParams] = useSearchParams();
  // Kalender dibuka di hari ini menurut zona sekolah, bukan jam peramban.
  const [tanggal, setTanggal] = useState(() => parseTanggalYMD(hariIni));
  const [tampilan, setTampilan] = useState("minggu");
  const [lingkup, setLingkup] = useState(LINGKUP.SAYA);
  const [statusAktif, setStatusAktif] = useState("");
  const [form, setForm] = useState(null); // { jadwal?, awal? }
  const [detail, setDetail] = useState(null);
  const [catatan, setCatatan] = useState(null);
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState("");

  // Open Sans + Poppins hanya dimuat saat halaman BK bergaya baru dibuka (lihat tokenBk.js).
  useEffect(muatFontBk, []);

  const { data: konteks } = useKonteksBk();
  const isKoordinator = Boolean(konteks?.is_koordinator);
  const lingkupEfektif = isKoordinator ? lingkup : LINGKUP.SAYA;

  const [awal, akhir] = rentangTampilan(tanggal, tampilan);
  const params = { lingkup: lingkupEfektif, tanggal_mulai: awal, tanggal_selesai: akhir };
  const { data: jadwalList = [], isError, error } = useQuery({
    queryKey: ["bk-jadwal", params],
    queryFn: () => fetchJadwal(params),
    placeholderData: keepPreviousData,
  });

  const paramsHariIni = { lingkup: LINGKUP.SAYA, tanggal_mulai: hariIni, tanggal_selesai: hariIni };
  const { data: agendaHariIni = [] } = useQuery({
    queryKey: ["bk-jadwal", paramsHariIni],
    queryFn: () => fetchJadwal(paramsHariIni),
  });

  // Buka form dari tautan Riwayat Murid.
  const siswaParam = searchParams.get("buat") ? searchParams.get("siswa") : null;
  const { data: siswaAwal } = useQuery({
    queryKey: ["bk-pemetaan-siswa-detail", siswaParam],
    queryFn: async () => (await axiosInstance.get(`${BK_API}/pemetaan/siswa/${siswaParam}`)).data?.data,
    enabled: isUUID(siswaParam || ""),
  });
  useEffect(() => {
    if (!siswaAwal) return;
    setForm({
      awal: { siswa: [{ id: siswaAwal.id, nama: siswaAwal.nama, nis: siswaAwal.nis, kelas: siswaAwal.kelas }] },
    });
    setSearchParams({}, { replace: true });
  }, [siswaAwal, setSearchParams]);

  const tampilPesan = (msg) => {
    setPesan(msg);
    setTimeout(() => setPesan(""), 4000);
  };

  const tandaiTidakHadir = useMutation({
    mutationFn: async (id) =>
      (await axiosInstance.patch(`${BK_API}/jadwal/${id}`, { status: "tidak_hadir" })).data,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["bk-jadwal"] });
      tampilPesan(res?.msg || "Sesi ditandai tidak hadir");
    },
    onError: (err) => {
      setGalat(err?.response?.data?.msg || "Gagal memperbarui jadwal");
      setTimeout(() => setGalat(""), 4000);
    },
  });

  // Catatan hasil sesi diambil utuh dulu, karena dialog detail catatan butuh objek Catatan lengkap.
  const lihatCatatan = async (jurnalId) => {
    try {
      const res = await axiosInstance.get(`${BK_API}/jurnal/${jurnalId}`);
      setDetail(null);
      setCatatan(res.data?.data || null);
    } catch (err) {
      setGalat(err?.response?.data?.msg || "Catatan penanganan gagal dimuat");
      setTimeout(() => setGalat(""), 4000);
    }
  };

  const hitungStatus = useMemo(() => {
    const hitung = {};
    jadwalList.forEach((j) => {
      hitung[j.status?.kode] = (hitung[j.status?.kode] || 0) + 1;
    });
    return hitung;
  }, [jadwalList]);

  const terlihat = statusAktif ? jadwalList.filter((j) => j.status?.kode === statusAktif) : jadwalList;

  const buatDiSlot = (hari, jam) => {
    if (keYMD(hari) < hariIni) return;
    const [jj, mm] = jam.split(":").map(Number);
    const selesai = `${String(jj).padStart(2, "0")}:${String(mm + 45).padStart(2, "0")}`;
    setForm({ awal: { tanggal: hari, jam_mulai: jam, jam_selesai: mm + 45 < 60 ? selesai : `${String(jj + 1).padStart(2, "0")}:00` } });
  };

  return (
    <PageContainer title="Jadwal Konseling" description="Jadwal konseling Guru BK">
      <Box
        sx={{
          pb: 5,
          display: "flex",
          flexDirection: "column",
          gap: `${JARAK}px`,
          fontFamily: FONT_ISI,
          color: t.t9,
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: { xs: "stretch", sm: "flex-end" },
            justifyContent: "space-between",
            flexDirection: { xs: "column", sm: "row" },
            gap: "16px",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Box component="h1" sx={{ m: 0, font: `600 26px/1.25 ${FONT_JUDUL}`, color: t.t9 }}>
              Jadwal Konseling
            </Box>
            <Box sx={{ mt: "2px", fontSize: 15, color: t.t5 }}>
              Sesi konseling murid, hari ini {formatTanggalPanjang(hariIni)}
            </Box>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                mt: "4px",
                fontSize: 14,
                color: t.t5,
                "& svg": { color: t.m600, flex: "0 0 14px" },
              }}
            >
              <IconLock size={14} />
              Data rahasia: hanya guru BK yang dapat melihat halaman ini
            </Box>
          </Box>
          <TombolUtama icon={IconPlus} onClick={() => setForm({ awal: {} })}>
            Buat Jadwal
          </TombolUtama>
        </Box>

        <Alerts error={galat || (isError && (error?.response?.data?.msg || error?.message))} success={pesan} />

        <BilahJadwal
          isKoordinator={isKoordinator}
          lingkup={lingkupEfektif}
          onLingkup={setLingkup}
          hitungStatus={hitungStatus}
          statusAktif={statusAktif}
          onStatus={setStatusAktif}
          tanggal={tanggal}
          tampilan={tampilan}
          onTampilan={setTampilan}
          onGeser={(arah) => setTanggal((d) => geserPeriode(d, tampilan, arah))}
          onHariIni={(t2) => {
            setTampilan(t2);
            setTanggal(new Date());
          }}
        />

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 320px" },
            gap: "24px",
            alignItems: "start",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <KalenderBk
              jadwalList={terlihat}
              tampilan={tampilan}
              tanggal={tanggal}
              hariIni={hariIni}
              sekarangMenit={sekarangMenit}
              onPilihSesi={setDetail}
              onPilihSlot={buatDiSlot}
              onPilihHari={(d) => {
                setTanggal(d);
                setTampilan("hari");
              }}
            />
            <Box sx={{ mt: "10px", fontSize: 13, lineHeight: 1.7, color: t.t5 }}>
              Tekan kolom jam untuk membuat jadwal pada jam itu. Garis putus-putus amber menandai sesi
              yang waktunya sudah lewat tetapi belum diberi hasil.
            </Box>
          </Box>

          <RelJadwal
            agendaHariIni={agendaHariIni}
            labelHariIni={formatTanggalPanjang(hariIni)}
            hariIni={hariIni}
            sekarangMenit={sekarangMenit}
            sedangKirim={tandaiTidakHadir.isPending}
            onPilihSesi={setDetail}
            onCatatHasil={(j) => navigate(`/dashboard/guru-bk/jurnal/tambah?jadwal=${j.id}`)}
            onTidakHadir={(j) => tandaiTidakHadir.mutate(j.id)}
          />
        </Box>
      </Box>

      {form && (
        <JadwalFormDialog
          key={form.jadwal?.id || "baru"}
          jadwal={form.jadwal}
          awal={form.awal}
          onClose={() => setForm(null)}
          onSuccess={(msg) => {
            setForm(null);
            tampilPesan(msg);
          }}
        />
      )}
      {detail && (
        <JadwalDetailDialog
          key={detail.id}
          jadwal={detail}
          onClose={() => setDetail(null)}
          onUbah={(j) => {
            setDetail(null);
            setForm({ jadwal: j });
          }}
          onPesan={tampilPesan}
          onLihatCatatan={lihatCatatan}
        />
      )}
      <PenangananDetailDialog entri={catatan} timezone={timezone} onClose={() => setCatatan(null)} />
    </PageContainer>
  );
};

export default JadwalKonselingPage;
