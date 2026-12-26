import { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import PropTypes from "prop-types";
import { Box, ButtonBase, TablePagination } from "@mui/material";
import { IconAlertTriangle, IconSearch, IconShield, IconShieldLock } from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import TablePaginationActions from "src/components/table-pagination-actions/TablePaginationActions";
import Dropdown from "src/apps/admin-sekolah/dasbor/umum/Dropdown";
import { useToast } from "src/apps/admin-sekolah/dasbor/umum/konteksToast";
import PapanPengaduan, { RangkaPapan } from "src/apps/guru-bk/pengaduan/PapanPengaduan";
import {
  jumlahPaginasiPengaduan,
  LIMIT_MAKS_PENGADUAN,
  limitDaftarPengaduan,
  paramsDaftarPengaduan,
  pesanDaftarPengaduanTerpotong,
  PILIHAN_SEMUA_PENGADUAN,
} from "src/apps/guru-bk/pengaduan/List/paramsDaftarPengaduan";
import { namaTanpaGelar, URL_PENGADUAN } from "src/apps/guru-bk/pengaduan/pengaduanUtil";
import BilahGalatBk from "src/apps/guru-bk/tampilan/BilahGalatBk";
import InputCariBk from "src/apps/guru-bk/tampilan/InputCariBk";
import KepalaHalamanBk from "src/apps/guru-bk/tampilan/KepalaHalamanBk";
import { KeadaanKosongBk } from "src/apps/guru-bk/tampilan/potonganBk";
import {
  FONT_ISI,
  KASAR_BK,
  PONSEL_BK,
  RADIUS,
  SEMPIT_BK,
  campurWarna,
  gayaKartu,
  useToken,
} from "src/apps/guru-bk/tampilan/tokenBk";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { useKueriPrivat } from "src/components/jurnal-bk/useKueriPrivat";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import {
  KATEGORI_PENGADUAN,
  metaStatusPengaduan,
  URGENSI_PENGADUAN,
} from "src/components/pengaduan-bk/pengaduanConfig";
import axiosInstance from "src/utils/axiosInstance";
import { jagaMutasiSesi } from "src/utils/cacheSesi";
import { isKonflik, pesanGalat } from "src/components/perangkat-ajar/perangkatAjarConfig";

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

/** Segmen penugasan (rancangan .kseg.ad-seg): bergaris, selebar halaman di ponsel. */
const SegmenPenugasan = ({ opsi, value, onChange }) => {
  const t = useToken();
  return (
    <Box
      role="group"
      aria-label="Penugasan"
      sx={{
        display: "inline-flex",
        flexWrap: "wrap",
        gap: "2px",
        p: "2px",
        border: `1px solid ${t.garis}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kertas,
        [PONSEL_BK]: { display: "flex", width: "100%" },
      }}
    >
      {opsi.map((o) => {
        const aktif = o.nilai === value;
        return (
          <ButtonBase
            key={o.nilai}
            aria-pressed={aktif}
            onClick={() => onChange(o.nilai)}
            sx={{
              minHeight: 36,
              px: "14px",
              borderRadius: "10px",
              bgcolor: aktif ? t.m100 : "transparent",
              color: aktif ? t.m800 : t.t7,
              font: `600 13px/1 ${FONT_ISI}`,
              whiteSpace: "nowrap",
              "&:hover": { bgcolor: aktif ? t.m100 : t.kabut },
              [PONSEL_BK]: { flex: "1 1 0", px: "8px", whiteSpace: "normal", lineHeight: 1.3 },
              [KASAR_BK]: { minHeight: 44 },
            }}
          >
            {o.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
};

SegmenPenugasan.propTypes = {
  opsi: PropTypes.arrayOf(PropTypes.shape({ nilai: PropTypes.string, label: PropTypes.string })).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

/** Saringan kategori dan urgensi (rancangan .ad-sel). */
const Saringan = ({ id, label, semua, daftar, value, onPilih }) => (
  <Box sx={{ flex: "0 0 auto", minWidth: 164, [PONSEL_BK]: { flex: "1 1 100%" } }}>
    <Dropdown
      abaikanPilihUlang
      id={id}
      label={label}
      teks={daftar.find((d) => d.kode === value)?.label || semua}
      opsi={[{ kode: "", label: semua }, ...daftar].map((d) => ({ nilai: d.kode, teks: d.label, dipilih: d.kode === value }))}
      onPilih={onPilih}
      sxTombol={{ minHeight: 40, [KASAR_BK]: { minHeight: 44 } }}
    />
  </Box>
);

Saringan.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  semua: PropTypes.string.isRequired,
  daftar: PropTypes.array.isRequired,
  value: PropTypes.string.isRequired,
  onPilih: PropTypes.func.isRequired,
};

const PengaduanList = ({ terbuka }) => {
  const t = useToken();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const queryClient = useQueryClient();
  // Pesan dari laci rincian (mis. pengaduan sudah ditugaskan ulang ke BK lain).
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
  const [semuaKartu, setSemuaKartu] = useState(false);

  const { data: konteks } = useKonteksBk();
  const isKoordinator = Boolean(konteks?.is_koordinator);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const setParams = (perubahan) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(perubahan).forEach(([k, v]) => {
          if (v) next.set(k, v);
          else next.delete(k);
        });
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
  const lihatDarurat = () => {
    ubahUrgensi("darurat");
    setParams({ kelompok: "", ditugaskan: "" });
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

  // Cuplikan laporan bersifat rahasia dan penugasan bisa berpindah: hanya jawaban sukses pada pembukaan dan saringan ini.
  // Halaman dan jumlah baris di luar saringan.
  const { page: _halaman, limit: _jumlah, ...saringan } = params;
  const { data, gagal, isPlaceholderData, error, refetch } = useKueriPrivat({
    kunci: ["bk-pengaduan", params],
    saringan,
    queryFn: () => fetchPengaduan(params),
    refetchInterval: 60_000, // pengaduan bisa masuk kapan saja
  });

  // Halaman yang kosong karena totalnya menyusut (pengaduan pindah kelompok) mundur ke halaman terakhir.
  useEffect(() => {
    if (!data || isPlaceholderData || page === 0 || data.list.length > 0) return;
    setPage(Math.max(0, Math.ceil(data.total / limitDaftarPengaduan(rowsPerPage)) - 1));
  }, [data, isPlaceholderData, page, rowsPerPage]);

  const segarkanSetelahKonflik = () => {
    queryClient.invalidateQueries({ queryKey: ["bk-pengaduan"] });
    queryClient.invalidateQueries({ queryKey: ["bk-pengaduan-detail"] });
  };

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
        const baru = res?.data;
        toast({
          judul: "Pengaduan diambil",
          teks: baru?.ditugaskan_ke?.nama
            ? `${baru.kode_tiket} sekarang atas nama ${namaTanpaGelar(baru.ditugaskan_ke.nama)}.`
            : res?.msg,
        });
      },
      onError: (err) => {
        if (isKonflik(err)) segarkanSetelahKonflik();
        toast({ judul: "Gagal menugaskan pengaduan", teks: pesanGalat(err, "Coba lagi beberapa saat."), jenis: "galat" });
      },
    }),
  );

  // Seret kartu ke kolom lain.
  const pindah = useMutation(
    jagaMutasiSesi({
      mutationFn: async ({ id, status }) => (await axiosInstance.patch(`${BK_API}/pengaduan/${id}`, { status })).data,
      onSuccess: (_res, { kodeTiket, status }) => {
        queryClient.invalidateQueries({ queryKey: ["bk-pengaduan"] });
        queryClient.invalidateQueries({ queryKey: ["bk-pengaduan-detail"] });
        toast({ judul: "Status diubah", teks: `${kodeTiket} menjadi ${metaStatusPengaduan(status).label}.` });
      },
      onError: (err) => {
        if (isKonflik(err) || err?.response?.status === 404) segarkanSetelahKonflik();
        toast({ judul: "Gagal mengubah status", teks: pesanGalat(err, "Coba lagi beberapa saat."), jenis: "galat" });
      },
    }),
  );

  const bukaRincian = (p, state) => {
    if (isUUID(p.id)) navigate(`${URL_PENGADUAN}/${p.id}${location.search || ""}`, state && { state });
  };
  const pindahkan = (p, status) => {
    // Menutup butuh alasan: dibuka di laci, bukan langsung dikirim.
    if (status === "ditutup") bukaRincian(p, { tutup: true });
    else if (!pindah.isPending) pindah.mutate({ id: p.id, status, kodeTiket: p.kode_tiket });
  };

  const ringkasan = data?.ringkasan;
  const infoHitung = { rowsPerPage, total: data?.total, diterima: data?.list?.length };
  const pesanTerpotong = gagal || isPlaceholderData ? null : pesanDaftarPengaduanTerpotong(infoHitung);
  const kolom = kelompok === "arsip" ? KOLOM_ARSIP : KOLOM_AKTIF;
  const perKolom = (data?.list || []).reduce((acc, p) => {
    const kode = p.status?.kode;
    (acc[kode] = acc[kode] || []).push(p);
    return acc;
  }, {});
  const adaFilter = Boolean(kategori || urgensi || search || searchInput || ditugaskan);
  // Kosong hanya sesudah server menjawab; kegagalan memuat tampil sebagai galat, bukan daftar kosong.
  const kosong = Boolean(data) && data.list.length === 0;
  const tampilAlat = adaFilter || Boolean(data?.list.length);
  // Halaman hanya perlu bila satu permintaan tidak memuat semuanya.
  const perluPaginasi =
    Boolean(data) && (rowsPerPage !== PILIHAN_SEMUA_PENGADUAN || data.total > LIMIT_MAKS_PENGADUAN);

  const pesanGagal = error?.response?.data?.msg || "Sambungan ke data terputus. Pengaduan yang sudah masuk tetap aman.";

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ mb: "20px" }}>
        <KepalaHalamanBk
          judul="Pengaduan Anonim Murid"
          sub={
            <Box
              component="span"
              sx={{ display: "flex", alignItems: "flex-start", gap: "8px", color: t.t7, "& svg": { flex: "0 0 14px", mt: "5px", color: t.m600 } }}
            >
              <IconShieldLock size={14} aria-hidden="true" />
              <span>
                Identitas pelapor tidak dicatat sistem. Balasan hanya terbaca pelapor lewat kode tiketnya.
                {!isKoordinator && " Daftar ini hanya memuat pengaduan yang ditugaskan kepada akun ini."}
              </span>
            </Box>
          }
        >
          {ringkasan?.darurat_aktif > 0 && (
            <ButtonBase
              onClick={lihatDarurat}
              sx={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                minHeight: 40,
                px: "14px",
                border: `1px solid ${campurWarna(t.darurat, t.garis, 45)}`,
                borderRadius: `${RADIUS}px`,
                bgcolor: campurWarna(t.darurat, t.kertas, 6),
                color: t.darurat,
                font: `600 13px/1 ${FONT_ISI}`,
                flex: "0 0 auto",
                [KASAR_BK]: { minHeight: 44 },
              }}
            >
              <IconAlertTriangle size={16} aria-hidden="true" />
              {ringkasan.darurat_aktif} darurat belum ditangani
            </ButtonBase>
          )}
        </KepalaHalamanBk>
      </Box>

      {pesanMasuk && (
        <Box
          role="note"
          sx={{ mb: "20px", p: "12px 16px", borderRadius: `${RADIUS}px`, bgcolor: t.penanda, fontSize: 15, lineHeight: 1.6, color: t.t9 }}
        >
          {pesanMasuk}
        </Box>
      )}

      <Box
        role="tablist"
        aria-label="Status pengaduan"
        sx={{
          display: "flex",
          gap: "4px",
          mb: "20px",
          borderBottom: `1px solid ${t.garis}`,
          borderRadius: "0px",
          // Di ponsel tab selebar layar: margin negatifnya sama dengan jarak sisi isi kerangka (portalKerangkaBk).
          [PONSEL_BK]: { overflowX: "auto", scrollbarWidth: "none", mx: "calc(-1 * clamp(14px, 4.2vw, 18px))", px: "8px", "&::-webkit-scrollbar": { display: "none" } },
        }}
      >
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
              onClick={() => setParams({ kelompok: tab.kode === "aktif" ? "" : tab.kode, ditugaskan: "" })}
              sx={{
                flex: "0 0 auto",
                px: "14px",
                minHeight: 44,
                font: `600 13px/1.4 ${FONT_ISI}`,
                color: aktif ? t.m600 : t.t5,
                borderBottom: `2px solid ${aktif ? t.m500 : "transparent"}`,
                mb: "-1px",
                borderRadius: 0,
                whiteSpace: "nowrap",
                "&:hover": { color: aktif ? t.m600 : t.t9, bgcolor: t.kabut },
                [PONSEL_BK]: { minHeight: 40, px: "12px", fontSize: "12.5px" },
                [SEMPIT_BK]: { px: "10px" },
              }}
            >
              {tab.label}
            </ButtonBase>
          );
        })}
      </Box>

      {tampilAlat && (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 16px", mb: "24px" }}>
          <InputCariBk
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Cari isi atau kode tiket"
            sx={{ flex: "1 1 240px", maxWidth: 320, [PONSEL_BK]: { maxWidth: "none", flexBasis: "100%" } }}
          />
          {isKoordinator && (kelompok === "aktif" || ditugaskan) && (
            <SegmenPenugasan
              opsi={[
                { nilai: "semua", label: "Semua" },
                {
                  nilai: "belum",
                  label: `Belum ditugaskan${ringkasan ? ` (${ringkasan.belum_ditugaskan})` : ""}`,
                },
                { nilai: "saya", label: "Tugas saya" },
              ]}
              value={ditugaskan || "semua"}
              onChange={(v) => setParams({ ditugaskan: v === "semua" ? "" : v })}
            />
          )}
          <Saringan id="ad-k" label="Kategori" semua="Semua kategori" daftar={KATEGORI_PENGADUAN} value={kategori} onPilih={ubahKategori} />
          <Saringan id="ad-u" label="Urgensi" semua="Semua urgensi" daftar={URGENSI_PENGADUAN} value={urgensi} onPilih={ubahUrgensi} />
        </Box>
      )}

      {gagal && (
        <Box sx={{ mb: "20px" }}>
          <BilahGalatBk judul="Pengaduan belum bisa dimuat" onCobaLagi={() => refetch()}>{pesanGagal}</BilahGalatBk>
        </Box>
      )}

      {gagal ? null : !data ? (
        <RangkaPapan />
      ) : kosong && !adaFilter ? (
        <Box sx={gayaKartu(t)}>
          <KeadaanKosongBk
            icon={IconShield}
            judul={kelompok === "aktif" ? "Tidak ada pengaduan aktif" : "Belum ada yang selesai atau ditutup"}
          >
            Murid mengirim pengaduan tanpa nama lewat aplikasi. Pengaduan yang masuk tampil di sini
            {isKoordinator ? "" : " setelah ditugaskan ke akun ini"}, dan identitas pelapor tidak dicatat.
          </KeadaanKosongBk>
        </Box>
      ) : (
        <>
          {kosong && (
            <Box sx={{ ...gayaKartu(t), mb: "20px" }}>
              <KeadaanKosongBk icon={IconSearch} judul="Tidak ada pengaduan yang cocok">
                Ubah kata kunci atau pilihan saringan untuk melihat pengaduan lain.
              </KeadaanKosongBk>
            </Box>
          )}
          <PapanPengaduan
            kolom={kolom}
            perKolom={perKolom}
            terbuka={terbuka}
            bolehAmbil={isKoordinator}
            sedangAmbil={ambil.isPending}
            semuaKartu={semuaKartu}
            onTampilkanSemua={() => setSemuaKartu(true)}
            onAmbil={(p) => ambil.mutate(p.id)}
            onPindah={pindahkan}
            onBuka={bukaRincian}
          />
          <Box component="p" sx={{ m: "16px 0 0", fontSize: 13, lineHeight: 1.6, color: t.t5 }}>
            Seret kartu ke kolom lain untuk mengubah status, atau buka kartu dan ubah di bagian Kelola pengaduan.
            {pesanTerpotong ? ` ${pesanTerpotong}` : ""}
          </Box>
          {perluPaginasi && (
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
  );
};

PengaduanList.propTypes = { terbuka: PropTypes.string };

export default PengaduanList;
