import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Button, Typography } from "@mui/material";
import Grid from "@mui/material/Grid";
import { IconArchive, IconShieldCheck } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import Alerts from "src/components/alerts/Alerts";
import PageContainer from "src/components/container/PageContainer";
import PemilihSemester from "src/components/perangkat-ajar/PemilihSemester";
import {
  labelSemester,
  useSemesterTerpilih,
} from "src/components/perangkat-ajar/useSemesterTerpilih";
import {
  isIdAngka,
  PESAN_SEMESTER_ARSIP,
  WAKA_API,
} from "src/components/perangkat-ajar/perangkatAjarConfig";
import KpiWakaRow from "src/components/dashboard-waka-kurikulum/KpiWakaRow";
import ProgresPerJenisCard from "src/components/dashboard-waka-kurikulum/ProgresPerJenisCard";
import GaugeKelengkapanCard from "src/components/dashboard-waka-kurikulum/GaugeKelengkapanCard";
import { salam } from "src/components/glass/gayaDasbor";
import DeadlineTerdekatCard from "src/components/dashboard-waka-kurikulum/DeadlineTerdekatCard";
import AntreanValidasiCard from "src/components/dashboard-waka-kurikulum/AntreanValidasiCard";
import GuruBelumLengkapCard from "src/components/dashboard-waka-kurikulum/GuruBelumLengkapCard";
import PanggungGlass from "src/components/glass/PanggungGlass";
import { masukBertahap } from "src/components/glass/glassGaya";
import { bukaTabValidasi, useDengarValidasi } from "src/apps/waka-kurikulum/validasi/kanalValidasi";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import axiosInstance from "src/utils/axiosInstance";

const URL_DASHBOARD = "/dashboard/waka-kurikulum";
const URL_DAFTAR_GURU = `${URL_DASHBOARD}/perangkat-ajar`;
// Jarak antar kartu: 20px desktop, 16px di bawah 900px.
const JARAK = { xs: 2, md: 2.5 };

const fetchRingkasan = async (semesterId) => {
  const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/ringkasan`, {
    params: { semester_ajaran_id: semesterId },
  });
  return res.data?.data || null;
};

// Dashboard monitoring perangkat ajar. Semua angka dari satu endpoint ringkasan (dihitung server).
const DashboardWakaKurikulum = () => {
  const user = useSelector((state) => state.user);
  const navigate = useNavigate();
  const timezone = useSchoolTimezone();
  const [pesan, setPesan] = useState(null);

  const {
    options: semesterOptions,
    semesterId,
    semesterTerpilih,
    setSemesterId,
    isArsip,
    isLoading: isSemesterLoading,
  } = useSemesterTerpilih(WAKA_API);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["waka-perangkat-ringkasan", semesterId],
    queryFn: () => fetchRingkasan(semesterId),
    enabled: !!semesterId,
    refetchInterval: 60_000, // guru bisa mengunggah kapan saja
  });

  const memuat = isLoading || isSemesterLoading;
  const adaData = data && data.ringkasan?.total > 0;
  const query = semesterId ? `semester=${semesterId}` : "";

  const bukaDaftar = (status = "") => {
    const params = [query, status ? `status=${status}` : ""]
      .filter(Boolean)
      .join("&");
    navigate(`${URL_DAFTAR_GURU}${params ? `?${params}` : ""}`);
  };

  const bukaDetailGuru = (guruId) => {
    if (isIdAngka(guruId))
      navigate(`${URL_DAFTAR_GURU}/guru/${guruId}${query ? `?${query}` : ""}`);
  };

  const tampilPesan = (tipe, teks) => {
    setPesan({ tipe, teks });
    setTimeout(() => setPesan(null), 5000);
  };

  // Validasi dibuka di tab baru (pratinjau PDF besar). Halaman validasi sendiri memeriksa apakah
  // dokumen masih menunggu validasi. Pada semester arsip validasi ditolak server: cukup buka detail guru.
  const mulaiValidasi = (item) => {
    if (isArsip || !isIdAngka(item.guru?.id)) {
      bukaDetailGuru(item.guru?.id);
      return;
    }
    bukaTabValidasi(item.guru.id, item.dokumen_id, semesterId);
  };

  useDengarValidasi((msg) => msg && tampilPesan("success", msg));

  return (
    <PageContainer
      title="Dashboard Waka Kurikulum"
      description="Dashboard Waka Kurikulum"
    >
      <Box sx={{ pb: 5 }}>
        <PanggungGlass>
          {/* Header: sapaan + konteks semester di kiri, pemilih semester di kanan (tanpa panel, seperti referensi) */}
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
                {salam(timezone)}, {user?.name || "Waka Kurikulum"}!
              </Typography>
              <Typography
                variant="body1"
                color="text.secondary"
                sx={{
                  mt: 0.5,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 0.75,
                }}
              >
                <IconShieldCheck size={18} aria-hidden />
                Waka Kurikulum · Monitoring perangkat ajar{" "}
                {semesterTerpilih
                  ? labelSemester(semesterTerpilih)
                  : "semester aktif"}
              </Typography>
            </Box>
            <PemilihSemester
              options={semesterOptions}
              value={semesterId}
              onChange={setSemesterId}
              isLoading={isSemesterLoading}
              sx={{ bgcolor: "background.paper", borderRadius: "999px" }}
            />
          </Box>

          <Alerts
            error={pesan?.tipe === "error" ? pesan.teks : ""}
            success={pesan?.tipe === "success" ? pesan.teks : ""}
          />

          <Box>
            {isArsip && (
              <Alert
                severity="info"
                icon={<IconArchive size={20} />}
                sx={{ mb: 2 }}
                action={
                  <Button
                    color="inherit"
                    size="small"
                    onClick={() => navigate(`${URL_DASHBOARD}/arsip`)}
                  >
                    Buka arsip
                  </Button>
                }
              >
                {PESAN_SEMESTER_ARSIP} Validasi dan perubahan deadline
                dinonaktifkan.
              </Alert>
            )}

            {isError ? (
              <Alert
                severity="error"
                action={
                  <Button
                    color="inherit"
                    size="small"
                    onClick={() => refetch()}
                  >
                    Coba lagi
                  </Button>
                }
              >
                {error?.response?.data?.msg ||
                  "Ringkasan perangkat ajar gagal dimuat."}
              </Alert>
            ) : !memuat && !semesterId ? (
              <Alert severity="info">Belum ada semester ajaran.</Alert>
            ) : !memuat && !adaData && data?.total_guru === 0 ? (
              <Alert severity="info">
                Belum ada penugasan guru di semester ini, jadi belum ada
                perangkat ajar yang perlu dipantau. Penugasan diatur oleh Admin
                Sekolah.
              </Alert>
            ) : (
              <Grid container spacing={JARAK}>
                {/* Kolom kiri: KPI, grafik progres per jenis, antrean validasi */}
                <Grid size={{ xs: 12, lg: 8 }}>
                  <Box sx={{ display: "flex", flexDirection: "column", gap: JARAK }}>
                    <KpiWakaRow
                      data={data}
                      isLoading={memuat}
                      onBuka={bukaDaftar}
                    />
                    <Box sx={masukBertahap(380)}>
                      <ProgresPerJenisCard
                        ringkasan={data?.ringkasan}
                        perJenis={data?.per_jenis || []}
                        isLoading={memuat}
                        onBukaDaftar={bukaDaftar}
                      />
                    </Box>
                    <Box sx={masukBertahap(520)}>
                      <AntreanValidasiCard
                        antrean={data?.antrean_terbaru || []}
                        jumlahMenunggu={data?.ringkasan?.menunggu_validasi ?? 0}
                        isLoading={memuat}
                        bisaValidasi={!isArsip}
                        onValidasi={mulaiValidasi}
                        onLihatSemua={() => bukaDaftar("menunggu_validasi")}
                      />
                    </Box>
                  </Box>
                </Grid>

                {/* Kolom kanan: deadline terdekat, gauge kelengkapan, guru belum lengkap */}
                <Grid size={{ xs: 12, lg: 4 }}>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: {
                        xs: "1fr",
                        md: "repeat(2, minmax(0, 1fr))",
                        lg: "1fr",
                      },
                      gap: JARAK,
                    }}
                  >
                    <Box sx={masukBertahap(300)}>
                      <DeadlineTerdekatCard
                        deadline={data?.deadline_terdekat}
                        perJenis={data?.per_jenis || []}
                        isLoading={memuat}
                        timezone={timezone}
                        bisaAtur={!isArsip}
                        onAtur={() =>
                          navigate(
                            `${URL_DASHBOARD}/deadline${query ? `?${query}` : ""}`,
                          )
                        }
                      />
                    </Box>
                    <Box sx={masukBertahap(460)}>
                      <GaugeKelengkapanCard
                        data={data}
                        isLoading={memuat}
                        onBuka={bukaDaftar}
                      />
                    </Box>
                    <Box sx={masukBertahap(600)}>
                      <GuruBelumLengkapCard
                        guruList={data?.guru_belum_lengkap || []}
                        isLoading={memuat}
                        onBuka={bukaDetailGuru}
                        onLihatSemua={() => bukaDaftar("belum_unggah")}
                      />
                    </Box>
                  </Box>
                </Grid>
              </Grid>
            )}
          </Box>
        </PanggungGlass>
      </Box>

    </PageContainer>
  );
};

export default DashboardWakaKurikulum;
