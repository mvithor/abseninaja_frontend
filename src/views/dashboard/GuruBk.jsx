import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, Chip, Typography } from "@mui/material";
import Grid from "@mui/material/Grid";
import { useSelector } from "react-redux";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import KpiPemetaanRow from "src/components/dashboard-guru-bk/KpiPemetaanRow";
import RingkasanDimensiCard from "src/components/dashboard-guru-bk/RingkasanDimensiCard";
import SiswaPrioritasCard from "src/components/dashboard-guru-bk/SiswaPrioritasCard";
import KelasBinaanCard from "src/components/dashboard-guru-bk/KelasBinaanCard";
import TindakLanjutCard from "src/components/dashboard-guru-bk/TindakLanjutCard";
import JadwalHariIniCard from "src/components/dashboard-guru-bk/JadwalHariIniCard";
import PengaduanRingkasCard from "src/components/dashboard-guru-bk/PengaduanRingkasCard";
import PemilihBagianDashboard from "src/components/dashboard-guru-bk/PemilihBagianDashboard";
import PenangananDetailDialog from "src/components/jurnal-bk/PenangananDetailDialog";
import PermintaanAksesBanner from "src/components/jurnal-bk/PermintaanAksesBanner";
import { hariIniDi } from "src/components/jurnal-bk/jurnalConfig";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import PemilihLingkup from "src/components/pemetaan-siswa/PemilihLingkup";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { useRingkasanPemetaan } from "src/components/pemetaan-siswa/useRingkasanPemetaan";
import { BK_API, LINGKUP } from "src/components/pemetaan-siswa/pemetaanConfig";
import DetailSiswaDrawer from "src/apps/guru-bk/pemetaan-siswa/DetailSiswaDrawer";
import { masukBertahap } from "src/components/glass/glassGaya";
import { salam } from "src/components/glass/gayaDasbor";
import {
  IconCalendarEvent,
  IconChartBar,
  IconChecklist,
  IconShieldCheck,
} from "@tabler/icons-react";

const URL_PEMETAAN = "/dashboard/guru-bk/pemetaan-siswa";

// Dashboard dibagi 3 bagian; hanya satu yang tampil, dipilih lewat tombol di atas (disimpan di ?bagian=).
const BAGIAN = [
  {
    kode: "pemetaan",
    label: "Pemetaan & Prioritas",
    pendek: "Pemetaan",
    keterangan: "Ringkasan siswa, pemetaan per dimensi, siswa prioritas",
    icon: IconChartBar,
  },
  {
    kode: "layanan",
    label: "Layanan Hari Ini",
    pendek: "Layanan",
    keterangan: "Jadwal konseling & pengaduan anonim",
    icon: IconCalendarEvent,
  },
  {
    kode: "tindak-lanjut",
    label: "Tindak Lanjut & Kelas",
    pendek: "Tindak lanjut",
    keterangan: "Tindak lanjut penanganan & kelas binaan",
    icon: IconChecklist,
  },
];
// Jarak antar kartu: 20px desktop, 16px di bawah 900px.
const JARAK = { xs: 2, md: 2.5 };
// Lingkup Kelas Saya / Semua Kelas hanya memengaruhi data pemetaan, tindak lanjut, dan kelas.
const BAGIAN_BERLINGKUP = ["pemetaan", "tindak-lanjut"];

const DashboardGuruBk = () => {
  const user = useSelector((state) => state.user);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const bagian = BAGIAN.some((b) => b.kode === searchParams.get("bagian"))
    ? searchParams.get("bagian")
    : BAGIAN[0].kode;
  const pilihBagian = (kode) =>
    setSearchParams(kode === BAGIAN[0].kode ? {} : { bagian: kode }, {
      replace: true,
    });
  const [lingkup, setLingkup] = useState(LINGKUP.SAYA);
  const [siswaDetail, setSiswaDetail] = useState(null);
  const [penanganan, setPenanganan] = useState(null);
  // Dimensi yang sedang disorot di kartu "Pemetaan per Dimensi" (menonjolkan siswa prioritas terkait).
  const [dimensiSorot, setDimensiSorot] = useState("");
  const timezone = useSchoolTimezone();

  // Bukan anggota / nonaktif sudah ditangani GerbangKonteksBk di level rute.
  const { data: konteks } = useKonteksBk();
  const isKoordinator = Boolean(konteks?.is_koordinator);
  const lingkupEfektif = isKoordinator ? lingkup : LINGKUP.SAYA;
  const {
    data: ringkasan,
    isLoading,
    isError,
    error,
  } = useRingkasanPemetaan({ lingkup: lingkupEfektif });

  // Tautan ke Pemetaan Siswa membawa lingkup yang sedang dilihat.
  const bukaPemetaan = (params = {}) => {
    const query = new URLSearchParams({
      ...(lingkupEfektif === LINGKUP.SEMUA ? { lingkup: LINGKUP.SEMUA } : {}),
      ...params,
    });
    navigate(`${URL_PEMETAAN}${query.toString() ? `?${query}` : ""}`);
  };

  // Pengaduan darurat ditandai di tombol "Layanan Hari Ini" supaya terlihat dari bagian mana pun.
  const { data: ringkasanPengaduan } = useQuery({
    queryKey: ["bk-pengaduan", { kelompok: "aktif", limit: 1, ringkas: true }],
    queryFn: async () =>
      (
        await axiosInstance.get(`${BK_API}/pengaduan`, {
          params: { kelompok: "aktif", limit: 1 },
        })
      ).data?.meta?.ringkasan || {},
    refetchInterval: 60_000,
    enabled: Boolean(konteks?.aktif),
  });
  const penanda = ringkasanPengaduan?.darurat_aktif
    ? { layanan: ringkasanPengaduan.darurat_aktif }
    : {};
  const semuaKelas =
    lingkupEfektif === LINGKUP.SEMUA && BAGIAN_BERLINGKUP.includes(bagian);

  return (
    <PageContainer
      title="Dashboard Guru BK"
      description="Dashboard Bimbingan dan Konseling"
    >
      {/* Panggung kaca + jarak bawah disediakan GerbangKonteksBk untuk seluruh halaman BK. */}
      <>
        {/* PageHeader: sapaan, peran, dan lingkup data (tanpa panel, seperti referensi dashboard) */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 2,
            mb: 3,
            px: { xs: 0.5, md: 1 },
            ...masukBertahap(0),
          }}
        >
          <Box sx={{ flex: 1, minWidth: 240 }}>
            <Typography
              component="h1"
              sx={{
                fontSize: { xs: "1.5rem", md: "1.875rem" },
                fontWeight: 600,
                letterSpacing: "-0.02em",
              }}
            >
              {salam(timezone)}, {user?.name || "Guru BK"}!
            </Typography>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 0.75,
                mt: 0.75,
              }}
            >
              <Typography
                variant="body1"
                color="text.secondary"
                sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}
              >
                <IconShieldCheck size={18} aria-hidden />
                {isKoordinator ? "Koordinator BK" : "Guru BK"} ·
              </Typography>
              {semuaKelas ? (
                <Typography variant="body1" color="text.secondary">
                  Lingkup: semua kelas
                  {ringkasan?.per_kelas
                    ? ` (${ringkasan.per_kelas.length})`
                    : ""}
                </Typography>
              ) : (
                <>
                  <Typography variant="body1" color="text.secondary">
                    Kelas tanggung jawab:
                  </Typography>
                  {konteks?.kelas?.length ? (
                    konteks.kelas.map((k) => (
                      <Chip
                        key={k.id}
                        size="small"
                        label={k.nama}
                        sx={(theme) => ({
                          fontWeight: 500,
                          bgcolor:
                            theme.palette.mode === "dark"
                              ? "rgba(255,255,255,0.1)"
                              : "#fff",
                          color: "text.primary",
                          boxShadow:
                            theme.palette.mode === "dark"
                              ? "none"
                              : "0 2px 8px rgba(76,84,180,0.10)",
                        })}
                      />
                    ))
                  ) : (
                    <Chip
                      size="small"
                      color="warning"
                      label="Belum ada kelas"
                    />
                  )}
                </>
              )}
            </Box>
          </Box>
          {isKoordinator && BAGIAN_BERLINGKUP.includes(bagian) && (
            <PemilihLingkup value={lingkupEfektif} onChange={setLingkup} />
          )}
        </Box>

        {isError ? (
          <Alert severity="error">
            {error?.response?.data?.msg || "Data pemetaan gagal dimuat."}
          </Alert>
        ) : (
          <Box>
            <PermintaanAksesBanner
              timezone={timezone}
              onLihatCatatan={setPenanganan}
            />
            <PemilihBagianDashboard
              bagianList={BAGIAN}
              value={bagian}
              onChange={pilihBagian}
              penanda={penanda}
            />

            {bagian === "pemetaan" && (
              <Grid container spacing={JARAK} key="pemetaan">
                {/* Kiri: KPI + grafik per dimensi. Kanan: siswa prioritas (seperti tata letak referensi). */}
                <Grid size={{ xs: 12, lg: 8 }}>
                  <Box sx={{ display: "flex", flexDirection: "column", gap: JARAK }}>
                    <KpiPemetaanRow
                      ringkasan={ringkasan}
                      isLoading={isLoading}
                      onPerhatian={() => bukaPemetaan({ perhatian: "semua" })}
                      onPrioritas={() =>
                        bukaPemetaan({ perhatian: "semua", sort: "perhatian" })
                      }
                    />
                    <Box sx={masukBertahap(360)}>
                      <RingkasanDimensiCard
                        ringkasan={ringkasan}
                        isLoading={isLoading}
                        onPilihDimensi={(kode) =>
                          bukaPemetaan({ dimensi: kode, perhatian: kode })
                        }
                        onSorot={setDimensiSorot}
                      />
                    </Box>
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, lg: 4 }} sx={masukBertahap(300)}>
                  <SiswaPrioritasCard
                    dimensiSorot={dimensiSorot}
                    siswaList={ringkasan?.siswa_prioritas || []}
                    isLoading={isLoading}
                    onDetail={setSiswaDetail}
                    onLihatSemua={() =>
                      bukaPemetaan({ perhatian: "semua", sort: "perhatian" })
                    }
                  />
                </Grid>
              </Grid>
            )}

            {bagian === "layanan" && (
              <Grid container spacing={JARAK} key="layanan">
                <Grid size={{ xs: 12, md: 6 }} sx={masukBertahap(60)}>
                  <JadwalHariIniCard
                    hariIni={hariIniDi(timezone)}
                    onLihatSemua={() => navigate("/dashboard/guru-bk/jadwal")}
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }} sx={masukBertahap(140)}>
                  <PengaduanRingkasCard
                    onBuka={(p) =>
                      navigate(`/dashboard/guru-bk/pengaduan/${p.id}`)
                    }
                    onLihatSemua={() =>
                      navigate("/dashboard/guru-bk/pengaduan")
                    }
                  />
                </Grid>
              </Grid>
            )}

            {bagian === "tindak-lanjut" && (
              <Grid container spacing={JARAK} key="tindak-lanjut">
                <Grid size={{ xs: 12, md: 5 }} sx={masukBertahap(60)}>
                  <TindakLanjutCard
                    lingkup={lingkupEfektif}
                    hariIni={hariIniDi(timezone)}
                    onDetail={setPenanganan}
                    onLihatSemua={() =>
                      navigate(
                        `/dashboard/guru-bk/jurnal?status=tindak_lanjut&dari=${hariIniDi(timezone, -29)}&sampai=${hariIniDi(timezone)}`,
                      )
                    }
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 7 }} sx={masukBertahap(140)}>
                  <KelasBinaanCard
                    perKelas={ringkasan?.per_kelas || []}
                    isLoading={isLoading}
                    tampilkanBk={lingkupEfektif === LINGKUP.SEMUA}
                    onPilihKelas={(kelasId) => bukaPemetaan({ kelas: kelasId })}
                  />
                </Grid>
              </Grid>
            )}
          </Box>
        )}
      </>

      <DetailSiswaDrawer
        siswa={siswaDetail}
        onClose={() => setSiswaDetail(null)}
      />
      <PenangananDetailDialog
        entri={penanganan}
        timezone={timezone}
        onClose={() => setPenanganan(null)}
      />
    </PageContainer>
  );
};

export default DashboardGuruBk;
