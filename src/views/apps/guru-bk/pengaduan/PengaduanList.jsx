import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Box, ButtonBase, InputBase, MenuItem, TablePagination } from "@mui/material";
import { IconAlertTriangle, IconSearch, IconShieldLock } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import Alerts from "src/components/alerts/Alerts";
import PageContainer from "src/components/container/PageContainer";
import CustomSelect from "src/components/forms/theme-elements/CustomSelect";
import TablePaginationActions from "src/components/table-pagination-actions/TablePaginationActions";
import PapanPengaduan, { PapanKosong } from "src/apps/guru-bk/pengaduan/PapanPengaduan";
import {
  jumlahPaginasiPengaduan,
  limitDaftarPengaduan,
  paramsDaftarPengaduan,
  pesanDaftarPengaduanTerpotong,
  PILIHAN_SEMUA_PENGADUAN,
} from "src/apps/guru-bk/pengaduan/List/paramsDaftarPengaduan";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import {
  KATEGORI_PENGADUAN,
  URGENSI_PENGADUAN,
} from "src/components/pengaduan-bk/pengaduanConfig";
import {
  FONT_ISI,
  FONT_JUDUL,
  JARAK,
  RADIUS,
  campurWarna,
  muatFontBk,
  useToken,
} from "src/apps/guru-bk/tampilan/tokenBk";
import { Segmen, TombolKecil } from "src/apps/guru-bk/tampilan/potonganBk";
import axiosInstance from "src/utils/axiosInstance";
import { jagaMutasiSesi } from "src/utils/cacheSesi";
import { isKonflik, pesanGalat } from "src/components/perangkat-ajar/perangkatAjarConfig";

const URL_PENGADUAN = "/dashboard/guru-bk/pengaduan";

const KOLOM_AKTIF = [
  { kode: "baru", label: "Baru" },
  { kode: "ditinjau", label: "Ditinjau" },
  { kode: "ditindaklanjuti", label: "Ditindaklanjuti" },
];
const KOLOM_ARSIP = [
  { kode: "selesai", label: "Selesai" },
  { kode: "ditutup", label: "Ditutup" },
];

const fetchPengaduan = async (params) => {
  const res = await axiosInstance.get(`${BK_API}/pengaduan`, { params });
  return {
    list: res.data?.data || [],
    total: res.data?.meta?.total ?? 0,
    ringkasan: res.data?.meta?.ringkasan || null,
  };
};

const PengaduanList = () => {
  const t = useToken();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  // Pesan dari halaman rincian (mis. pengaduan sudah ditugaskan ulang ke BK lain).
  const pesanMasuk = location.state?.pesan;
  const [searchParams, setSearchParams] = useSearchParams();
  const kelompok = searchParams.get("kelompok") === "arsip" ? "arsip" : "aktif";
  const ditugaskan = searchParams.get("ditugaskan") || "";
  const [kategori, setKategori] = useState("");
  const [urgensi, setUrgensi] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  // Bawaan "Semua": papan menampilkan seluruh kelompok; halaman dipakai untuk arsip di atas batas server.
  const [rowsPerPage, setRowsPerPage] = useState(PILIHAN_SEMUA_PENGADUAN);
  const [pesan, setPesan] = useState("");
  const [galat, setGalat] = useState("");

  // Open Sans + Poppins hanya dimuat saat halaman BK bergaya baru dibuka (lihat tokenBk.js).
  useEffect(muatFontBk, []);

  const { data: konteks } = useKonteksBk();
  const isKoordinator = Boolean(konteks?.is_koordinator);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const setParam = (k, v) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (v) next.set(k, v);
        else next.delete(k);
        return next;
      },
      { replace: true },
    );
    setPage(0);
  };

  // Setiap perubahan saringan kembali ke halaman pertama.
  const ubahKategori = (v) => {
    setKategori(v);
    setPage(0);
  };
  const ubahUrgensi = (v) => {
    setUrgensi(v);
    setPage(0);
  };

  // "Semua" meminta batas maksimum server (tanpa limit server memotong di 50 baris).
  const params = paramsDaftarPengaduan({
    kelompok,
    ditugaskan,
    kategori,
    urgensi,
    search,
    page,
    rowsPerPage,
  });

  const { data, isError, isPlaceholderData, error, refetch } = useQuery({
    queryKey: ["bk-pengaduan", params],
    queryFn: () => fetchPengaduan(params),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000, // pengaduan bisa masuk kapan saja
  });

  // Halaman yang kosong karena totalnya menyusut (pengaduan pindah kelompok) mundur ke halaman terakhir.
  useEffect(() => {
    if (!data || isPlaceholderData || page === 0 || data.list.length > 0) return;
    setPage(Math.max(0, Math.ceil(data.total / limitDaftarPengaduan(rowsPerPage)) - 1));
  }, [data, isPlaceholderData, page, rowsPerPage]);

  // "Ambil" menugaskan pengaduan ke diri sendiri. Server hanya mengizinkan koordinator menugaskan, dan
  // `hanya_bila_belum_ditugaskan` membuatnya menolak (409) bila sudah ditugaskan ke anggota lain.
  const ambil = useMutation(
    jagaMutasiSesi({
      mutationFn: async (id) =>
        (
          await axiosInstance.patch(`${BK_API}/pengaduan/${id}`, {
            ditugaskan_ke: konteks?.id,
            hanya_bila_belum_ditugaskan: true,
          })
        ).data,
      onSuccess: (res) => {
        queryClient.invalidateQueries({ queryKey: ["bk-pengaduan"] });
        setPesan(res?.msg || "Pengaduan ditugaskan ke akun ini");
        setTimeout(() => setPesan(""), 4000);
      },
      onError: (err) => {
        if (isKonflik(err)) {
          queryClient.invalidateQueries({ queryKey: ["bk-pengaduan"] });
          queryClient.invalidateQueries({ queryKey: ["bk-pengaduan-detail"] });
        }
        setGalat(pesanGalat(err, "Gagal menugaskan pengaduan"));
        setTimeout(() => setGalat(""), 4000);
      },
    }),
  );

  const ringkasan = data?.ringkasan;
  const infoHitung = { rowsPerPage, total: data?.total, diterima: data?.list?.length };
  const pesanTerpotong = isError || isPlaceholderData ? null : pesanDaftarPengaduanTerpotong(infoHitung);
  const kolom = kelompok === "arsip" ? KOLOM_ARSIP : KOLOM_AKTIF;
  const perKolom = (data?.list || []).reduce((acc, p) => {
    const kode = p.status?.kode;
    (acc[kode] = acc[kode] || []).push(p);
    return acc;
  }, {});
  const adaFilter = Boolean(kategori || urgensi || search || ditugaskan);
  // Kosong hanya sesudah server menjawab; kegagalan memuat tampil sebagai galat, bukan daftar kosong.
  const gagalMuat = !data && isError;
  const kosong = Boolean(data) && data.list.length === 0;

  const gayaKontrol = {
    minHeight: 40,
    borderRadius: `${RADIUS}px`,
    border: `1px solid ${t.t4}`,
    bgcolor: t.kertas,
    color: t.t9,
    fontFamily: FONT_ISI,
    fontSize: 15,
    px: "14px",
  };

  return (
    <PageContainer title="Pengaduan Anonim" description="Pengaduan anonim murid">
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
              Pengaduan Anonim Murid
            </Box>
            <Box
              sx={{
                display: "flex",
                alignItems: "flex-start",
                gap: "8px",
                mt: "4px",
                fontSize: 15,
                lineHeight: 1.6,
                color: t.t7,
                "& svg": { flex: "0 0 14px", mt: "5px", color: t.m600 },
              }}
            >
              <IconShieldLock size={14} />
              <span>
                Identitas pelapor tidak dicatat sistem. Balasan hanya terbaca pelapor lewat kode
                tiketnya.
                {!isKoordinator && " Daftar ini hanya memuat pengaduan yang ditugaskan kepada akun ini."}
              </span>
            </Box>
          </Box>
          {ringkasan?.darurat_aktif > 0 && (
            <ButtonBase
              onClick={() => ubahUrgensi("darurat")}
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                minHeight: 40,
                px: "14px",
                border: `1px solid ${campurWarna(t.darurat, t.garis, 45)}`,
                borderRadius: `${RADIUS}px`,
                bgcolor: campurWarna(t.darurat, t.kertas, 6),
                color: t.darurat,
                font: `600 13px/1 ${FONT_ISI}`,
                flex: "0 0 auto",
              }}
            >
              <IconAlertTriangle size={16} />
              {ringkasan.darurat_aktif} darurat belum ditangani
            </ButtonBase>
          )}
        </Box>

        <Alerts
          error={galat || (isError && (error?.response?.data?.msg || error?.message))}
          success={pesan}
        />
        {pesanMasuk && (
          <Box
            role="note"
            sx={{
              p: "12px 16px",
              borderRadius: `${RADIUS}px`,
              bgcolor: t.penanda,
              fontSize: 15,
              lineHeight: 1.6,
              color: t.t9,
            }}
          >
            {pesanMasuk}
          </Box>
        )}

        <Box role="tablist" aria-label="Kelompok pengaduan" sx={{ display: "flex", gap: "4px", borderBottom: `1px solid ${t.garis}` }}>
          {[
            { kode: "aktif", label: `Aktif${ringkasan ? ` (${ringkasan.aktif})` : ""}` },
            { kode: "arsip", label: "Selesai & Ditutup" },
          ].map((tab) => {
            const aktif = kelompok === tab.kode;
            return (
              <ButtonBase
                key={tab.kode}
                role="tab"
                aria-selected={aktif}
                onClick={() => setParam("kelompok", tab.kode === "aktif" ? "" : tab.kode)}
                sx={{
                  px: "14px",
                  minHeight: 44,
                  font: `600 13px/1.4 ${FONT_ISI}`,
                  color: aktif ? t.m600 : t.t5,
                  borderBottom: `2px solid ${aktif ? t.m500 : "transparent"}`,
                  mb: "-1px",
                  borderRadius: 0,
                  whiteSpace: "nowrap",
                }}
              >
                {tab.label}
              </ButtonBase>
            );
          })}
        </Box>

        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 16px" }}>
          <Box sx={{ position: "relative", flex: "1 1 240px", maxWidth: { sm: 320 } }}>
            <Box aria-hidden sx={{ position: "absolute", left: 14, top: 11, color: t.t5, display: "flex", pointerEvents: "none" }}>
              <IconSearch size={18} />
            </Box>
            <InputBase
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari isi atau kode tiket"
              inputProps={{ "aria-label": "Cari isi atau kode tiket" }}
              sx={{ ...gayaKontrol, width: "100%", pl: "40px" }}
            />
          </Box>
          {isKoordinator && (
            <Segmen
              ariaLabel="Penugasan"
              opsi={[
                { nilai: "semua", label: "Semua" },
                {
                  nilai: "belum",
                  label: `Belum ditugaskan${ringkasan?.belum_ditugaskan ? ` (${ringkasan.belum_ditugaskan})` : ""}`,
                },
                { nilai: "saya", label: "Tugas saya" },
              ]}
              value={ditugaskan || "semua"}
              onChange={(v) => setParam("ditugaskan", v === "semua" ? "" : v)}
            />
          )}
          <CustomSelect variant="standard"
            value={kategori}
            onChange={(e) => ubahKategori(e.target.value)}
            displayEmpty
            input={<InputBase sx={{ ...gayaKontrol, minWidth: 164 }} />}
            inputProps={{ "aria-label": "Semua kategori" }}
          >
            <MenuItem value="">Semua kategori</MenuItem>
            {KATEGORI_PENGADUAN.map((k) => (
              <MenuItem key={k.kode} value={k.kode}>
                {k.label}
              </MenuItem>
            ))}
          </CustomSelect>
          <CustomSelect variant="standard"
            value={urgensi}
            onChange={(e) => ubahUrgensi(e.target.value)}
            displayEmpty
            input={<InputBase sx={{ ...gayaKontrol, minWidth: 164 }} />}
            inputProps={{ "aria-label": "Semua urgensi" }}
          >
            <MenuItem value="">Semua urgensi</MenuItem>
            {URGENSI_PENGADUAN.map((u) => (
              <MenuItem key={u.kode} value={u.kode}>
                {u.label}
              </MenuItem>
            ))}
          </CustomSelect>
        </Box>

        {gagalMuat ? (
          <PapanKosong judul="Pengaduan gagal dimuat">
            <Box sx={{ mb: "14px" }}>Periksa sambungan lalu muat ulang daftar ini.</Box>
            <TombolKecil onClick={() => refetch()}>Coba lagi</TombolKecil>
          </PapanKosong>
        ) : kosong ? (
          <PapanKosong
            judul={
              adaFilter
                ? "Tidak ada pengaduan yang cocok"
                : kelompok === "aktif"
                  ? "Tidak ada pengaduan aktif"
                  : "Belum ada pengaduan yang selesai atau ditutup"
            }
          >
            {adaFilter
              ? "Ubah kata kunci atau lepas saringan di atas."
              : kelompok === "aktif"
                ? `Pengaduan yang dikirim murid secara anonim akan muncul di sini${isKoordinator ? "" : ", setelah ditugaskan ke akun ini"}.`
                : "Pengaduan yang sudah selesai atau ditutup akan diarsipkan di sini."}
          </PapanKosong>
        ) : (
          <>
            <PapanPengaduan
              kolom={kolom}
              perKolom={perKolom}
              isLoading={!data}
              bolehAmbil={isKoordinator}
              sedangAmbil={ambil.isPending}
              onAmbil={(p) => ambil.mutate(p.id)}
              onBuka={(p) => isUUID(p.id) && navigate(`${URL_PENGADUAN}/${p.id}`)}
            />
            <Box sx={{ m: 0, fontSize: 13, lineHeight: 1.6, color: t.t5 }}>
              Buka kartu untuk membaca rincian, membalas pelapor, dan mengubah statusnya di bagian
              Kelola pengaduan.
              {pesanTerpotong ? ` ${pesanTerpotong}` : ""}
            </Box>
            {data && (
              <TablePagination
                component="div"
                rowsPerPageOptions={[10, 25, 50, { label: "Semua", value: PILIHAN_SEMUA_PENGADUAN }]}
                count={jumlahPaginasiPengaduan(infoHitung)}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={(_e, p) => setPage(p)}
                onRowsPerPageChange={(e) => {
                  setRowsPerPage(parseInt(e.target.value, 10));
                  setPage(0);
                }}
                ActionsComponent={TablePaginationActions}
              />
            )}
          </>
        )}
      </Box>
    </PageContainer>
  );
};

export default PengaduanList;
