import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, Button } from "@mui/material";
import { useSelector } from "react-redux";
import { useQuery } from "@tanstack/react-query";
import { IconFileText, IconLock } from "@tabler/icons-react";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import PenangananDetailDialog from "src/components/jurnal-bk/PenangananDetailDialog";
import PermintaanAksesBanner from "src/components/jurnal-bk/PermintaanAksesBanner";
import {
  hariIniDi,
  STATUS_PENANGANAN,
} from "src/components/jurnal-bk/jurnalConfig";
import { useSchoolTimezone, TZ_LABEL } from "src/hooks/useSchoolTimezone";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { useRingkasanPemetaan } from "src/components/pemetaan-siswa/useRingkasanPemetaan";
import { labelLibur } from "src/components/pemetaan-siswa/labelLibur";
import { belumTerbukti } from "src/components/jurnal-bk/aksesBk";
import { useKueriPrivat } from "src/components/jurnal-bk/useKueriPrivat";
import { useKunciBuka } from "src/components/jurnal-bk/useKunciBuka";
import { BK_API, LINGKUP } from "src/components/pemetaan-siswa/pemetaanConfig";
import { persen } from "src/components/dashboard-guru-bk/bkUi";
import { salam } from "src/components/glass/gayaDasbor";
import { FONT_ISI, FONT_JUDUL, JARAK, RADIUS, muatFontBk, useToken } from "src/apps/guru-bk/tampilan/tokenBk";
import { TautanKartu } from "src/apps/guru-bk/tampilan/potonganBk";
import StripRingkasan from "src/apps/guru-bk/dasbor/StripRingkasan";
import TabBagian from "src/apps/guru-bk/dasbor/TabBagian";
import GrafikDimensi from "src/apps/guru-bk/dasbor/GrafikDimensi";
import DaftarPrioritas from "src/apps/guru-bk/dasbor/DaftarPrioritas";
import LinimasaJadwal from "src/apps/guru-bk/dasbor/LinimasaJadwal";
import DaftarPengaduan from "src/apps/guru-bk/dasbor/DaftarPengaduan";
import DaftarTindakLanjut from "src/apps/guru-bk/dasbor/DaftarTindakLanjut";
import TabelKelasBinaan from "src/apps/guru-bk/dasbor/TabelKelasBinaan";
import PemilihLingkupBk from "src/apps/guru-bk/dasbor/PemilihLingkupBk";
import { keadaanKueri, tanpaIsiRahasia } from "src/apps/guru-bk/dasbor/hitungBk";

const URL_PEMETAAN = "/dashboard/guru-bk/pemetaan-siswa";
const URL_JADWAL = "/dashboard/guru-bk/jadwal";
const URL_JURNAL = "/dashboard/guru-bk/jurnal";
const URL_PENGADUAN = "/dashboard/guru-bk/pengaduan";

// Tata letak akhir prototipe: tiga tab, satu bagian tampil (disimpan di ?bagian=).
const BAGIAN = [
  { kode: "pemetaan", label: "Pemetaan & Prioritas" },
  { kode: "layanan", label: "Layanan Hari Ini" },
  { kode: "tindak-lanjut", label: "Tindak Lanjut & Kelas" },
];
// Lingkup Kelas Saya / Semua Kelas hanya memengaruhi pemetaan, tindak lanjut, dan kelas.
const BAGIAN_BERLINGKUP = ["pemetaan", "tindak-lanjut"];
const MAKS_TINDAK_LANJUT = 5;
const MAKS_PENGADUAN = 4;
// Hitungan tindak lanjut di dasbor tidak dibatasi tanggal, sedangkan Jurnal Harian bawaannya 30 hari.
const AWAL_ARSIP = "2000-01-01";

/** "11.30" di zona waktu sekolah. */
const jamDi = (timeZone) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());

const DashboardGuruBk = () => {
  const user = useSelector((state) => state.user);
  const navigate = useNavigate();
  const t = useToken();
  const [searchParams, setSearchParams] = useSearchParams();
  const bagian = BAGIAN.some((b) => b.kode === searchParams.get("bagian"))
    ? searchParams.get("bagian")
    : BAGIAN[0].kode;
  const pilihBagian = (kode) =>
    setSearchParams(kode === BAGIAN[0].kode ? {} : { bagian: kode }, {
      replace: true,
    });
  const [lingkup, setLingkup] = useState(LINGKUP.SAYA);
  const [penanganan, setPenanganan] = useState(null);
  const [dimensiSorot, setDimensiSorot] = useState("");
  const timezone = useSchoolTimezone();
  const hariIni = hariIniDi(timezone);
  const jamSekarang = jamDi(timezone);

  // Open Sans + Poppins hanya dimuat saat dasbor BK dibuka (lihat tokenBk.js).
  useEffect(muatFontBk, []);

  // Bukan anggota / nonaktif sudah ditangani GerbangKonteksBk di level rute.
  const { data: konteks } = useKonteksBk();
  const isKoordinator = Boolean(konteks?.is_koordinator);
  const lingkupEfektif = isKoordinator ? lingkup : LINGKUP.SAYA;
  const aktif = Boolean(konteks?.aktif);
  const libur = labelLibur(konteks, hariIni);
  const bukaRingkasan = useKunciBuka(lingkupEfektif);
  const kueriRingkasan = useRingkasanPemetaan({ lingkup: lingkupEfektif, buka: bukaRingkasan });
  const statusRingkasan = keadaanKueri(kueriRingkasan, "Data pemetaan gagal dimuat.");
  const ringkasan = statusRingkasan.data;
  // Angka agregat boleh bertahan (dengan peringatan), nama murid prioritas tidak bila pemeriksaan ulangnya gagal.
  const prioritasGagal = belumTerbukti(kueriRingkasan);

  // Jadwal hari ini: dipakai angka "Konseling hari ini" di strip dan linimasa bagian Layanan.
  const paramJadwal = {
    lingkup: LINGKUP.SAYA,
    tanggal_mulai: hariIni,
    tanggal_selesai: hariIni,
  };
  const kueriJadwal = useQuery({
    queryKey: ["bk-jadwal", paramJadwal],
    queryFn: async () =>
      (await axiosInstance.get(`${BK_API}/jadwal`, { params: paramJadwal })).data?.data || [],
    enabled: aktif,
  });

  const statusJadwal = keadaanKueri(kueriJadwal, "Jadwal gagal dimuat.");
  const jadwal = statusJadwal.data || [];

  // Pengaduan aktif: angka darurat menempel di tab, jadi diambil dari bagian mana pun.
  const paramPengaduan = { kelompok: "aktif", limit: MAKS_PENGADUAN };
  const kueriPengaduan = useQuery({
    queryKey: ["bk-pengaduan", paramPengaduan],
    queryFn: async () => {
      const res = await axiosInstance.get(`${BK_API}/pengaduan`, { params: paramPengaduan });
      return { list: res.data?.data || [], ringkasan: res.data?.meta?.ringkasan || {} };
    },
    refetchInterval: 60_000,
    enabled: aktif,
  });

  const statusPengaduan = keadaanKueri(kueriPengaduan, "Pengaduan gagal dimuat.");
  const pengaduan = statusPengaduan.data;

  // Tindak lanjut: jumlahnya ditampilkan di tab, jadi ikut diambil lebih awal.
  const paramTindak = {
    status: STATUS_PENANGANAN.TINDAK_LANJUT,
    sort: "tindak_lanjut",
    lingkup: lingkupEfektif,
    limit: MAKS_TINDAK_LANJUT,
  };
  const kueriTindak = useKueriPrivat({
    kunci: ["bk-jurnal", paramTindak],
    saringan: paramTindak,
    queryFn: async () => {
      const res = await axiosInstance.get(`${BK_API}/jurnal`, { params: paramTindak });
      return { list: (res.data?.data || []).map(tanpaIsiRahasia), total: res.data?.meta?.total ?? 0 };
    },
    enabled: aktif,
  });

  const statusTindak = keadaanKueri(
    { data: kueriTindak.data, isError: kueriTindak.gagal, error: kueriTindak.error },
    "Tindak lanjut gagal dimuat.",
  );
  const tindakLanjut = statusTindak.data;

  // Pengingat jurnal hari ini (prototipe: bilah "Jurnal belum diisi"). Hanya di bagian Layanan.
  const paramJurnalHariIni = { tanggal_mulai: hariIni, tanggal_selesai: hariIni, limit: 1 };
  const { data: jurnalHariIni } = useQuery({
    queryKey: ["bk-jurnal", paramJurnalHariIni],
    queryFn: async () =>
      (await axiosInstance.get(`${BK_API}/jurnal`, { params: paramJurnalHariIni })).data?.meta
        ?.total ?? 0,
    enabled: aktif && bagian === "layanan",
  });

  // Tautan ke Pemetaan Murid membawa lingkup yang sedang dilihat.
  const bukaPemetaan = (params = {}) => {
    const query = new URLSearchParams({
      ...(lingkupEfektif === LINGKUP.SEMUA ? { lingkup: LINGKUP.SEMUA } : {}),
      ...params,
    });
    navigate(`${URL_PEMETAAN}${query.toString() ? `?${query}` : ""}`);
  };

  const total = ringkasan?.total_siswa ?? 0;
  const jumlahKelas = ringkasan?.per_kelas?.length ?? 0;
  const perlu = ringkasan?.total_perhatian ?? 0;
  const prioritas = ringkasan?.total_prioritas ?? 0;
  const sesiSelesai = jadwal.filter((j) => j.status?.kode === "selesai").length;
  const belumDipetakan = !statusRingkasan.memuat && total > 0 && !ringkasan?.dimensi?.length;

  // Sel strip yang sumbernya belum menjawab sukses tidak boleh menampilkan angka nol.
  const sel = (status, isi) => ({
    ...isi,
    memuat: status.memuat,
    ...(status.galat ? { kosong: true, keterangan: "Gagal dimuat" } : {}),
  });

  const usang = [
    [statusRingkasan, kueriRingkasan],
    [statusJadwal, kueriJadwal],
    [statusPengaduan, kueriPengaduan],
    [statusTindak, kueriTindak],
  ].filter(([status]) => status.usang);

  // Tautan "Lihat semua" tindak lanjut memakai lingkup dan rentang yang sama dengan hitungannya.
  const bukaTindakLanjut = () => {
    const query = new URLSearchParams({
      status: STATUS_PENANGANAN.TINDAK_LANJUT,
      dari: AWAL_ARSIP,
      sampai: hariIni,
      ...(lingkupEfektif === LINGKUP.SEMUA ? { lingkup: LINGKUP.SEMUA } : {}),
    });
    navigate(`${URL_JURNAL}?${query}`);
  };

  const metrik = [
    sel(statusRingkasan, {
      label: "Murid binaan",
      nilai: total,
      satuan: "murid",
      keterangan: jumlahKelas ? `${jumlahKelas} kelas binaan` : "Belum ada kelas binaan",
      kosong: jumlahKelas === 0 && total === 0,
    }),
    sel(statusRingkasan, {
      label: "Perlu perhatian",
      nilai: perlu,
      satuan: total ? `murid · ${persen(perlu, total)}%` : "murid",
      keterangan: belumDipetakan ? "Muncul setelah pemetaan murid" : "≥ 1 faktor perhatian",
      kosong: belumDipetakan,
    }),
    sel(statusRingkasan, {
      label: "Prioritas pendampingan",
      nilai: prioritas,
      satuan: total ? `murid · ${persen(prioritas, total)}%` : "murid",
      keterangan: belumDipetakan ? "Muncul setelah pemetaan murid" : "≥ 2 faktor perhatian",
      kosong: belumDipetakan,
    }),
    sel(statusJadwal, {
      label: "Konseling hari ini",
      nilai: jadwal.length,
      satuan: "sesi",
      keterangan: jadwal.length
        ? `${sesiSelesai} selesai, ${jadwal.length - sesiSelesai} menyusul`
        : "Belum ada sesi hari ini",
      kosong: jadwal.length === 0,
    }),
  ];

  const lingkupTeks =
    lingkupEfektif === LINGKUP.SEMUA
      ? `Lingkup: semua kelas${jumlahKelas ? ` (${jumlahKelas})` : ""}`
      : konteks?.kelas?.length
        ? `Kelas tanggung jawab: ${konteks.kelas.map((k) => k.nama).join(", ")}`
        : "Belum ada kelas tanggung jawab";

  return (
    <PageContainer
      title="Dashboard Guru BK"
      description="Dashboard Bimbingan dan Konseling"
    >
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
        <PermintaanAksesBanner timezone={timezone} onLihatCatatan={setPenanganan} />

        {/* Sapaan, peran, lingkup data, dan penegasan kerahasiaan halaman. */}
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
            <Box
              component="h1"
              sx={{ m: 0, font: `600 26px/1.25 ${FONT_JUDUL}`, color: t.t9 }}
            >
              {salam(timezone)}, {user?.name || "Guru BK"}
            </Box>
            <Box sx={{ mt: "2px", fontSize: 15, color: t.t5 }}>
              {isKoordinator ? "Koordinator BK" : "Guru BK"} · {lingkupTeks} · Diperbarui{" "}
              {jamSekarang.replace(":", ".")} {TZ_LABEL[timezone] || "WIB"}
              {libur && ` · ${libur}`}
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
          {isKoordinator && BAGIAN_BERLINGKUP.includes(bagian) && (
            <PemilihLingkupBk value={lingkupEfektif} onChange={setLingkup} />
          )}
        </Box>

        {usang.length > 0 && (
          <Alert
            severity="warning"
            action={
              <Button color="inherit" size="small" onClick={() => usang.forEach(([, kueri]) => kueri.refetch())}>
                Coba lagi
              </Button>
            }
          >
            Sebagian data belum bisa diperbarui. Yang tampil mungkin belum terbaru.
          </Alert>
        )}

        <TabBagian
          bagianList={BAGIAN}
          value={bagian}
          onChange={pilihBagian}
          darurat={pengaduan?.ringkasan?.darurat_aktif || 0}
          jumlah={{ "tindak-lanjut": tindakLanjut?.total || 0 }}
          galat={{
            layanan: statusPengaduan.galat ? "Status pengaduan darurat gagal dimuat" : undefined,
            "tindak-lanjut": statusTindak.galat ? "Jumlah tindak lanjut gagal dimuat" : undefined,
          }}
        />

        {bagian === "pemetaan" && (
          <>
            <StripRingkasan metrik={metrik} />
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr)",
                  lg: "minmax(0, 1.55fr) minmax(0, 1fr)",
                },
                gap: `${JARAK}px`,
                alignItems: "start",
              }}
            >
              <GrafikDimensi
                ringkasan={ringkasan}
                isLoading={statusRingkasan.memuat}
                galat={statusRingkasan.galat}
                onCobaLagi={() => kueriRingkasan.refetch()}
                sorot={dimensiSorot}
                onSorot={setDimensiSorot}
                onPilihDimensi={(kode) => bukaPemetaan({ dimensi: kode, perhatian: kode })}
                onLihatDaftar={() => bukaPemetaan({ perhatian: "semua" })}
              />
              <DaftarPrioritas
                siswaList={prioritasGagal ? [] : ringkasan?.siswa_prioritas || []}
                isLoading={statusRingkasan.memuat && !prioritasGagal}
                galat={prioritasGagal ? statusRingkasan.galat || "Data pemetaan gagal dimuat." : null}
                onCobaLagi={() => kueriRingkasan.refetch()}
                dimensiSorot={dimensiSorot}
                adaPemetaan={!belumDipetakan}
                onProfil={(s) => navigate(`/dashboard/guru-bk/murid/${s.id}`)}
                onJadwalkan={(s) =>
                  navigate(URL_JADWAL, {
                    state: { muridTerpilih: { id: s.id } },
                  })
                }
                onLihatSemua={() =>
                  bukaPemetaan({ perhatian: "semua", sort: "perhatian" })
                }
              />
            </Box>
          </>
        )}

        {bagian === "layanan" && (
          <>
            {jurnalHariIni === 0 && (
              <Box
                role="note"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  p: "12px 8px 12px 16px",
                  borderRadius: `${RADIUS}px`,
                  bgcolor: t.m50,
                  fontSize: 15,
                  lineHeight: 1.5,
                  color: t.t7,
                }}
              >
                <Box sx={{ flex: "0 0 18px", display: "flex", color: t.m600 }}>
                  <IconFileText size={18} />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box component="b" sx={{ color: t.t9 }}>
                    Jurnal hari ini belum diisi.
                  </Box>{" "}
                  Jurnal harian dibutuhkan untuk laporan bulanan.
                </Box>
                <TautanKartu onClick={() => navigate(URL_JURNAL)}>Isi jurnal</TautanKartu>
              </Box>
            )}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr)",
                  lg: "minmax(0, 1.55fr) minmax(0, 1fr)",
                },
                gap: `${JARAK}px`,
                alignItems: "start",
              }}
            >
              <LinimasaJadwal
                data={jadwal}
                isLoading={statusJadwal.memuat}
                galat={statusJadwal.galat}
                onCobaLagi={() => kueriJadwal.refetch()}
                jamSekarang={jamSekarang}
                onKalender={() => navigate(URL_JADWAL)}
              />
              <DaftarPengaduan
                list={pengaduan?.list || []}
                ringkasan={pengaduan?.ringkasan}
                isLoading={statusPengaduan.memuat}
                galat={statusPengaduan.galat}
                onCobaLagi={() => kueriPengaduan.refetch()}
                onBuka={(p) => navigate(`${URL_PENGADUAN}/${p.id}`)}
                onLihatSemua={() => navigate(URL_PENGADUAN)}
              />
            </Box>
          </>
        )}

        {bagian === "tindak-lanjut" && (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                lg: "minmax(0, 1fr) minmax(0, 1.25fr)",
              },
              gap: `${JARAK}px`,
              alignItems: "start",
            }}
          >
            <DaftarTindakLanjut
              list={tindakLanjut?.list || []}
              total={tindakLanjut?.total || 0}
              isLoading={statusTindak.memuat}
              galat={statusTindak.galat}
              onCobaLagi={() => kueriTindak.refetch()}
              hariIni={hariIni}
              onDetail={setPenanganan}
              onLihatSemua={bukaTindakLanjut}
            />
            <TabelKelasBinaan
              perKelas={ringkasan?.per_kelas || []}
              isLoading={statusRingkasan.memuat}
              galat={statusRingkasan.galat}
              onCobaLagi={() => kueriRingkasan.refetch()}
              tampilkanBk={lingkupEfektif === LINGKUP.SEMUA}
              onPilihKelas={(kelasId) => bukaPemetaan({ kelas: kelasId })}
            />
          </Box>
        )}
      </Box>

      <PenangananDetailDialog
        entri={penanganan}
        timezone={timezone}
        onClose={() => setPenanganan(null)}
      />
    </PageContainer>
  );
};

export default DashboardGuruBk;
