import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Box, ButtonBase, Skeleton } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconCalendarPlus,
  IconFileDownload,
  IconLock,
  IconMapSearch,
  IconPlus,
} from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import { DURASI_ALERT } from "src/hooks/useAutoHide";
import ExportProfilBkDialog from "src/components/pemetaan-siswa/ExportProfilBkDialog";
import PenangananDetailDialog from "src/components/jurnal-bk/PenangananDetailDialog";
import HapusPenangananDialog from "src/components/jurnal-bk/HapusPenangananDialog";
import KartuDimensi, { BarisNilai } from "src/apps/guru-bk/murid/KartuDimensi";
import RingkasanPermasalahan from "src/apps/guru-bk/murid/RingkasanPermasalahan";
import TimelinePenanganan from "src/apps/guru-bk/murid/TimelinePenanganan";
import {
  BK_API,
  DIMENSI,
  dimensiMeta,
  isBelumDiisi,
  labelJenisKelamin,
  teksNis,
} from "src/components/pemetaan-siswa/pemetaanConfig";
import { hariIniDi } from "src/components/jurnal-bk/jurnalConfig";
import {
  aksesDitolak,
  belumTerbukti,
  buangCacheMurid,
  cobaUlangBk,
  tanpaIsiRahasia,
} from "src/components/jurnal-bk/aksesBk";
import { catatMuridDilihat, lupakanMurid } from "src/apps/guru-bk/muridTerakhir";
import { mintaBuktiAkses } from "src/components/jurnal-bk/muridDitolak";
import { useKunciBuka } from "src/components/jurnal-bk/useKunciBuka";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import HalamanBk from "src/apps/guru-bk/tampilan/HalamanBk";
import {
  FONT_ISI,
  FONT_JUDUL,
  KASAR_BK,
  LACI_BK,
  PONSEL_BK,
  RADIUS,
  useToken,
} from "src/apps/guru-bk/tampilan/tokenBk";
import {
  ChipFaktor,
  KeadaanKosongBk,
  Kartu,
  TombolUtama,
} from "src/apps/guru-bk/tampilan/potonganBk";
import { GRADASI_MEREK, GRADASI_MEREK_HOVER } from "src/theme/admin/token";
import axiosInstance from "src/utils/axiosInstance";

const URL_BK = "/dashboard/guru-bk";
/** Dimensi yang isinya data pribadi; diberi penanda "Rahasia" seperti di rancangan. */
const DIMENSI_RAHASIA = ["ekonomi", "kesehatan"];

/** Baris kepala halaman tiap tombol aksi: dua kolom sama lebar di ponsel. */
const AKSI_PONSEL = {
  flex: "1 1 calc(50% - 5px)",
  minWidth: 0,
  px: "10px",
  whiteSpace: "normal",
  textAlign: "center",
  lineHeight: 1.25,
  justifyContent: "center",
};

/** Asal halaman menentukan jejak dan tombol Kembali; tautan tanpa state dianggap dari dasbor. */
const asalHalaman = (dari, siswaId) =>
  ({
    pemetaan: { label: "Pemetaan Murid", jalur: `${URL_BK}/pemetaan-siswa` },
    riwayat: { label: "Riwayat Murid", jalur: `${URL_BK}/riwayat-siswa/${siswaId}` },
  })[dari] || { label: "Dasbor BK", jalur: URL_BK };

const adaNilai = (v) => (Array.isArray(v) ? v.length > 0 : v !== null && v !== undefined && v !== "");

/** Seluruh lima dimensi benar-benar belum terisi (tanpa satu pun nilai mentah yang bisa ditampilkan). */
const pemetaanKosong = (d) =>
  ["ekonomi", "geografis", "kesehatan", "kendaraan"].every((k) => isBelumDiisi(d?.[k])) &&
  ![
    d.ekskul?.daftar,
    d.ekonomi.bantuan,
    d.ekonomi.tanggungan,
    d.ekonomi.pekerjaan_ayah,
    d.ekonomi.pekerjaan_ibu,
    d.geografis.jarak_km,
    d.geografis.desa,
    d.geografis.kecamatan,
    d.geografis.waktu_tempuh_menit,
    d.kesehatan.kondisi,
    d.kesehatan.alergi,
    d.kesehatan.golongan_darah,
    d.kendaraan.punya_sim,
  ].some(adaNilai);

// Isi tiap kartu dimensi. Nama field mengikuti GET /pemetaan/siswa/:id.
const ISI_DIMENSI = {
  ekonomi: (d) => (
    <>
      <BarisNilai label="Penghasilan orang tua">{d.label}</BarisNilai>
      <BarisNilai label="Pekerjaan ayah">{d.pekerjaan_ayah}</BarisNilai>
      <BarisNilai label="Pekerjaan ibu">{d.pekerjaan_ibu}</BarisNilai>
      <BarisNilai label="Jumlah tanggungan">{d.tanggungan ? `${d.tanggungan} orang` : null}</BarisNilai>
      <BarisNilai label="Bantuan sosial">
        {d.bantuan?.length ? d.bantuan.join(", ") : isBelumDiisi(d) ? null : "Tidak ada"}
      </BarisNilai>
    </>
  ),
  geografis: (d) => (
    <>
      <BarisNilai label="Alamat">
        {[d.desa, d.kecamatan && `Kec. ${d.kecamatan}`].filter(Boolean).join(", ") || null}
      </BarisNilai>
      <BarisNilai label="Jarak ke sekolah">
        {d.jarak_km != null ? `${d.jarak_km} km (${d.label})` : d.label}
      </BarisNilai>
      <BarisNilai label="Waktu tempuh">
        {d.waktu_tempuh_menit ? `± ${d.waktu_tempuh_menit} menit` : null}
      </BarisNilai>
    </>
  ),
  kesehatan: (d) => (
    <>
      <BarisNilai label="Status">{d.label}</BarisNilai>
      <BarisNilai label="Kondisi">
        {d.kondisi?.length ? d.kondisi.join(", ") : isBelumDiisi(d) ? null : "Tidak ada"}
      </BarisNilai>
      <BarisNilai label="Alergi">{d.alergi || (isBelumDiisi(d) ? null : "Tidak ada")}</BarisNilai>
      <BarisNilai label="Golongan darah">{d.golongan_darah}</BarisNilai>
    </>
  ),
  kendaraan: (d) => (
    <>
      <BarisNilai label="Moda ke sekolah">{d.label}</BarisNilai>
      <BarisNilai label="Punya SIM">{d.punya_sim == null ? null : d.punya_sim ? "Ya" : "Tidak"}</BarisNilai>
    </>
  ),
  ekskul: (d) => (
    <BarisNilai label="Ekskul diikuti" kosong={!d.daftar?.length}>
      {d.daftar?.length ? (
        <Box component="span" sx={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {d.daftar.map((nama) => (
            <ChipFaktor key={nama} lembut>
              {nama}
            </ChipFaktor>
          ))}
        </Box>
      ) : (
        "Belum mengikuti ekskul"
      )}
    </BarisNilai>
  ),
};

/** Tombol aksi sekunder di kepala halaman (rancangan .mh-ac .btn). */
const TombolGaris = ({ onClick, icon: Ikon, children }) => {
  const t = useToken();
  const Icon = Ikon;
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        minHeight: 44,
        px: "16px",
        border: `1px solid ${t.garis}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kertas,
        color: t.t9,
        font: `600 13px/1 ${FONT_ISI}`,
        whiteSpace: "nowrap",
        "&:hover": { bgcolor: t.kabut, borderColor: t.t4 },
        "&:active": { bgcolor: t.m50 },
        [PONSEL_BK]: AKSI_PONSEL,
      }}
    >
      <Icon size={18} />
      {children}
    </ButtonBase>
  );
};

TombolGaris.propTypes = {
  onClick: PropTypes.func,
  icon: PropTypes.elementType.isRequired,
  children: PropTypes.node,
};

/** Di ponsel jejak halaman diganti tombol ini (rancangan .mh-bk). */
const TombolKembali = ({ onClick }) => {
  const t = useToken();
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        gridArea: "bk",
        justifySelf: "start",
        display: "none",
        alignItems: "center",
        gap: "8px",
        minHeight: 44,
        px: "16px",
        m: "0 0 2px -2px",
        border: `1px solid ${t.garis}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kertas,
        color: t.t9,
        font: `600 13px/1 ${FONT_ISI}`,
        [PONSEL_BK]: { display: "inline-flex" },
      }}
    >
      <IconArrowLeft size={18} />
      Kembali
    </ButtonBase>
  );
};

TombolKembali.propTypes = { onClick: PropTypes.func.isRequired };

/** Jejak halaman (rancangan .bc): disembunyikan di ponsel. */
const Jejak = ({ asal, nama, onAsal }) => {
  const t = useToken();
  return (
    <Box
      component="nav"
      aria-label="Jejak halaman"
      sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px", fontSize: 13, color: t.t5, [PONSEL_BK]: { display: "none" } }}
    >
      <ButtonBase
        onClick={onAsal}
        sx={{ minHeight: 24, color: t.t5, font: `400 13px/1.6 ${FONT_ISI}`, "&:hover": { color: t.m600, textDecoration: "underline" }, [KASAR_BK]: { minHeight: 44 } }}
      >
        {asal}
      </ButtonBase>
      <Box component="span" aria-hidden sx={{ color: t.t4 }}>
        /
      </Box>
      <Box component="b" aria-current="page" sx={{ color: t.t9, fontWeight: 600 }}>
        {nama}
      </Box>
    </Box>
  );
};

Jejak.propTypes = { asal: PropTypes.string, nama: PropTypes.string, onAsal: PropTypes.func.isRequired };

const TAB = [
  { kode: "profil", label: "Profil Pemetaan" },
  { kode: "riwayat", label: "Riwayat Penanganan" },
];

/**
 * Halaman satu murid (rancangan "Halaman murid"): identitas dan aksi di atas, lalu dua tab,
 * Profil Pemetaan dan Riwayat Penanganan. Menggantikan laci profil untuk tautan yang perlu
 * dibagikan atau dibuka di tab baru.
 */
const HalamanMurid = () => {
  const t = useToken();
  const navigate = useNavigate();
  const lokasi = useLocation();
  const queryClient = useQueryClient();
  const { siswaId } = useParams();
  const timezone = useSchoolTimezone();
  const hariIni = hariIniDi(timezone);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") === "riwayat" ? "riwayat" : "profil";
  const [unduh, setUnduh] = useState(null);
  const [detail, setDetail] = useState(null);
  const [hapus, setHapus] = useState(null);
  const [pesan, setPesan] = useState("");
  const [galatHapus, setGalatHapus] = useState("");
  // Saringan kategori terikat ke muridnya, supaya berpindah murid tidak membawa saringan lama.
  const [saringan, setSaringan] = useState({ id: null, kode: "" });
  // Sekali server menolak murid ini, kuerinya dimatikan supaya cache yang dibuang tidak diminta lagi tanpa henti.
  const [ditolakId, setDitolakId] = useState(null);

  const safeId = useMemo(() => (siswaId && isUUID(siswaId) ? siswaId : null), [siswaId]);
  useEffect(() => {
    if (!safeId) navigate(`${URL_BK}/pemetaan-siswa`, { replace: true });
  }, [safeId, navigate]);

  const sudahDitolak = Boolean(safeId) && ditolakId === safeId;
  const buka = useKunciBuka(safeId);
  const kueriProfil = useQuery({
    queryKey: ["bk-pemetaan-siswa-detail", safeId, buka],
    queryFn: () =>
      mintaBuktiAkses(
        queryClient,
        async () => (await axiosInstance.get(`${BK_API}/pemetaan/siswa/${safeId}`)).data?.data,
        (profil) => (profil ? [safeId] : []),
      ),
    enabled: Boolean(safeId) && !sudahDitolak,
    gcTime: 0,
    retry: cobaUlangBk,
  });
  const kueriRiwayat = useQuery({
    queryKey: ["bk-riwayat-detail", safeId, buka],
    queryFn: async () => {
      const isi = (await axiosInstance.get(`${BK_API}/riwayat/${safeId}`)).data?.data;
      return isi && { ...isi, penanganan: (isi.penanganan || []).map(tanpaIsiRahasia) };
    },
    enabled: Boolean(safeId) && !sudahDitolak,
    gcTime: 0,
    retry: cobaUlangBk,
  });
  const ditolakBaru = aksesDitolak(kueriProfil.error) || aksesDitolak(kueriRiwayat.error);
  const ditolak = sudahDitolak || ditolakBaru;

  useEffect(() => {
    if (!ditolakBaru) return;
    setDitolakId(safeId);
    setDetail(null);
    setHapus(null);
    setUnduh(null);
    buangCacheMurid(queryClient, safeId);
  }, [ditolakBaru, safeId, queryClient]);

  // Kuncinya baru tiap pembukaan, jadi data hanya ada sesudah server menjawab sukses pada pembukaan ini, dan
  // disembunyikan bila pemeriksaan ulangnya gagal.
  const profilGagal = belumTerbukti(kueriProfil);
  const riwayatGagal = belumTerbukti(kueriRiwayat);
  const data = ditolak || profilGagal ? undefined : kueriProfil.data;
  const riwayat = ditolak || riwayatGagal ? undefined : kueriRiwayat.data;
  const isLoading = !data && !profilGagal;
  const galat = kueriProfil.error || kueriRiwayat.error;

  const penanganan = riwayat?.penanganan || [];
  const kategori = saringan.id === safeId ? saringan.kode : "";
  const pilihKategori = (kode) => setSaringan({ id: safeId, kode });
  const tersaring = kategori ? penanganan.filter((e) => e.kategori?.kode === kategori) : penanganan;
  const labelKategori = riwayat?.ringkasan?.per_kategori?.find((k) => k.kode === kategori)?.label || kategori;
  // Murid dibawa ke layar jurnal dan jadwal lewat state router, bukan lewat URL.
  const murid = data || riwayat?.siswa;
  const belumDipetakan = pemetaanKosong(data);

  // "Murid terakhir dilihat" di pencarian: hanya sesudah server menjawab, hanya di memori, dan dibuang saat ditolak.
  const namaDilihat = murid?.nama;
  const kelasIdDilihat = murid?.kelas?.id;
  const kelasNamaDilihat = murid?.kelas?.nama;
  useEffect(() => {
    if (ditolak) lupakanMurid(safeId);
    else catatMuridDilihat({ id: safeId, nama: namaDilihat, kelas: { id: kelasIdDilihat, nama: kelasNamaDilihat } });
  }, [ditolak, safeId, namaDilihat, kelasIdDilihat, kelasNamaDilihat]);
  const bukaDenganMurid = (jalur) => {
    if (!murid) return;
    navigate(jalur, { state: { muridTerpilih: { id: safeId } } });
  };
  const tampilkanPesan = (msg) => {
    setGalatHapus("");
    setPesan(msg);
    setTimeout(() => setPesan(""), DURASI_ALERT.success);
  };
  const tampilkanGalatHapus = (msg) => {
    setPesan("");
    setGalatHapus(msg);
    setTimeout(() => setGalatHapus(""), DURASI_ALERT.error);
  };

  const asal = asalHalaman(lokasi.state?.dari, safeId);
  const kembali = () => {
    if (typeof window !== "undefined" && window.history?.state?.idx > 0) navigate(-1);
    else navigate(asal.jalur);
  };
  const pilihTab = (kode) =>
    setSearchParams(kode === "profil" ? {} : { tab: kode }, { replace: true, state: lokasi.state });
  const tombolTab = (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const lain = tab === "profil" ? "riwayat" : "profil";
    pilihTab(lain);
    e.currentTarget.parentElement?.querySelector(`#tab-murid-${lain}`)?.focus();
  };

  if (ditolak) {
    return (
      <HalamanBk judulPeramban="Profil Murid" keterangan="Profil pemetaan dan riwayat penanganan murid">
        <KeadaanKosongBk
          icon={IconLock}
          judul="Data murid tidak dapat dibuka"
          aksiLabel="Kembali ke daftar murid"
          onAksi={() => navigate(`${URL_BK}/pemetaan-siswa`)}
        >
          Murid ini sudah tidak berada di kelas tanggung jawab akun ini.
        </KeadaanKosongBk>
      </HalamanBk>
    );
  }

  return (
    <HalamanBk judulPeramban="Profil Murid" keterangan="Profil pemetaan dan riwayat penanganan murid">
      <Jejak asal={asal.label} nama={data?.nama || "Murid"} onAsal={() => navigate(asal.jalur)} />

      {(galat || galatHapus || pesan) && (
        <Alerts error={galatHapus || (galat && (galat.response?.data?.msg || galat.message))} success={pesan} />
      )}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) auto",
          gridTemplateAreas: '"bk bk" "ttl ac" "fts ac"',
          gap: "10px 24px",
          alignItems: "start",
          [LACI_BK]: { gridTemplateColumns: "minmax(0, 1fr)", gridTemplateAreas: '"bk" "ttl" "fts" "ac"' },
        }}
      >
        <TombolKembali onClick={kembali} />

        <Box sx={{ gridArea: "ttl", minWidth: 0 }}>
          <Box
            component="h1"
            sx={{
              m: 0,
              font: `600 26px/1.25 ${FONT_JUDUL}`,
              color: t.t9,
              overflowWrap: "anywhere",
              [PONSEL_BK]: { fontSize: "clamp(17px,4.8vw,20px)", lineHeight: 1.3 },
            }}
          >
            {isLoading ? <Skeleton width={240} /> : (murid?.nama ?? "Murid")}
          </Box>
          <Box sx={{ fontSize: 15, color: t.t5 }}>
            {isLoading ? (
              <Skeleton width={260} />
            ) : profilGagal ? null : (
              <>
                {teksNis(data?.nis)} · {data?.kelas?.nama || "-"} · {labelJenisKelamin(data?.jenis_kelamin)}
              </>
            )}
          </Box>
        </Box>

        {/* Murid yang belum dipetakan tidak diberi faktor, sesuai rancangan. */}
        {!belumDipetakan && data?.perhatian?.length > 0 && (
          <Box sx={{ gridArea: "fts", display: "flex", flexWrap: "wrap", gap: "8px", mt: "2px" }}>
            {data.perhatian.map((f) => (
              <ChipFaktor key={f.dimensi}>{f.alasan || dimensiMeta(f.dimensi)?.label}</ChipFaktor>
            ))}
          </Box>
        )}

        <Box
          sx={{
            gridArea: "ac",
            alignSelf: "center",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "flex-end",
            gap: "10px",
            [LACI_BK]: { justifyContent: "flex-start", mt: "4px" },
          }}
        >
          <TombolGaris icon={IconFileDownload} onClick={() => murid && setUnduh(murid)}>
            Unduh Profil
          </TombolGaris>
          <TombolGaris icon={IconCalendarPlus} onClick={() => bukaDenganMurid(`${URL_BK}/jadwal`)}>
            Jadwalkan Konseling
          </TombolGaris>
          <TombolUtama
            icon={IconPlus}
            onClick={() => bukaDenganMurid(`${URL_BK}/jurnal/tambah`)}
            sx={{
              px: "16px",
              fontSize: "13px",
              background: GRADASI_MEREK,
              "&:hover": { background: GRADASI_MEREK_HOVER },
              [PONSEL_BK]: { ...AKSI_PONSEL, minHeight: 44, flexBasis: "100%", order: -1 },
            }}
          >
            Catat Penanganan
          </TombolUtama>
        </Box>
      </Box>

      <Box
        role="tablist"
        aria-label="Bagian profil murid"
        sx={{
          display: "flex",
          gap: "4px",
          borderBottom: `1px solid ${t.garis}`,
          borderRadius: "0px",
          overflowX: "auto",
          scrollbarWidth: "none",
          "&::-webkit-scrollbar": { display: "none" },
          [PONSEL_BK]: { px: "8px" },
        }}
      >
        {TAB.map((b) => {
          const aktif = tab === b.kode;
          return (
            <ButtonBase
              key={b.kode}
              id={`tab-murid-${b.kode}`}
              role="tab"
              aria-selected={aktif}
              aria-controls="panel-murid"
              tabIndex={aktif ? 0 : -1}
              onClick={() => pilihTab(b.kode)}
              onKeyDown={tombolTab}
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
                "&:hover": { bgcolor: t.kabut, color: aktif ? t.m600 : t.t9 },
                [PONSEL_BK]: { minHeight: 40, px: "12px", fontSize: "12.5px" },
                [KASAR_BK]: { minHeight: 44 },
              }}
            >
              {b.label}
              {b.kode === "riwayat" && penanganan.length > 0 && (
                <Box component="small" sx={{ ml: "6px", fontSize: 13, fontWeight: 600 }}>
                  {penanganan.length}
                </Box>
              )}
            </ButtonBase>
          );
        })}
      </Box>

      <Box
        id="panel-murid"
        role="tabpanel"
        aria-labelledby={`tab-murid-${tab}`}
        sx={{ display: "flex", flexDirection: "column", gap: "28px", minWidth: 0, borderRadius: "0px" }}
      >
        {tab === "profil" ? (
          <>
            <Box
              role="note"
              sx={{
                display: "flex",
                alignItems: "flex-start",
                gap: "8px",
                m: "0 0 6px",
                p: "10px 12px",
                borderRadius: `${RADIUS}px`,
                bgcolor: t.m50,
                fontSize: 14,
                lineHeight: 1.5,
                color: t.t7,
              }}
            >
              <Box component="span" aria-hidden sx={{ flex: "0 0 14px", display: "flex", mt: "2px", color: t.m600 }}>
                <IconLock size={14} />
              </Box>
              Profil berisi data kesehatan dan ekonomi. Hanya guru BK yang dapat melihatnya.
            </Box>

            {profilGagal ? (
              <KeadaanKosongBk
                icon={IconAlertTriangle}
                judul="Profil gagal dimuat"
                aksiLabel="Coba lagi"
                onAksi={() => kueriProfil.refetch()}
              >
                Periksa koneksi lalu coba lagi.
              </KeadaanKosongBk>
            ) : isLoading ? (
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px", [LACI_BK]: { gridTemplateColumns: "minmax(0, 1fr)" } }}>
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} variant="rounded" height={200} sx={{ borderRadius: `${RADIUS}px` }} />
                ))}
              </Box>
            ) : belumDipetakan ? (
              <KeadaanKosongBk icon={IconMapSearch} judul="Pemetaan belum diisi">
                Lima dimensi (ekonomi, geografis, kesehatan, kendaraan, ekstrakurikuler) belum terisi untuk {data.nama}.
                Faktor perlu perhatian muncul setelah pemetaan.
              </KeadaanKosongBk>
            ) : (
              <>
                <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px", [LACI_BK]: { gridTemplateColumns: "minmax(0, 1fr)" } }}>
                  {DIMENSI.map((d) => {
                    const isi = data?.[d.kode];
                    return (
                      <KartuDimensi
                        key={d.kode}
                        icon={d.icon}
                        label={d.label}
                        perhatian={Boolean(data?.perhatian?.some((p) => p.dimensi === d.kode))}
                        rahasia={DIMENSI_RAHASIA.includes(d.kode)}
                        belumDiisi={Boolean(isi) && isBelumDiisi(isi)}
                      >
                        {isi ? (
                          ISI_DIMENSI[d.kode](isi)
                        ) : (
                          <Box sx={{ gridColumn: "1 / -1", color: t.t5 }}>Belum ada data.</Box>
                        )}
                      </KartuDimensi>
                    );
                  })}
                </Box>
                <Box component="p" sx={{ m: "4px 0 0", pt: "12px", borderTop: `1px solid ${t.garis}`, borderRadius: "0px", fontSize: 14, color: t.t5 }}>
                  Pembukaan profil ini tercatat di log akses.
                </Box>
              </>
            )}
          </>
        ) : (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 340px) minmax(0, 1fr)",
              gap: "28px",
              alignItems: "start",
              [LACI_BK]: { gridTemplateColumns: "minmax(0, 1fr)" },
            }}
          >
            {!riwayatGagal && (
              <RingkasanPermasalahan ringkasan={riwayat?.ringkasan} kategori={kategori} onKategori={pilihKategori} />
            )}
            <Kartu judul="Timeline Penanganan" sx={riwayatGagal ? { gridColumn: "1 / -1" } : undefined}>
              <TimelinePenanganan
                key={safeId}
                entriList={tersaring}
                isLoading={!riwayat && !riwayatGagal}
                isError={riwayatGagal}
                onCobaLagi={() => kueriRiwayat.refetch()}
                kategori={kategori ? labelKategori : ""}
                onSemua={() => pilihKategori("")}
                namaMurid={murid?.nama}
                murid={murid ? [murid.nama, murid.kelas?.nama].filter(Boolean).join(" · ") : ""}
                hariIni={hariIni}
                zona={timezone}
                onDetail={setDetail}
                onUbah={(e) => navigate(`${URL_BK}/jurnal/edit/${e.id}`)}
                onHapus={setHapus}
                onTambah={() => bukaDenganMurid(`${URL_BK}/jurnal/tambah`)}
                onJadwalkan={() => bukaDenganMurid(`${URL_BK}/jadwal`)}
              />
            </Kartu>
          </Box>
        )}
      </Box>

      <ExportProfilBkDialog key={unduh?.id} siswa={murid ? unduh : null} onClose={() => setUnduh(null)} />
      <PenangananDetailDialog
        entri={detail}
        timezone={timezone}
        onClose={() => setDetail(null)}
        onUbah={(e) => {
          setDetail(null);
          navigate(`${URL_BK}/jurnal/edit/${e.id}`);
        }}
      />
      <HapusPenangananDialog
        entri={riwayat ? hapus : null}
        onClose={() => setHapus(null)}
        onSuccess={(msg) => {
          setHapus(null);
          tampilkanPesan(msg);
        }}
        onError={(msg) => {
          setHapus(null);
          tampilkanGalatHapus(msg);
        }}
      />
    </HalamanBk>
  );
};

export default HalamanMurid;
