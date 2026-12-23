import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Box } from "@mui/material";
import { validate as isUUID } from "uuid";
import { IconLock, IconPlus } from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import PageContainer from "src/components/container/PageContainer";
import PemilihTanggal from "src/components/forms/pemilih/PemilihTanggal";
import RingkasJurnal from "src/apps/guru-bk/jurnal/RingkasJurnal";
import SaringJurnal from "src/apps/guru-bk/jurnal/SaringJurnal";
import LinimasaJurnal from "src/apps/guru-bk/jurnal/LinimasaJurnal";
import PemilihLingkupBk from "src/apps/guru-bk/dasbor/PemilihLingkupBk";
import PenangananDetailDialog from "src/components/jurnal-bk/PenangananDetailDialog";
import HapusPenangananDialog from "src/components/jurnal-bk/HapusPenangananDialog";
import { tanpaIsiRahasia } from "src/components/jurnal-bk/aksesBk";
import { useKueriPrivat } from "src/components/jurnal-bk/useKueriPrivat";
import PermintaanAksesBanner from "src/components/jurnal-bk/PermintaanAksesBanner";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { BK_API, LINGKUP } from "src/components/pemetaan-siswa/pemetaanConfig";
import { hariIniDi, STATUS_PENANGANAN } from "src/components/jurnal-bk/jurnalConfig";
import { formatTanggalYMD, parseTanggalYMD } from "src/components/perangkat-ajar/perangkatAjarConfig";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import { FONT_ISI, FONT_JUDUL, JARAK, muatFontBk, useToken } from "src/apps/guru-bk/tampilan/tokenBk";
import { TombolUtama } from "src/apps/guru-bk/tampilan/potonganBk";
import axiosInstance from "src/utils/axiosInstance";

const URL_JURNAL = "/dashboard/guru-bk/jurnal";
const BATAS_AWAL = 50; // kontrak API: "Tampilkan lebih banyak" menaikkan limit 50 → 100 → 150
const LANGKAH_MUAT = 50;
const BATAS_MAKS = 1000; // server menolak limit di atas ini; sesudahnya pindah halaman

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const geserTanggal = (ymd, hari) => {
  const d = parseTanggalYMD(ymd);
  d.setDate(d.getDate() + hari);
  return formatTanggalYMD(d);
};

/** "16 Nov – 15 Des 2026", atau satu tanggal bila rentangnya sehari; lintas tahun memuat kedua tahun. */
const labelRentang = (dari, sampai) => {
  const a = parseTanggalYMD(dari);
  const b = parseTanggalYMD(sampai);
  if (!a || !b) return "-";
  const akhir = `${b.getDate()} ${BULAN[b.getMonth()]} ${b.getFullYear()}`;
  if (dari === sampai) return akhir;
  const sama = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  const tahunAwal = a.getFullYear() === b.getFullYear() ? "" : ` ${a.getFullYear()}`;
  return `${a.getDate()}${sama ? "" : ` ${BULAN[a.getMonth()]}`}${tahunAwal} – ${akhir}`;
};

const fetchJurnal = async (params) => {
  const res = await axiosInstance.get(`${BK_API}/jurnal`, { params });
  return {
    list: (res.data?.data || []).map(tanpaIsiRahasia),
    total: res.data?.meta?.total ?? 0,
    ringkasan: res.data?.meta?.ringkasan || null,
  };
};

// Rentang tanggal dan saringan disimpan di URL (?dari, sampai, lingkup, penulis, jenis_layanan,
// kategori, status) supaya tautan dari dasbor membuka tampilan yang tepat dan bertahan saat refresh.
const JurnalHarianPage = () => {
  const t = useToken();
  const navigate = useNavigate();
  const timezone = useSchoolTimezone();
  const hariIni = hariIniDi(timezone);
  const [searchParams, setSearchParams] = useSearchParams();
  const dari = searchParams.get("dari") || geserTanggal(hariIni, -29);
  const sampai = searchParams.get("sampai") || hariIni;
  // Referensi Date stabil antar render selama tanggalnya sama (MUI membandingkan prop value dengan ===).
  const batasHariIni = useMemo(() => parseTanggalYMD(hariIni), [hariIni]);
  const dariTanggal = useMemo(() => parseTanggalYMD(dari), [dari]);
  const sampaiTanggal = useMemo(() => parseTanggalYMD(sampai), [sampai]);
  const lingkup = searchParams.get("lingkup") || LINGKUP.SAYA;
  const penulis = searchParams.get("penulis") || "";
  const jenisLayanan = searchParams.get("jenis_layanan") || "";
  const kategori = searchParams.get("kategori") || "";
  const status = searchParams.get("status") || "";

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [batas, setBatas] = useState(BATAS_AWAL);
  const [detail, setDetail] = useState(null);
  const [hapus, setHapus] = useState(null);

  // Open Sans + Poppins hanya dimuat saat halaman BK bergaya baru dibuka (lihat tokenBk.js).
  useEffect(muatFontBk, []);

  const { data: konteks } = useKonteksBk();
  const isKoordinator = Boolean(konteks?.is_koordinator);
  const lingkupEfektif = isKoordinator ? lingkup : LINGKUP.SAYA;

  const setParam = useCallback(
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

  const dasar = {
    tanggal_mulai: dari,
    tanggal_selesai: sampai,
    lingkup: lingkupEfektif,
    penulis: penulis || undefined,
    jenis_layanan: jenisLayanan || undefined,
    kategori: kategori || undefined,
    q: search || undefined,
  };
  const saringanAktif = { ...dasar, status: status || undefined };
  // Halaman di atas 1 terikat pada saringan saat dibuka; saringan lain kembali ke halaman 1.
  const sidik = JSON.stringify(saringanAktif);
  const [jendela, setJendela] = useState({ sidik: "", n: 1 });
  const halaman = jendela.sidik === sidik ? jendela.n : 1;
  const params = { ...saringanAktif, page: halaman, limit: batas };

  // Baris berisi nama murid: hanya jawaban sukses pada pembukaan dan saringan ini (useKueriPrivat).
  const { data, memuat, gagal, error: queryError, isPlaceholderData, refetch } = useKueriPrivat({
    kunci: ["bk-jurnal", params],
    saringan: saringanAktif,
    queryFn: () => fetchJurnal(params),
    refetchOnWindowFocus: false,
  });

  // Penghitung pada tombol status dihitung tanpa saringan status, supaya angkanya tidak ikut
  // menyusut saat satu status dipilih. Dua permintaan ringan (limit 1) sudah cukup: "Semua" dan
  // "Perlu tindak lanjut" datang dari ringkasan, "Dirujuk" dari total, sisanya "Selesai".
  const paramHitung = { ...dasar, page: 1, limit: 1 };
  const { data: semua, gagal: gagalSemua, refetch: ulangSemua } = useKueriPrivat({
    kunci: ["bk-jurnal", paramHitung],
    saringan: paramHitung,
    queryFn: () => fetchJurnal(paramHitung),
  });
  const paramDirujuk = { ...paramHitung, status: STATUS_PENANGANAN.DIRUJUK };
  const { data: dirujuk, gagal: gagalDirujuk, refetch: ulangDirujuk } = useKueriPrivat({
    kunci: ["bk-jurnal", paramDirujuk],
    saringan: paramDirujuk,
    queryFn: () => fetchJurnal(paramDirujuk),
  });

  // Catatan di halaman terakhir bisa habis terhapus: mundur satu halaman, bukan menampilkan kosong.
  const halamanHabis = halaman > 1 && !isPlaceholderData && data?.list.length === 0;
  useEffect(() => {
    if (halamanHabis) setJendela({ sidik, n: halaman - 1 });
  }, [halamanHabis, sidik, halaman]);

  const muatLagi = () => {
    if (batas < BATAS_MAKS) setBatas((b) => Math.min(b + LANGKAH_MUAT, BATAS_MAKS));
    else setJendela({ sidik, n: halaman + 1 });
  };

  const ringkasan = semua?.ringkasan;
  const totalSemua = semua?.total;
  const nTindakLanjut = ringkasan?.tindak_lanjut;
  const nDirujuk = dirujuk?.total;
  const hitungStatus = {
    semua: totalSemua,
    [STATUS_PENANGANAN.TINDAK_LANJUT]: nTindakLanjut,
    [STATUS_PENANGANAN.DIRUJUK]: nDirujuk,
    [STATUS_PENANGANAN.SELESAI]:
      totalSemua != null && nTindakLanjut != null && nDirujuk != null
        ? Math.max(0, totalSemua - nTindakLanjut - nDirujuk)
        : undefined,
  };

  const setRentang = (kunci, tanggal) => {
    const ymd = formatTanggalYMD(tanggal);
    if (!ymd) return;
    if (kunci === "dari") setParam({ dari: ymd, sampai: ymd > sampai ? ymd : sampai });
    else setParam({ sampai: ymd, dari: ymd < dari ? ymd : dari });
  };

  const tampilkanPesan = (setter, msg) => {
    setter(msg);
    setTimeout(() => setter(""), 4000);
  };

  const handleUbah = (entri) => {
    if (isUUID(entri.id)) navigate(`${URL_JURNAL}/edit/${entri.id}`);
  };

  const adaSaringan = Boolean(status || jenisLayanan || kategori || penulis || search);
  // Rentang tanggal tetap kecil dan selebar 160 supaya muat di dalam menu pintasan saringan.
  const sxTanggal = { textField: { size: "small", sx: { width: 160 } } };

  return (
    <PageContainer title="Jurnal Harian" description="Jurnal harian penanganan murid">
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
        <PermintaanAksesBanner timezone={timezone} onLihatCatatan={setDetail} />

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
              Jurnal Harian
            </Box>
            <Box sx={{ mt: "2px", fontSize: 15, color: t.t5 }}>
              Catatan penanganan murid oleh guru BK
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
          <Box sx={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            {isKoordinator && (
              <PemilihLingkupBk
                value={lingkupEfektif}
                onChange={(v) => setParam({ lingkup: v === LINGKUP.SAYA ? "" : v })}
              />
            )}
            <TombolUtama icon={IconPlus} onClick={() => navigate(`${URL_JURNAL}/tambah`)}>
              Catat Penanganan
            </TombolUtama>
          </Box>
        </Box>

        <Alerts
          error={error || (gagal && (queryError?.response?.data?.msg || queryError?.message))}
          success={success}
        />

        <RingkasJurnal
          isLoading={!semua}
          gagal={gagalSemua || gagalDirujuk}
          onCobaLagi={() => {
            ulangSemua();
            ulangDirujuk();
          }}
          metrik={[
            {
              label: "Penanganan",
              nilai: ringkasan?.jumlah_penanganan,
              keterangan: "catatan pada periode ini",
            },
            { label: "Murid ditangani", nilai: ringkasan?.jumlah_siswa, keterangan: "murid berbeda" },
            {
              label: "Perlu tindak lanjut",
              nilai: ringkasan?.tindak_lanjut,
              keterangan: "belum selesai",
            },
          ]}
        />

        <SaringJurnal
          status={status}
          hitungStatus={hitungStatus}
          onStatus={(kode) => setParam({ status: kode })}
          penulis={penulis}
          onPenulis={(v) => setParam({ penulis: v === "saya" ? "saya" : "" })}
          cari={searchInput}
          onCari={setSearchInput}
          labelRentang={labelRentang(dari, sampai)}
          pemilihRentang={
            <>
              <PemilihTanggal
                label="Dari"
                value={dariTanggal}
                onChange={(d) => setRentang("dari", d)}
                maxDate={batasHariIni}
                fullWidth={false}
                slotProps={sxTanggal}
              />
              <PemilihTanggal
                label="Sampai"
                value={sampaiTanggal}
                onChange={(d) => setRentang("sampai", d)}
                maxDate={batasHariIni}
                fullWidth={false}
                slotProps={sxTanggal}
              />
            </>
          }
          onPintasan={(hari) => setParam({ dari: geserTanggal(hariIni, -hari), sampai: hariIni })}
          jenisLayanan={jenisLayanan}
          kategori={kategori}
          onFilter={setParam}
        />

        <LinimasaJurnal
          entriList={data?.list || []}
          total={(data?.total ?? 0) - (halaman - 1) * BATAS_MAKS}
          hariIni={hariIni}
          isLoading={memuat}
          isError={gagal}
          pesanGalat={queryError?.response?.data?.msg || "Periksa koneksi lalu coba lagi."}
          adaSaringan={adaSaringan}
          onDetail={setDetail}
          onUbah={handleUbah}
          onHapus={setHapus}
          onTambah={() => navigate(`${URL_JURNAL}/tambah`)}
          onMuatLagi={muatLagi}
          labelMuat={batas < BATAS_MAKS ? undefined : "Tampilkan catatan berikutnya"}
          sedangMuat={Boolean(isPlaceholderData)}
          onAwal={halaman > 1 ? () => setJendela({ sidik, n: 1 }) : undefined}
          onCobaLagi={() => {
            refetch();
            ulangSemua();
            ulangDirujuk();
          }}
        />
      </Box>

      <PenangananDetailDialog
        entri={detail}
        timezone={timezone}
        onClose={() => setDetail(null)}
        onUbah={(e) => {
          setDetail(null);
          handleUbah(e);
        }}
      />
      <HapusPenangananDialog
        entri={data ? hapus : null}
        onClose={() => setHapus(null)}
        onSuccess={(msg) => {
          setHapus(null);
          tampilkanPesan(setSuccess, msg);
        }}
        onError={(msg) => {
          setHapus(null);
          tampilkanPesan(setError, msg);
        }}
      />
    </PageContainer>
  );
};

export default JurnalHarianPage;
