import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Box } from "@mui/material";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { IconInfoCircle, IconLock } from "@tabler/icons-react";
import PageContainer from "src/components/container/PageContainer";
import StripSaring from "src/apps/guru-bk/pemetaan/StripSaring";
import SebaranDimensi from "src/apps/guru-bk/pemetaan/SebaranDimensi";
import TabelPemetaan from "src/apps/guru-bk/pemetaan/TabelPemetaan";
import PemilihLingkupBk from "src/apps/guru-bk/dasbor/PemilihLingkupBk";
import GalatPanel from "src/apps/guru-bk/dasbor/GalatPanel";
import { keadaanKueri } from "src/apps/guru-bk/dasbor/hitungBk";
import { FONT_ISI, FONT_JUDUL, JARAK, RADIUS, gayaKartu, muatFontBk, useToken } from "src/apps/guru-bk/tampilan/tokenBk";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { useRingkasanPemetaan } from "src/components/pemetaan-siswa/useRingkasanPemetaan";
import {
  BELUM_DIISI,
  BK_API,
  DIMENSI,
  dimensiMeta,
  LINGKUP,
} from "src/components/pemetaan-siswa/pemetaanConfig";
import { persen } from "src/components/dashboard-guru-bk/bkUi";
import axiosInstance from "src/utils/axiosInstance";

const PERHATIAN_SEMUA = "semua";
const BATAS_AWAL = 12;
const LANGKAH_MUAT = 12;
const BATAS_API = 1000; // server menolak limit di atas ini

const fetchHalaman = async (params) => {
  const res = await axiosInstance.get(`${BK_API}/pemetaan/siswa`, { params });
  return {
    list: Array.isArray(res.data?.data) ? res.data.data : [],
    total: res.data?.meta?.total ?? 0,
  };
};

// Sampai 1000 baris cukup satu permintaan. Di atas itu daftar disusun dari halaman berukuran tetap 1000.
const fetchSiswa = async (params) => {
  if (params.limit <= BATAS_API) return fetchHalaman(params);
  const halaman = await Promise.all(
    Array.from({ length: Math.ceil(params.limit / BATAS_API) }, (_, i) =>
      fetchHalaman({ ...params, page: i + 1, limit: BATAS_API }),
    ),
  );
  return { list: halaman.flatMap((h) => h.list).slice(0, params.limit), total: halaman[0].total };
};

// Saringan disimpan di URL (?lingkup, kelas, dimensi, kategori, perhatian, sort) supaya tautan dari
// dasbor langsung membuka tampilan yang tepat dan bertahan saat halaman dimuat ulang.
//   kategori  : kategori pada dimensi aktif (dari menekan batang sebaran atau sel "Belum diisi")
//   perhatian : "semua" = punya faktor apa pun, atau kode dimensi = faktor pada dimensi itu
// Keduanya saling meniadakan.
const PemetaanSiswaList = () => {
  const t = useToken();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const lingkup = searchParams.get("lingkup") || LINGKUP.SAYA;
  const kelasId = searchParams.get("kelas") || "";
  const dimensi = DIMENSI.some((d) => d.kode === searchParams.get("dimensi"))
    ? searchParams.get("dimensi")
    : DIMENSI[0].kode;
  const kategori = searchParams.get("kategori") || "";
  const perhatian = searchParams.get("perhatian") || "";
  const sort = searchParams.get("sort") === "perhatian" ? "perhatian" : "kelas";

  const [batas, setBatas] = useState(BATAS_AWAL);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  // Open Sans + Poppins hanya dimuat saat halaman BK bergaya baru dibuka (lihat tokenBk.js).
  useEffect(muatFontBk, []);

  const { data: konteks } = useKonteksBk();
  const isKoordinator = Boolean(konteks?.is_koordinator);
  const lingkupEfektif = isKoordinator ? lingkup : LINGKUP.SAYA;

  const kueriRingkasan = useRingkasanPemetaan({
    lingkup: lingkupEfektif,
    kelasId,
  });
  const statusRingkasan = keadaanKueri(kueriRingkasan, "Data pemetaan gagal dimuat.");
  const ringkasan = statusRingkasan.data;

  const setFilter = useCallback(
    (perubahan) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(perubahan).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
          return next;
        },
        { replace: true },
      );
      setBatas(BATAS_AWAL);
    },
    [setSearchParams],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setBatas(BATAS_AWAL);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const paramsFilter = kategori
    ? { dimensi, kategori }
    : perhatian === PERHATIAN_SEMUA
      ? { perhatian: "1" }
      : perhatian
        ? { dimensi: perhatian, perhatian: "1" }
        : {};

  const queryParams = {
    lingkup: lingkupEfektif,
    kelas_id: kelasId || undefined,
    ...paramsFilter,
    q: search || undefined,
    sort,
    page: 1,
    limit: batas,
  };

  const { data, isLoading, isError, isPlaceholderData, refetch, error: queryError } = useQuery({
    queryKey: ["bk-pemetaan-siswa", queryParams],
    queryFn: () => fetchSiswa(queryParams),
    enabled: Boolean(konteks?.aktif),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  const dataDimensi = ringkasan?.dimensi?.find((d) => d.kode === dimensi);
  const kategoriLabel = dataDimensi?.kategori?.find((k) => k.kode === kategori)?.label;
  const belumDiisi = dataDimensi?.kategori?.find((k) => k.kode === BELUM_DIISI)?.jumlah ?? 0;
  const total = ringkasan?.total_siswa ?? 0;
  const jumlahKelas = ringkasan?.per_kelas?.length ?? 0;

  // Sel ringkasan yang sedang menyaring tabel. Saringan kategori dari grafik tidak menyorot sel mana pun.
  const stripAktif =
    kategori === BELUM_DIISI
      ? "belum"
      : kategori
        ? "kategori"
        : perhatian === PERHATIAN_SEMUA
          ? sort === "perhatian"
            ? "prioritas"
            : "perhatian"
          : perhatian
            ? "dimensi"
            : "";

  const pilihStrip = (kode) => {
    if (kode === "perhatian") return setFilter({ perhatian: PERHATIAN_SEMUA, kategori: "", sort: "" });
    if (kode === "prioritas")
      return setFilter({ perhatian: PERHATIAN_SEMUA, kategori: "", sort: "perhatian" });
    if (kode === "belum") return setFilter({ kategori: BELUM_DIISI, perhatian: "" });
    return setFilter({ perhatian: "", kategori: "", sort: "" });
  };

  const metrik = [
    {
      kode: "",
      label: "Murid binaan",
      nilai: total,
      satuan: "murid",
      keterangan: jumlahKelas ? `${jumlahKelas} kelas` : "Belum ada kelas binaan",
    },
    {
      kode: "perhatian",
      label: "Perlu perhatian",
      nilai: ringkasan?.total_perhatian ?? 0,
      satuan: total ? `murid · ${persen(ringkasan?.total_perhatian ?? 0, total)}%` : "murid",
      keterangan: "≥ 1 faktor",
    },
    {
      kode: "prioritas",
      label: "Prioritas pendampingan",
      nilai: ringkasan?.total_prioritas ?? 0,
      satuan: total ? `murid · ${persen(ringkasan?.total_prioritas ?? 0, total)}%` : "murid",
      keterangan: "≥ 2 faktor",
    },
    {
      // Prototipe menghitung murid yang punya dimensi belum diisi mana pun; server baru menyediakan
      // angka per dimensi, jadi sel ini mengikuti dimensi yang sedang dipilih di sebaran.
      kode: "belum",
      label: "Pemetaan belum lengkap",
      nilai: belumDiisi,
      satuan: "murid",
      keterangan: `Belum diisi · ${dimensiMeta(dimensi)?.label || ""}`,
    },
  ];

  const saringan = [];
  if (kategori) {
    saringan.push({
      kode: "kategori",
      label: `${dimensiMeta(dimensi)?.label}: ${kategoriLabel || kategori}`,
    });
  } else if (perhatian === PERHATIAN_SEMUA) {
    saringan.push({ kode: "perhatian", label: "Punya faktor perlu perhatian" });
  } else if (perhatian) {
    saringan.push({
      kode: "perhatian",
      label: `Perlu perhatian: ${dimensiMeta(perhatian)?.label}`,
    });
  }

  const adaSaringan = Boolean(kategori || perhatian || search);
  const tanpaKelas = konteks && konteks.kelas?.length === 0 && lingkupEfektif === LINGKUP.SAYA;

  return (
    <PageContainer title="Pemetaan Murid" description="Pemetaan murid binaan Guru BK">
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
              Pemetaan Murid
            </Box>
            <Box sx={{ mt: "2px", fontSize: 15, color: t.t5 }}>
              Profil ekonomi, geografis, kesehatan, kendaraan, dan ekstrakurikuler murid binaan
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
          {isKoordinator && (
            <PemilihLingkupBk
              value={lingkupEfektif}
              onChange={(v) => setFilter({ lingkup: v === LINGKUP.SAYA ? "" : v, kelas: "" })}
            />
          )}
        </Box>

        {tanpaKelas && (
          <Box
            role="note"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              p: "12px 16px",
              borderRadius: `${RADIUS}px`,
              bgcolor: t.m50,
              fontSize: 15,
              lineHeight: 1.5,
              color: t.t7,
            }}
          >
            <Box sx={{ flex: "0 0 18px", display: "flex", color: t.m600 }}>
              <IconInfoCircle size={18} />
            </Box>
            Akun ini belum memiliki kelas tanggung jawab. Minta koordinator BK menugaskan kelas di
            menu Tim BK.
          </Box>
        )}

        {statusRingkasan.galat ? (
          <Box sx={{ ...gayaKartu(t), px: "20px" }}>
            <GalatPanel
              judul="Ringkasan pemetaan gagal dimuat"
              pesan={statusRingkasan.galat}
              onCobaLagi={() => kueriRingkasan.refetch()}
            />
          </Box>
        ) : (
          <>
            <StripSaring
              metrik={metrik}
              isLoading={statusRingkasan.memuat}
              nilaiAktif={stripAktif}
              onPilih={pilihStrip}
            />

            <SebaranDimensi
              ringkasan={ringkasan}
              isLoading={statusRingkasan.memuat}
              dimensi={dimensi}
              kategori={kategori}
              onPilihDimensi={(kode) => setFilter({ dimensi: kode, kategori: "" })}
              onPilihKategori={(kode) => setFilter({ kategori: kode, perhatian: "" })}
            />
          </>
        )}

        <TabelPemetaan
          siswaList={data?.list || []}
          total={data?.total || 0}
          tampil={data?.list?.length || 0}
          isLoading={isLoading}
          isError={isError}
          pesanGalat={
            queryError?.response?.data?.msg || queryError?.message || "Periksa koneksi lalu coba lagi."
          }
          cari={searchInput}
          onCari={setSearchInput}
          kelasId={kelasId}
          daftarKelas={(ringkasan?.per_kelas || []).map((p) => p.kelas)}
          onKelas={(v) => setFilter({ kelas: v })}
          urut={sort}
          onUrut={(v) => setFilter({ sort: v === "kelas" ? "" : v })}
          saringan={saringan}
          onHapusSaringan={() => setFilter({ kategori: "", perhatian: "" })}
          judulKosong={adaSaringan ? "Tidak ada murid yang cocok" : "Belum ada murid yang dipetakan"}
          onDetail={(s) => navigate(`/dashboard/guru-bk/murid/${s.id}`)}
          memuatLagi={isPlaceholderData}
          onMuatLagi={() => {
            // Selagi hasil sebelumnya belum tiba, klik ulang tidak menumpuk permintaan baru.
            if (!isPlaceholderData) setBatas((b) => b + LANGKAH_MUAT);
          }}
          onCobaLagi={() => refetch()}
          lingkupSaya={lingkupEfektif === LINGKUP.SAYA}
        />
      </Box>

    </PageContainer>
  );
};

export default PemetaanSiswaList;
