import { useCallback, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, Button } from "@mui/material";
import { useSelector } from "react-redux";
import { useQuery } from "@tanstack/react-query";
import { IconNotes } from "@tabler/icons-react";
import axiosInstance from "src/utils/axiosInstance";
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
import HalamanBk from "src/apps/guru-bk/tampilan/HalamanBk";
import KepalaHalamanBk from "src/apps/guru-bk/tampilan/KepalaHalamanBk";
import { LACI_BK, RADIUS, useToken } from "src/apps/guru-bk/tampilan/tokenBk";
import { TautanKartu } from "src/apps/guru-bk/tampilan/potonganBk";
import StripRingkasan from "src/apps/guru-bk/dasbor/StripRingkasan";
import TabBagian from "src/apps/guru-bk/dasbor/TabBagian";
import { ID_PANEL, idTab } from "src/apps/guru-bk/dasbor/idTab";
import PanduanSiapkan from "src/apps/guru-bk/dasbor/PanduanSiapkan";
import GrafikDimensi from "src/apps/guru-bk/dasbor/GrafikDimensi";
import DaftarPrioritas from "src/apps/guru-bk/dasbor/DaftarPrioritas";
import LinimasaJadwal from "src/apps/guru-bk/dasbor/LinimasaJadwal";
import DaftarPengaduan from "src/apps/guru-bk/dasbor/DaftarPengaduan";
import DaftarTindakLanjut from "src/apps/guru-bk/dasbor/DaftarTindakLanjut";
import DialogTindakLanjut from "src/apps/guru-bk/dasbor/DialogTindakLanjut";
import TabelKelasBinaan from "src/apps/guru-bk/dasbor/TabelKelasBinaan";
import PemilihLingkupBk from "src/apps/guru-bk/dasbor/PemilihLingkupBk";
import { belumDipetakanDari, keadaanKueri, tanpaIsiRahasia } from "src/apps/guru-bk/dasbor/hitungBk";

const URL_PEMETAAN = "/dashboard/guru-bk/pemetaan-siswa";
const URL_JADWAL = "/dashboard/guru-bk/jadwal";
const URL_JURNAL = "/dashboard/guru-bk/jurnal";
const URL_PENGADUAN = "/dashboard/guru-bk/pengaduan";
const URL_TIM = "/dashboard/guru-bk/tim-bk";

// Tiga tab, satu bagian tampil (disimpan di ?bagian=).
const BAGIAN = [
  { kode: "pemetaan", label: "Pemetaan & Prioritas" },
  { kode: "layanan", label: "Layanan Hari Ini" },
  { kode: "tindak-lanjut", label: "Tindak Lanjut & Kelas" },
];
const MAKS_TINDAK_LANJUT = 5;
const MAKS_PENGADUAN = 4;
// Hitungan tindak lanjut di dasbor tidak dibatasi tanggal, sedangkan Jurnal Harian bawaannya 30 hari.
const AWAL_ARSIP = "2000-01-01";

/** Dua kartu berdampingan; menumpuk di 1100px ke bawah. */
const kisi = (kolom) => ({
  display: "grid",
  gridTemplateColumns: kolom,
  gap: "28px",
  alignItems: "start",
  [LACI_BK]: { gridTemplateColumns: "minmax(0, 1fr)" },
});
const KISI_UTAMA = kisi("minmax(0, 1.55fr) minmax(0, 1fr)");
const KISI_BAWAH = kisi("minmax(0, 1fr) minmax(0, 1.25fr)");

/** "HH:mm" di zona waktu sekolah. */
const jamDi = (timeZone, waktu = new Date()) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(waktu);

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
  // Catatan yang dibuka dari permintaan izin baca, dan yang dibuka dari daftar tindak lanjut.
  const [penanganan, setPenanganan] = useState(null);
  const [tindak, setTindak] = useState(null);
  const tutupTindak = useCallback(() => setTindak(null), []);
  const [dimensiSorot, setDimensiSorot] = useState("");
  const timezone = useSchoolTimezone();
  const hariIni = hariIniDi(timezone);
  const jamSekarang = jamDi(timezone);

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

  const total = ringkasan?.total_siswa ?? 0;
  const jumlahKelas = ringkasan?.per_kelas?.length ?? 0;
  const perlu = ringkasan?.total_perhatian ?? 0;
  const prioritas = ringkasan?.total_prioritas ?? 0;
  // Keadaan penyiapan hanya disimpulkan dari ringkasan yang benar-benar sudah dijawab server.
  const belumAdaKelas = Boolean(ringkasan) && total === 0 && jumlahKelas === 0;
  const belumDipetakan = belumDipetakanDari(ringkasan);
  const belumSiap = belumAdaKelas || belumDipetakan;

  // Jadwal hari ini: dipakai angka "Konseling hari ini" di strip dan linimasa bagian Layanan.
  const paramJadwal = {
    lingkup: LINGKUP.SAYA,
    tanggal_mulai: hariIni,
    tanggal_selesai: hariIni,
  };
  // Kartu jadwal dan pengaduan memuat data murid: salinan lama tidak tampil bila pemeriksaan aksesnya gagal.
  const kueriJadwal = useKueriPrivat({
    kunci: ["bk-jadwal", paramJadwal],
    saringan: paramJadwal,
    queryFn: async () =>
      (await axiosInstance.get(`${BK_API}/jadwal`, { params: paramJadwal })).data?.data || [],
    enabled: aktif,
  });

  const statusJadwal = keadaanKueri(
    { data: kueriJadwal.data, isError: kueriJadwal.gagal, error: kueriJadwal.error },
    "Jadwal gagal dimuat.",
  );
  const jadwal = statusJadwal.data || [];

  // Hanya selama penyiapan: apakah sudah ada sesi terjadwal dari hari ini ke depan (langkah "Atur jadwal").
  const paramTerjadwal = { lingkup: LINGKUP.SAYA, status: "terjadwal", tanggal_mulai: hariIni };
  const { data: terjadwal } = useQuery({
    queryKey: ["bk-jadwal", paramTerjadwal],
    queryFn: async () =>
      (await axiosInstance.get(`${BK_API}/jadwal`, { params: paramTerjadwal })).data?.data || [],
    enabled: aktif && belumSiap,
  });
  const adaJadwal = Boolean(terjadwal?.length) || jadwal.length > 0;

  // Pengaduan aktif: angka darurat menempel di tab, jadi diambil dari bagian mana pun.
  const paramPengaduan = { kelompok: "aktif", limit: MAKS_PENGADUAN };
  const kueriPengaduan = useKueriPrivat({
    kunci: ["bk-pengaduan", paramPengaduan],
    saringan: paramPengaduan,
    queryFn: async () => {
      const res = await axiosInstance.get(`${BK_API}/pengaduan`, { params: paramPengaduan });
      return { list: res.data?.data || [], ringkasan: res.data?.meta?.ringkasan || {} };
    },
    refetchInterval: 60_000,
    enabled: aktif,
  });

  const statusPengaduan = keadaanKueri(
    { data: kueriPengaduan.data, isError: kueriPengaduan.gagal, error: kueriPengaduan.error },
    "Pengaduan gagal dimuat.",
  );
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

  // Pengingat jurnal hari ini (rancangan: bilah "Jurnal belum diisi"). Hanya di bagian Layanan pada hari sekolah.
  const paramJurnalHariIni = { tanggal_mulai: hariIni, tanggal_selesai: hariIni, limit: 1 };
  const { data: jurnalHariIni } = useQuery({
    queryKey: ["bk-jurnal", paramJurnalHariIni],
    queryFn: async () =>
      (await axiosInstance.get(`${BK_API}/jurnal`, { params: paramJurnalHariIni })).data?.meta
        ?.total ?? 0,
    enabled: aktif && bagian === "layanan" && !belumSiap,
  });

  // Tautan ke Pemetaan Murid membawa lingkup yang sedang dilihat.
  const bukaPemetaan = (params = {}) => {
    const query = new URLSearchParams({
      ...(lingkupEfektif === LINGKUP.SEMUA ? { lingkup: LINGKUP.SEMUA } : {}),
      ...params,
    });
    navigate(`${URL_PEMETAAN}${query.toString() ? `?${query}` : ""}`);
  };
  const bukaProfil = (s) => navigate(`/dashboard/guru-bk/murid/${s.id}`);
  const bukaJadwalKonseling = () => navigate(URL_JADWAL);

  // Sel strip yang sumbernya belum menjawab sukses tidak boleh menampilkan angka nol.
  const sel = (status, isi) => ({
    ...isi,
    memuat: status.memuat,
    ...(status.galat ? { kosong: true, keterangan: "Gagal dimuat" } : {}),
  });
  const selPemetaan = (label, nilai, keterangan) =>
    sel(statusRingkasan, {
      label,
      nilai,
      satuan: total ? `murid · ${persen(nilai, total)}%` : "murid",
      keterangan: belumAdaKelas ? "Belum ada kelas binaan" : belumDipetakan ? "Muncul setelah pemetaan murid" : keterangan,
      kosong: belumSiap,
    });

  const sesiSelesai = jadwal.filter((j) => j.status?.kode === "selesai").length;
  const tanpaSesi = jadwal.length === 0;
  const keteranganSesi = !tanpaSesi
    ? `${sesiSelesai} selesai, ${jadwal.length - sesiSelesai} menyusul`
    : belumAdaKelas
      ? "Belum ada kelas binaan"
      : belumDipetakan
        ? "Muncul setelah jadwal diatur"
        : libur
          ? "Tidak ada layanan hari ini"
          : "Tidak ada sesi";

  const metrik = [
    sel(statusRingkasan, {
      label: "Murid binaan",
      nilai: total,
      satuan: "murid",
      keterangan: jumlahKelas ? `${jumlahKelas} kelas binaan` : "Belum ada kelas binaan",
      kosong: belumAdaKelas,
    }),
    selPemetaan("Perlu perhatian", perlu, "≥ 1 faktor perhatian"),
    selPemetaan("Prioritas pendampingan", prioritas, "≥ 2 faktor perhatian"),
    sel(statusJadwal, {
      label: "Konseling hari ini",
      nilai: jadwal.length,
      satuan: "sesi",
      keterangan: keteranganSesi,
      kosong: tanpaSesi && (belumSiap || Boolean(libur)),
    }),
  ];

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

  const teksLingkup = belumAdaKelas
    ? "belum ada kelas binaan"
    : `${lingkupEfektif === LINGKUP.SEMUA ? "semua kelas" : "kelas saya"}${jumlahKelas ? ` (${jumlahKelas})` : ""}`;
  // Label hari libur menggantikan waktu pembaruan.
  const teksWaktu =
    libur ||
    (ringkasan && !belumAdaKelas
      ? `Diperbarui ${(kueriRingkasan.dataUpdatedAt
          ? jamDi(timezone, new Date(kueriRingkasan.dataUpdatedAt))
          : jamSekarang
        ).replace(":", ".")} ${TZ_LABEL[timezone] || "WIB"}`
      : null);
  const subjudul = [isKoordinator ? "Koordinator BK" : "Guru BK", `Lingkup: ${teksLingkup}`, teksWaktu]
    .filter(Boolean)
    .join(" · ");

  const strip = <StripRingkasan metrik={metrik} />;
  const grafik = (
    <GrafikDimensi
      ringkasan={ringkasan}
      isLoading={statusRingkasan.memuat}
      galat={statusRingkasan.galat}
      onCobaLagi={() => kueriRingkasan.refetch()}
      sorot={dimensiSorot}
      onSorot={setDimensiSorot}
      onPilihDimensi={(kode) => bukaPemetaan({ dimensi: kode, perhatian: kode })}
    />
  );
  const prioritasKartu = (
    <DaftarPrioritas
      siswaList={prioritasGagal ? [] : ringkasan?.siswa_prioritas || []}
      total={prioritas}
      isLoading={statusRingkasan.memuat && !prioritasGagal}
      galat={prioritasGagal ? statusRingkasan.galat || "Data pemetaan gagal dimuat." : null}
      onCobaLagi={() => kueriRingkasan.refetch()}
      dimensiSorot={dimensiSorot}
      adaPemetaan={!belumSiap}
      onProfil={bukaProfil}
      onJadwalkan={(s) => navigate(URL_JADWAL, { state: { muridTerpilih: { id: s.id } } })}
      onLihatSemua={() => bukaPemetaan({ perhatian: "semua", sort: "perhatian" })}
    />
  );
  const linimasa = (
    <LinimasaJadwal
      data={jadwal}
      isLoading={statusJadwal.memuat}
      galat={statusJadwal.galat}
      onCobaLagi={() => kueriJadwal.refetch()}
      jamSekarang={jamSekarang}
      labelZona={TZ_LABEL[timezone] || "WIB"}
      hariLibur={Boolean(libur)}
      belumDiatur={belumSiap && !adaJadwal}
      onKalender={bukaJadwalKonseling}
      onAturJadwal={belumDipetakan ? bukaJadwalKonseling : undefined}
      onProfil={bukaProfil}
      onIsiJurnal={(j) => navigate(`${URL_JURNAL}/tambah?jadwal=${j.id}`)}
    />
  );
  const daftarPengaduan = (
    <DaftarPengaduan
      list={pengaduan?.list || []}
      ringkasan={pengaduan?.ringkasan}
      isLoading={statusPengaduan.memuat}
      belumSiap={belumSiap}
      galat={statusPengaduan.galat}
      onCobaLagi={() => kueriPengaduan.refetch()}
      onBuka={(p) => navigate(`${URL_PENGADUAN}/${p.id}`)}
      onLihatSemua={() => navigate(URL_PENGADUAN)}
    />
  );
  const tindakKartu = (
    <DaftarTindakLanjut
      list={tindakLanjut?.list || []}
      total={tindakLanjut?.total || 0}
      isLoading={statusTindak.memuat}
      belumSiap={belumSiap}
      galat={statusTindak.galat}
      onCobaLagi={() => kueriTindak.refetch()}
      hariIni={hariIni}
      onDetail={setTindak}
      onLihatSemua={bukaTindakLanjut}
    />
  );
  const tabelKelas = (
    <TabelKelasBinaan
      perKelas={belumAdaKelas ? [] : ringkasan?.per_kelas || []}
      isLoading={statusRingkasan.memuat}
      galat={statusRingkasan.galat}
      onCobaLagi={() => kueriRingkasan.refetch()}
      tampilkanBk={lingkupEfektif === LINGKUP.SEMUA}
      onPilihKelas={(kelasId) => bukaPemetaan({ kelas: kelasId })}
    />
  );

  // Tanpa kelas atau isian pemetaan: panduan penyiapan lalu semua kartu berurutan, tanpa tab.
  const langkah = [
    {
      judul: "Pilih kelas binaan",
      keterangan: isKoordinator
        ? "Selesai bila minimal satu kelas menjadi kelas binaan."
        : "Selesai bila minimal satu kelas menjadi kelas binaan. Kelas ditugaskan koordinator BK.",
      selesai: !belumAdaKelas,
      aksiLabel: "Pilih kelas",
      onAksi: isKoordinator ? () => navigate(URL_TIM) : undefined,
      ubahLabel: "Ubah",
      onUbah: isKoordinator ? () => navigate(URL_TIM) : undefined,
    },
    {
      judul: "Isi pemetaan murid",
      keterangan:
        "Pemetaan diisi wali murid. Selesai bila minimal satu murid sudah dipetakan: ekonomi, geografis, kesehatan, kendaraan, ekstrakurikuler.",
      catatan: "Tanpa pemetaan, murid perlu perhatian dan prioritas pendampingan tidak bisa dihitung.",
      selesai: false,
      butuh: 0,
      aksiLabel: "Lihat pemetaan",
      onAksi: () => bukaPemetaan(),
    },
    {
      judul: "Atur jadwal konseling",
      keterangan: "Selesai bila ada sesi konseling terjadwal.",
      selesai: adaJadwal,
      butuh: 0,
      aksiLabel: "Atur jadwal",
      onAksi: bukaJadwalKonseling,
      ubahLabel: "Ubah",
      onUbah: bukaJadwalKonseling,
    },
  ];

  return (
    <HalamanBk judulPeramban="Dashboard Guru BK" keterangan="Dashboard Bimbingan dan Konseling">
      <PermintaanAksesBanner timezone={timezone} onLihatCatatan={setPenanganan} />

      {/* Sapaan, peran, lingkup data, dan penegasan kerahasiaan halaman. */}
      <KepalaHalamanBk
        judul={`${salam(timezone)}, ${user?.name || "Guru BK"}`}
        sub={<span>{subjudul}</span>}
        rahasia
      >
        {isKoordinator && <PemilihLingkupBk value={lingkupEfektif} onChange={setLingkup} />}
      </KepalaHalamanBk>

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

      {belumSiap ? (
        <>
          <PanduanSiapkan
            pengantar={
              belumAdaKelas
                ? "Mulai dari kelas binaan. Dasbor terisi otomatis setelah pemetaan murid ada."
                : "Kelas binaan sudah dipilih. Murid perlu perhatian muncul setelah wali murid mengisi pemetaan."
            }
            langkah={langkah}
          />
          {strip}
          <Box sx={KISI_UTAMA}>
            {grafik}
            {prioritasKartu}
          </Box>
          <Box sx={KISI_UTAMA}>
            {linimasa}
            {daftarPengaduan}
          </Box>
          <Box sx={KISI_BAWAH}>
            {tindakKartu}
            {tabelKelas}
          </Box>
        </>
      ) : (
        <>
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

          <Box
            role="tabpanel"
            id={ID_PANEL}
            aria-labelledby={idTab(bagian)}
            sx={{ display: "flex", flexDirection: "column", gap: "28px", minWidth: 0 }}
          >
            {bagian === "pemetaan" && (
              <>
                {strip}
                <Box sx={KISI_UTAMA}>
                  {grafik}
                  {prioritasKartu}
                </Box>
              </>
            )}

            {bagian === "layanan" && (
              <>
                {jurnalHariIni === 0 && !libur && (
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
                      [LACI_BK]: { flexWrap: "wrap", rowGap: 0 },
                    }}
                  >
                    <Box sx={{ flex: "0 0 18px", display: "flex", color: t.m600 }}>
                      <IconNotes size={18} />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0, [LACI_BK]: { flexBasis: "calc(100% - 40px)" } }}>
                      <Box component="b" sx={{ color: t.t9 }}>
                        Jurnal hari ini belum diisi.
                      </Box>{" "}
                      Jurnal harian dibutuhkan untuk laporan bulanan.
                    </Box>
                    <Box sx={{ flex: "none", [LACI_BK]: { ml: "30px" } }}>
                      <TautanKartu onClick={() => navigate(URL_JURNAL)}>Isi jurnal</TautanKartu>
                    </Box>
                  </Box>
                )}
                <Box sx={KISI_UTAMA}>
                  {linimasa}
                  {daftarPengaduan}
                </Box>
              </>
            )}

            {bagian === "tindak-lanjut" && (
              <Box sx={KISI_BAWAH}>
                {tindakKartu}
                {tabelKelas}
              </Box>
            )}
          </Box>
        </>
      )}

      <PenangananDetailDialog
        entri={penanganan}
        timezone={timezone}
        onClose={() => setPenanganan(null)}
      />
      {tindak && (
        <DialogTindakLanjut
          key={tindak.id}
          pembuka={tindak}
          timezone={timezone}
          hariIni={hariIni}
          onClose={tutupTindak}
          onProfil={bukaProfil}
        />
      )}
    </HalamanBk>
  );
};

export default DashboardGuruBk;
