import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Box } from "@mui/material";
import { validate as isUUID } from "uuid";
import { IconPlus } from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import RingkasJurnal from "src/apps/guru-bk/jurnal/RingkasJurnal";
import SaringJurnal from "src/apps/guru-bk/jurnal/SaringJurnal";
import LinimasaJurnal from "src/apps/guru-bk/jurnal/LinimasaJurnal";
import PemilihLingkupBk from "src/apps/guru-bk/dasbor/PemilihLingkupBk";
import JurnalAdd from "src/views/apps/guru-bk/jurnal/JurnalAdd";
import JurnalEdit from "src/views/apps/guru-bk/jurnal/JurnalEdit";
import PenangananDetailDialog from "src/components/jurnal-bk/PenangananDetailDialog";
import HapusPenangananDialog from "src/components/jurnal-bk/HapusPenangananDialog";
import { tanpaIsiRahasia } from "src/components/jurnal-bk/aksesBk";
import { useKueriPrivat } from "src/components/jurnal-bk/useKueriPrivat";
import PermintaanAksesBanner from "src/components/jurnal-bk/PermintaanAksesBanner";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { BK_API, LINGKUP } from "src/components/pemetaan-siswa/pemetaanConfig";
import { hariIniDi, STATUS_PENANGANAN } from "src/components/jurnal-bk/jurnalConfig";
import { parseTanggalYMD } from "src/components/perangkat-ajar/perangkatAjarConfig";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import HalamanBk from "src/apps/guru-bk/tampilan/HalamanBk";
import KepalaHalamanBk from "src/apps/guru-bk/tampilan/KepalaHalamanBk";
import PemilihRentangBk from "src/apps/guru-bk/tampilan/PemilihRentangBk";
import { labelRentang, pintasanJurnal, tambahHari } from "src/apps/guru-bk/tampilan/hariBk";
import { PONSEL_BK } from "src/apps/guru-bk/tampilan/tokenBk";
import { TombolUtama } from "src/apps/guru-bk/tampilan/potonganBk";
import axiosInstance from "src/utils/axiosInstance";

const BATAS_AWAL = 50; // kontrak API: "Tampilkan lebih banyak" menaikkan limit 50 → 100 → 150
const LANGKAH_MUAT = 50;
const BATAS_MAKS = 1000; // server menolak limit di atas ini; sesudahnya pindah halaman

const tanggalSah = (v) => (v && parseTanggalYMD(v) ? v : null);

const fetchJurnal = async (params) => {
  const res = await axiosInstance.get(`${BK_API}/jurnal`, { params });
  return {
    list: (res.data?.data || []).map(tanpaIsiRahasia),
    total: res.data?.meta?.total ?? 0,
    ringkasan: res.data?.meta?.ringkasan || null,
  };
};

// Rentang tanggal dan saringan disimpan di URL (?dari, sampai, rentang=semua, lingkup, penulis, jenis_layanan,
// kategori, status) supaya tautan dari dasbor membuka tampilan yang tepat dan bertahan saat refresh.
const JurnalHarianPage = () => {
  const timezone = useSchoolTimezone();
  const hariIni = hariIniDi(timezone);
  const [searchParams, setSearchParams] = useSearchParams();
  const semuaTanggal = searchParams.get("rentang") === "semua";
  const dari = semuaTanggal ? null : tanggalSah(searchParams.get("dari")) || tambahHari(hariIni, -29);
  const sampai = semuaTanggal ? null : tanggalSah(searchParams.get("sampai")) || hariIni;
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
  // Dialog formulir di atas daftar: { jenis: 'tambah' } atau { jenis: 'ubah', id }.
  const [formulir, setFormulir] = useState(null);
  const tutupFormulir = () => setFormulir(null);
  const tambah = () => setFormulir({ jenis: "tambah" });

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
    tanggal_mulai: dari ?? undefined,
    tanggal_selesai: sampai ?? undefined,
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

  const pilihRentang = (a, b) =>
    a ? setParam({ rentang: "", dari: a, sampai: b || a }) : setParam({ rentang: "semua", dari: "", sampai: "" });

  const tampilkanPesan = (setter, msg) => {
    setter(msg);
    setTimeout(() => setter(""), 4000);
  };

  const handleUbah = (entri) => {
    if (isUUID(entri.id)) setFormulir({ jenis: "ubah", id: entri.id });
  };

  const adaSaringan = Boolean(status || jenisLayanan || kategori || penulis || search);
  const rentangDiubah = ["rentang", "dari", "sampai"].some((k) => searchParams.get(k));
  const aturUlang = () => {
    setSearchInput("");
    setSearch("");
    setParam({ status: "", jenis_layanan: "", kategori: "", penulis: "", rentang: "", dari: "", sampai: "" });
  };

  return (
    <HalamanBk judulPeramban="Jurnal Harian" keterangan="Jurnal harian penanganan murid">
      <PermintaanAksesBanner timezone={timezone} onLihatCatatan={setDetail} />

      <KepalaHalamanBk judul="Jurnal Harian" sub="Catatan penanganan murid oleh guru BK" rahasia>
        <Box sx={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", borderRadius: "0px", [PONSEL_BK]: { flexDirection: "column", alignItems: "stretch" } }}>
          {isKoordinator && (
            <PemilihLingkupBk
              value={lingkupEfektif}
              onChange={(v) => setParam({ lingkup: v === LINGKUP.SAYA ? "" : v })}
            />
          )}
          <TombolUtama icon={IconPlus} onClick={tambah}>
            Catat Penanganan
          </TombolUtama>
        </Box>
      </KepalaHalamanBk>

      {(error || success) && <Alerts error={error} success={success} />}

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
            keterangan: semuaTanggal ? "catatan seluruhnya" : "catatan pada periode ini",
          },
          { label: "Murid ditangani", nilai: ringkasan?.jumlah_siswa, keterangan: "murid berbeda" },
          {
            label: "Perlu tindak lanjut",
            nilai: ringkasan?.tindak_lanjut,
            keterangan: ringkasan?.tindak_lanjut === 0 ? "semua sudah ditindaklanjuti" : "belum selesai",
          },
        ]}
      />

      <Box sx={{ mb: "4px", borderRadius: "0px", [PONSEL_BK]: { mb: "8px" } }}>
        <SaringJurnal
          status={status}
          hitungStatus={hitungStatus}
          onStatus={(kode) => setParam({ status: kode })}
          penulis={penulis}
          onPenulis={(v) => setParam({ penulis: v === "saya" ? "saya" : "" })}
          cari={searchInput}
          onCari={setSearchInput}
          labelRentang={dari ? labelRentang(dari, sampai) : "Semua tanggal"}
          pemilihRentang={
            <PemilihRentangBk
              dari={dari}
              sampai={sampai}
              hariIni={hariIni}
              maks={hariIni}
              pintasan={pintasanJurnal(hariIni)}
              onPilih={pilihRentang}
              sisi="right"
            />
          }
          jenisLayanan={jenisLayanan}
          kategori={kategori}
          onFilter={setParam}
          onAturUlang={adaSaringan || rentangDiubah ? aturUlang : undefined}
        />
      </Box>

      <LinimasaJurnal
        harian
        entriList={data?.list || []}
        total={(data?.total ?? 0) - (halaman - 1) * BATAS_MAKS}
        hariIni={hariIni}
        zona={timezone}
        semuaTanggal={semuaTanggal}
        isLoading={memuat}
        isError={gagal}
        pesanGalat={queryError?.response?.data?.msg}
        adaSaringan={adaSaringan}
        onAturUlang={aturUlang}
        onDetail={setDetail}
        onUbah={handleUbah}
        onHapus={setHapus}
        onTambah={tambah}
        onMuatLagi={muatLagi}
        labelMuat={batas < BATAS_MAKS ? undefined : "Tampilkan catatan berikutnya"}
        sedangMuat={Boolean(isPlaceholderData)}
        onAwal={halaman > 1 ? () => setJendela({ sidik, n: 1 }) : undefined}
        onCobaLagi={() => {
          refetch();
          ulangSemua();
          ulangDirujuk();
        }}
        konfirmasiHapus={
          <HapusPenangananDialog
            sebaris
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
        }
      />

      <PenangananDetailDialog
        entri={detail}
        timezone={timezone}
        onClose={() => setDetail(null)}
        onUbah={(e) => {
          setDetail(null);
          handleUbah(e);
        }}
      />
      {formulir?.jenis === "tambah" && <JurnalAdd onTutup={tutupFormulir} />}
      {formulir?.jenis === "ubah" && <JurnalEdit id={formulir.id} onTutup={tutupFormulir} />}
    </HalamanBk>
  );
};

export default JurnalHarianPage;
