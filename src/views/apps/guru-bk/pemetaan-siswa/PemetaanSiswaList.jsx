import { useCallback, useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Box } from "@mui/material";
import { IconInfoCircle } from "@tabler/icons-react";
import StripSaring from "src/apps/guru-bk/pemetaan/StripSaring";
import SebaranDimensi from "src/apps/guru-bk/pemetaan/SebaranDimensi";
import TabelPemetaan from "src/apps/guru-bk/pemetaan/TabelPemetaan";
import { GalatPemetaan, KosongPemetaan, RangkaPemetaan } from "src/apps/guru-bk/pemetaan/KeadaanPemetaan";
import PemilihLingkupBk from "src/apps/guru-bk/dasbor/PemilihLingkupBk";
import GalatPanel from "src/apps/guru-bk/dasbor/GalatPanel";
import { keadaanKueri } from "src/apps/guru-bk/dasbor/hitungBk";
import HalamanBk from "src/apps/guru-bk/tampilan/HalamanBk";
import KepalaHalamanBk from "src/apps/guru-bk/tampilan/KepalaHalamanBk";
import { RADIUS, gayaKartu, useToken } from "src/apps/guru-bk/tampilan/tokenBk";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { useKueriPrivat } from "src/components/jurnal-bk/useKueriPrivat";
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
const PESAN_TERPUTUS = "Sambungan ke data murid terputus. Data tidak berubah. Coba lagi beberapa saat.";
// Dimensi yang diisi lewat pemetaan; ekstrakurikuler berasal dari data ekskul sekolah.
const DIMENSI_ISIAN = ["ekonomi", "geografis", "kesehatan", "kendaraan"];

/** True bila ada murid di lingkup ini tetapi belum ada satu pun data pada lima dimensi mereka. */
const belumAdaIsian = (ringkasan) => {
  const total = ringkasan.total_siswa;
  if (!(total > 0)) return false;
  const dimensi = (kode) => ringkasan.dimensi?.find((d) => d.kode === kode);
  const jumlah = (kode, kategori) => dimensi(kode)?.kategori?.find((k) => k.kode === kategori)?.jumlah ?? 0;
  return (
    DIMENSI_ISIAN.every((d) => jumlah(d, BELUM_DIISI) === total && !dimensi(d)?.jumlah_perhatian) &&
    jumlah("ekskul", "tidak_ikut") === total
  );
};

/** Pita keterangan di atas isi halaman. */
const CatatanHalaman = ({ children }) => {
  const t = useToken();
  return (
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
      {children}
    </Box>
  );
};

CatatanHalaman.propTypes = { children: PropTypes.node.isRequired };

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

  const { data: konteks } = useKonteksBk();
  const isKoordinator = Boolean(konteks?.is_koordinator);
  const lingkupEfektif = isKoordinator ? lingkup : LINGKUP.SAYA;

  const kueriRingkasan = useRingkasanPemetaan({
    lingkup: lingkupEfektif,
    kelasId,
  });
  const statusRingkasan = keadaanKueri(kueriRingkasan, "Data pemetaan gagal dimuat.");
  const ringkasan = statusRingkasan.data;
  // Ringkasan tersaring hanya memuat kelas terpilih; pilihan kelas butuh seluruh lingkup. Tanpa saringan kelas
  // kuncinya sama dengan ringkasan di atas, jadi tidak menambah permintaan.
  const kueriKelas = useRingkasanPemetaan({ lingkup: lingkupEfektif, kelasId: "" });
  const daftarKelas = (keadaanKueri(kueriKelas, "").data?.per_kelas || ringkasan?.per_kelas || []).map(
    (p) => ({ id: p.kelas.id, nama: p.kelas.nama, jumlah: p.jumlah_siswa }),
  );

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

  // Daftar berisi nama murid: hanya jawaban sukses pada pembukaan dan saringan ini. "Muat lagi" (limit) di luar saringan.
  const { page: _halaman, limit: _jumlah, ...saringanDaftar } = queryParams;
  const {
    data,
    memuat: isLoading,
    gagal: isError,
    isPlaceholderData,
    refetch,
    error: queryError,
  } = useKueriPrivat({
    kunci: ["bk-pemetaan-siswa", queryParams],
    saringan: saringanDaftar,
    queryFn: () => fetchSiswa(queryParams),
    enabled: Boolean(konteks?.aktif),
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
    saringan.push({ kode: "perhatian", label: "Perlu perhatian" });
  } else if (perhatian) {
    saringan.push({
      kode: "perhatian",
      label: `Perlu perhatian: ${dimensiMeta(perhatian)?.label}`,
    });
  }
  if (kelasId) {
    saringan.push({
      kode: "kelas",
      label: daftarKelas.find((k) => String(k.id) === kelasId)?.nama || "Kelas terpilih",
    });
  }
  if (searchInput.trim()) saringan.push({ kode: "cari", label: `Cari: ${searchInput.trim()}` });

  // "Prioritas" memasang urutan faktor terbanyak sendiri, jadi urutan itu ikut dilepas.
  const lepasUrut = stripAktif === "prioritas" ? { sort: "" } : {};
  const kosongkanCari = () => {
    setSearchInput("");
    setSearch("");
    setBatas(BATAS_AWAL);
  };
  const hapusSaringan = (kode) => {
    if (kode === "cari") return kosongkanCari();
    if (kode === "kelas") return setFilter({ kelas: "" });
    return setFilter({ kategori: "", perhatian: "", ...lepasUrut });
  };
  const aturUlang = () => {
    kosongkanCari();
    setFilter({ kategori: "", perhatian: "", kelas: "", ...lepasUrut });
  };

  const adaSaringan = Boolean(kategori || perhatian || search || kelasId);
  const tanpaKelas = konteks && konteks.kelas?.length === 0 && lingkupEfektif === LINGKUP.SAYA;

  const isiHalaman = () => {
    if (statusRingkasan.memuat && isLoading) return <RangkaPemetaan />;
    if (statusRingkasan.galat && isError) {
      return (
        <GalatPemetaan
          pesan={queryError?.response?.data?.msg || PESAN_TERPUTUS}
          onCobaLagi={() => {
            kueriRingkasan.refetch();
            refetch();
          }}
        />
      );
    }
    // Keadaan kosong penuh hanya bila memang tidak ada murid; pemetaan yang belum terisi tidak menutup daftar.
    if (ringkasan?.total_siswa === 0 && !adaSaringan) return <KosongPemetaan />;

    return (
      <>
        {ringkasan && belumAdaIsian(ringkasan) && (
          <CatatanHalaman>
            Pemetaan belum terisi. Wali murid yang mengisinya; daftar murid tetap bisa dicari dan dibuka.
          </CatatanHalaman>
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
          totalLingkup={total}
          isLoading={isLoading}
          isError={isError}
          pesanGalat={
            queryError?.response?.data?.msg || queryError?.message || "Periksa koneksi lalu coba lagi."
          }
          cari={searchInput}
          onCari={setSearchInput}
          kelasId={kelasId}
          daftarKelas={daftarKelas}
          onKelas={(v) => setFilter({ kelas: v })}
          urut={sort}
          onUrut={(v) => setFilter({ sort: v === "kelas" ? "" : v })}
          saringan={saringan}
          onHapusSaringan={hapusSaringan}
          onAturUlang={aturUlang}
          judulKosong={adaSaringan ? "Tidak ada murid yang cocok" : "Belum ada murid yang dipetakan"}
          onDetail={(s) => navigate(`/dashboard/guru-bk/murid/${s.id}`, { state: { dari: "pemetaan" } })}
          memuatLagi={isPlaceholderData}
          onMuatLagi={() => {
            // Selagi hasil sebelumnya belum tiba, klik ulang tidak menumpuk permintaan baru.
            if (!isPlaceholderData) setBatas((b) => b + LANGKAH_MUAT);
          }}
          onCobaLagi={() => refetch()}
        />
      </>
    );
  };

  return (
    <HalamanBk judulPeramban="Pemetaan Murid" keterangan="Pemetaan murid binaan Guru BK">
      <KepalaHalamanBk
        judul="Pemetaan Murid"
        sub="Profil ekonomi, geografis, kesehatan, kendaraan, dan ekstrakurikuler murid binaan"
        rahasia
      >
        {isKoordinator && (
          <PemilihLingkupBk
            value={lingkupEfektif}
            onChange={(v) => setFilter({ lingkup: v === LINGKUP.SAYA ? "" : v, kelas: "" })}
          />
        )}
      </KepalaHalamanBk>

      {tanpaKelas && (
        <CatatanHalaman>
          Akun ini belum memiliki kelas tanggung jawab. Minta koordinator BK menugaskan kelas di
          menu Tim BK.
        </CatatanHalaman>
      )}

      {isiHalaman()}
    </HalamanBk>
  );
};

export default PemetaanSiswaList;
