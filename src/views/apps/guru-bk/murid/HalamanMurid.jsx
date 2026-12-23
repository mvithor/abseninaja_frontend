import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Box, ButtonBase, Skeleton } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import {
  IconAlertTriangle,
  IconCalendarPlus,
  IconChevronRight,
  IconDownload,
  IconLock,
  IconPlus,
} from "@tabler/icons-react";
import Alerts from "src/components/alerts/Alerts";
import PageContainer from "src/components/container/PageContainer";
import ExportProfilBkDialog from "src/components/pemetaan-siswa/ExportProfilBkDialog";
import PenangananDetailDialog from "src/components/jurnal-bk/PenangananDetailDialog";
import HapusPenangananDialog from "src/components/jurnal-bk/HapusPenangananDialog";
import LinimasaJurnal from "src/apps/guru-bk/jurnal/LinimasaJurnal";
import KartuDimensi, { BarisNilai } from "src/apps/guru-bk/murid/KartuDimensi";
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
import {
  FONT_ISI,
  FONT_JUDUL,
  JARAK,
  RADIUS,
  muatFontBk,
  useToken,
} from "src/apps/guru-bk/tampilan/tokenBk";
import { ChipFaktor, KeadaanKosongBk, TombolUtama } from "src/apps/guru-bk/tampilan/potonganBk";
import axiosInstance from "src/utils/axiosInstance";

const URL_BK = "/dashboard/guru-bk";
/** Dimensi yang isinya data pribadi; diberi penanda "Rahasia" seperti di prototipe. */
const DIMENSI_RAHASIA = ["ekonomi", "kesehatan"];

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
    <BarisNilai label="Ekskul diikuti">
      {d.daftar?.length ? d.daftar.join(", ") : "Tidak mengikuti ekskul"}
    </BarisNilai>
  ),
};

/** Tombol aksi sekunder di kepala halaman. */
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
        minHeight: 40,
        px: "16px",
        border: `1px solid ${t.garis}`,
        borderRadius: `${RADIUS}px`,
        bgcolor: t.kertas,
        color: t.t9,
        font: `600 13px/1 ${FONT_ISI}`,
        whiteSpace: "nowrap",
        "&:hover": { bgcolor: t.kabut },
      }}
    >
      <Icon size={16} />
      {children}
    </ButtonBase>
  );
};

TombolGaris.propTypes = {
  onClick: PropTypes.func,
  icon: PropTypes.elementType.isRequired,
  children: PropTypes.node,
};

/**
 * Halaman satu murid (prototipe "Halaman murid"): identitas dan aksi di atas, lalu dua tab,
 * Profil Pemetaan dan Riwayat Penanganan. Menggantikan laci profil untuk tautan yang perlu
 * dibagikan atau dibuka di tab baru.
 */
const HalamanMurid = () => {
  const t = useToken();
  const navigate = useNavigate();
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
  // Sekali server menolak murid ini, kuerinya dimatikan supaya cache yang dibuang tidak diminta lagi tanpa henti.
  const [ditolakId, setDitolakId] = useState(null);

  // Open Sans + Poppins hanya dimuat saat halaman BK bergaya baru dibuka (lihat tokenBk.js).
  useEffect(muatFontBk, []);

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
  // Murid dibawa ke layar jurnal dan jadwal lewat state router, bukan lewat URL.
  const murid = data || riwayat?.siswa;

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
    setPesan(msg);
    setTimeout(() => setPesan(""), 4000);
  };

  if (ditolak) {
    return (
      <PageContainer title="Profil Murid" description="Profil pemetaan dan riwayat penanganan murid">
        <KeadaanKosongBk
          icon={IconLock}
          judul="Data murid tidak dapat dibuka"
          aksiLabel="Kembali ke daftar murid"
          onAksi={() => navigate(`${URL_BK}/pemetaan-siswa`)}
        >
          Murid ini sudah tidak berada di kelas tanggung jawab akun ini.
        </KeadaanKosongBk>
      </PageContainer>
    );
  }

  return (
    <PageContainer title="Profil Murid" description="Profil pemetaan dan riwayat penanganan murid">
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
        <Box sx={{ display: "flex", alignItems: "center", gap: "4px", fontSize: 14, color: t.t5 }}>
          <ButtonBase
            onClick={() => navigate(URL_BK)}
            sx={{ minHeight: 32, px: "4px", borderRadius: "6px", color: t.m600, font: `600 14px/1 ${FONT_ISI}` }}
          >
            Dasbor BK
          </ButtonBase>
          <IconChevronRight size={14} />
          <Box component="span" sx={{ color: t.t9, fontWeight: 600 }}>
            {data?.nama || "Murid"}
          </Box>
        </Box>

        <Alerts error={galat && (galat.response?.data?.msg || galat.message)} success={pesan} />

        <Box
          sx={{
            display: "flex",
            alignItems: { xs: "stretch", md: "flex-start" },
            justifyContent: "space-between",
            flexDirection: { xs: "column", md: "row" },
            gap: "16px",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Box component="h1" sx={{ m: 0, font: `600 26px/1.25 ${FONT_JUDUL}`, color: t.t9 }}>
              {isLoading ? <Skeleton width={240} /> : (murid?.nama ?? "Murid")}
            </Box>
            <Box sx={{ mt: "2px", fontSize: 15, color: t.t5 }}>
              {isLoading ? (
                <Skeleton width={260} />
              ) : profilGagal ? null : (
                <>
                  {teksNis(data?.nis)} · {data?.kelas?.nama || "-"} ·{" "}
                  {labelJenisKelamin(data?.jenis_kelamin)}
                </>
              )}
            </Box>
            {data?.perhatian?.length > 0 && (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: "8px", mt: "10px" }}>
                {data.perhatian.map((f) => (
                  <ChipFaktor key={f.dimensi} icon={dimensiMeta(f.dimensi)?.icon}>
                    {f.alasan || dimensiMeta(f.dimensi)?.label}
                  </ChipFaktor>
                ))}
              </Box>
            )}
          </Box>

          <Box sx={{ display: "flex", flexWrap: "wrap", gap: "12px", flex: "0 0 auto" }}>
            <TombolGaris icon={IconDownload} onClick={() => murid && setUnduh(murid)}>
              Unduh Profil
            </TombolGaris>
            <TombolGaris
              icon={IconCalendarPlus}
              onClick={() => bukaDenganMurid(`${URL_BK}/jadwal`)}
            >
              Jadwalkan Konseling
            </TombolGaris>
            <TombolUtama icon={IconPlus} onClick={() => bukaDenganMurid(`${URL_BK}/jurnal/tambah`)}>
              Catat Penanganan
            </TombolUtama>
          </Box>
        </Box>

        <Box role="tablist" aria-label="Bagian profil murid" sx={{ display: "flex", gap: "4px", borderBottom: `1px solid ${t.garis}` }}>
          {[
            { kode: "profil", label: "Profil Pemetaan" },
            { kode: "riwayat", label: "Riwayat Penanganan", jumlah: penanganan.length },
          ].map((b) => {
            const aktif = tab === b.kode;
            return (
              <ButtonBase
                key={b.kode}
                role="tab"
                aria-selected={aktif}
                onClick={() => setSearchParams(b.kode === "profil" ? {} : { tab: b.kode }, { replace: true })}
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
                {b.label}
                {b.jumlah > 0 && (
                  <Box component="span" sx={{ ml: "6px", fontSize: 13, fontWeight: 600, color: t.t5 }}>
                    {b.jumlah}
                  </Box>
                )}
              </ButtonBase>
            );
          })}
        </Box>

        {tab === "profil" ? (
          <>
            <Box
              role="note"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                p: "14px 20px",
                borderRadius: `${RADIUS}px`,
                bgcolor: t.m50,
                fontSize: 15,
                lineHeight: 1.6,
                color: t.t7,
              }}
            >
              <Box sx={{ flex: "0 0 16px", display: "flex", color: t.m600 }}>
                <IconLock size={16} />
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
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }, gap: "20px" }}>
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} variant="rounded" height={200} sx={{ borderRadius: `${RADIUS}px` }} />
                ))}
              </Box>
            ) : (
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }, gap: "20px", alignItems: "start" }}>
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
                        <Box sx={{ fontSize: 14, color: t.t5 }}>Belum ada data.</Box>
                      )}
                    </KartuDimensi>
                  );
                })}
              </Box>
            )}
          </>
        ) : (
          <LinimasaJurnal
            perBulan
            tanpaNama
            entriList={penanganan}
            total={penanganan.length}
            hariIni={hariIni}
            isLoading={!riwayat && !riwayatGagal}
            isError={riwayatGagal}
            pesanGalat="Periksa koneksi lalu coba lagi."
            onCobaLagi={() => kueriRiwayat.refetch()}
            onDetail={setDetail}
            onUbah={(e) => navigate(`${URL_BK}/jurnal/edit/${e.id}`)}
            onHapus={setHapus}
            onTambah={() => bukaDenganMurid(`${URL_BK}/jurnal/tambah`)}
            onMuatLagi={() => {}}
          />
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
          tampilkanPesan(msg);
        }}
      />
    </PageContainer>
  );
};

export default HalamanMurid;
