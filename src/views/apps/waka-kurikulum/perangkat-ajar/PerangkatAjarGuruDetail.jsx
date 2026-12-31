import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, Dialog, DialogActions, DialogContent, Typography } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import HalamanWaka from "src/apps/waka-kurikulum/tampilan/HalamanWaka";
import KepalaHalaman from "src/apps/waka-kurikulum/tampilan/KepalaHalaman";
import PemilihSemesterWaka from "src/apps/waka-kurikulum/tampilan/PemilihSemesterWaka";
import { KolomCari, Segmen } from "src/apps/waka-kurikulum/tampilan/Alat";
import { BannerArsip, KeadaanGagal, KeadaanKosong } from "src/apps/waka-kurikulum/tampilan/Keadaan";
import RangkaHalaman from "src/apps/waka-kurikulum/perangkat-ajar/List/RangkaHalaman";
import RingkasanGuru from "src/apps/waka-kurikulum/perangkat-ajar/Detail/RingkasanGuru";
import AntreanDokumen from "src/apps/waka-kurikulum/perangkat-ajar/Detail/AntreanDokumen";
import RiwayatWaka from "src/apps/waka-kurikulum/perangkat-ajar/Detail/RiwayatWaka";
import BukaKunciDialog from "src/apps/waka-kurikulum/perangkat-ajar/Detail/BukaKunciDialog";
import { ambilDetailGuru, KUNCI_DETAIL_GURU } from "src/apps/waka-kurikulum/perangkat-ajar/Detail/ambilDetailGuru";
import { perluTindakan, susunAntrean } from "src/apps/waka-kurikulum/perangkat-ajar/Detail/detailGuru";
import DialogValidasi from "src/apps/waka-kurikulum/validasi/DialogValidasi";
import { kabarkanValidasiSelesai, useDengarValidasi } from "src/apps/waka-kurikulum/validasi/kanalValidasi";
import { labelSemester, useSemesterTerpilih } from "src/components/perangkat-ajar/useSemesterTerpilih";
import {
  isIdAngka,
  isKonflik,
  labelPenugasan,
  pesanGalat,
  saringPenugasan,
  STATUS_PERANGKAT,
  VERIFIKASI,
  VERIFIKASI_OPTIONS,
  WAKA_API,
} from "src/components/perangkat-ajar/perangkatAjarConfig";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import { useToast } from "src/apps/admin-sekolah/dasbor/umum/konteksToast";
import axiosInstance from "src/utils/axiosInstance";
import { dukungPengingat, pengingatBisa } from "src/apps/waka-kurikulum/pengingat/pengingat";
import TombolIngatkan from "src/apps/waka-kurikulum/pengingat/TombolIngatkan";
import { useIngatkan } from "src/apps/waka-kurikulum/pengingat/useIngatkan";
import "src/apps/waka-kurikulum/perangkat-ajar/Detail/detailGuru.css";

const judulDokumen = (penugasan, dok) => `${dok.jenis?.label || "Dokumen"} · ${labelPenugasan(penugasan)}`;
const OPSI_VERIFIKASI = VERIFIKASI_OPTIONS.map((o) => ({ nilai: o.value, label: o.label }));

// Isi halaman dipisah dari `HalamanWaka` karena toast hanya berlaku di dalamnya.
const IsiDetailGuru = () => {
  const { guruId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const timezone = useSchoolTimezone();
  const [cari, setCari] = useState("");
  const [verifikasi, setVerifikasi] = useState(VERIFIKASI.SEMUA);
  const [penugasanId, setPenugasanId] = useState(null);
  // null = ikut saringan; kelompok Disetujui terbuka saat dicari atau disaring terverifikasi.
  const [disetujuiDibuka, setDisetujuiDibuka] = useState(null);
  const [periksaId, setPeriksaId] = useState(null);
  const [riwayat, setRiwayat] = useState(null);
  const [bukaKunci, setBukaKunci] = useState(null);
  const [kunciKembali, setKunciKembali] = useState(null);
  const queryClient = useQueryClient();

  // guru_id = pegawai.id (angka), bukan UUID.
  const safeId = useMemo(() => (isIdAngka(guruId) ? guruId : null), [guruId]);
  const {
    options: semesterOptions,
    semesterId,
    semesterTerpilih,
    setSemesterId,
    isArsip,
    isLoading: isSemesterLoading,
    isError: isSemesterError,
    luring: semesterLuring,
    refetch: muatSemester,
  } = useSemesterTerpilih(WAKA_API);

  useEffect(() => {
    if (!safeId) navigate("/dashboard/waka-kurikulum/perangkat-ajar");
  }, [safeId, navigate]);

  const { data, isLoading, isError, error, refetch, fetchStatus } = useQuery({
    queryKey: [KUNCI_DETAIL_GURU, safeId, semesterId],
    queryFn: () => ambilDetailGuru(safeId, semesterId),
    enabled: !!safeId && !!semesterId,
    refetchOnWindowFocus: false,
  });
  const luring = fetchStatus === "paused" && !data;
  const pengingat = useIngatkan(semesterId);

  // Hanya bila server mengenal pengingat, masih ada yang belum diunggah, dan semesternya bisa ditindak.
  const tombolIngatkan = () => {
    if (isArsip || !dukungPengingat(data) || !(data.ringkasan?.belum_unggah > 0)) return null;
    const id = data.guru?.id ?? Number(safeId);
    const terkirim = Boolean(data.diingatkan_pada) || pengingat.sudahGuru(id);
    // Server akan menolak (409): tombol tidak ditawarkan; yang sudah diingatkan hari ini tetap bertanda.
    if (!terkirim && !pengingatBisa(data)) return null;
    return (
      <TombolIngatkan
        kelas="dabt lunak"
        teks="Ingatkan guru"
        teksTerkirim="Pengingat terkirim"
        terkirim={terkirim}
        sibuk={Boolean(pengingat.sedang)}
        onKirim={() => pengingat.kirim({ guruId: id, nama: data.guru?.nama || "Guru" })}
      />
    );
  };

  const penugasanList = useMemo(() => data?.penugasan || [], [data]);
  // Pilihan yang tidak ada lagi (mis. ganti semester) kembali ke semua penugasan.
  const dipilih = penugasanList.some((p) => p.id === penugasanId) ? penugasanId : null;
  const terpilihList = useMemo(
    () => (dipilih === null ? penugasanList : penugasanList.filter((p) => p.id === dipilih)),
    [penugasanList, dipilih],
  );
  const antrean = useMemo(
    () => susunAntrean(saringPenugasan(terpilihList, { q: cari, verifikasi })),
    [terpilihList, cari, verifikasi],
  );
  const adaFilter = Boolean(cari.trim() || verifikasi);
  const denganKelas = dipilih === null && penugasanList.length > 1;
  const terbuka = disetujuiDibuka ?? Boolean(cari.trim() || verifikasi === VERIFIKASI.TERVERIFIKASI);
  const tanpaJenis = !penugasanList.some((p) => p.dokumen?.length);

  // Validasi dari tab lain (dashboard) menyegarkan data lewat useDengarValidasi. Kabar dari pop up halaman ini sendiri
  // juga sampai ke pendengar ini, jadi dilewati supaya pesannya tidak tampil dua kali.
  const pesanSendiri = useRef(null);
  useDengarValidasi((pesan) => {
    if (!pesan) return;
    if (pesan === pesanSendiri.current) {
      pesanSendiri.current = null;
      return;
    }
    toast({ judul: "Validasi tersimpan", teks: pesan });
  });

  const handleSelesai = (pesan, keputusan) => {
    setPeriksaId(null);
    pesanSendiri.current = pesan;
    kabarkanValidasiSelesai(pesan);
    toast({
      judul: keputusan === STATUS_PERANGKAT.PERLU_REVISI ? "Permintaan revisi terkirim" : "Dokumen disetujui",
      teks: pesan,
    });
  };

  const handleBukaKunciSukses = (pesan) => {
    setBukaKunci(null);
    toast({ judul: "Akses unggah dibuka", teks: pesan });
  };

  // Penjaga sinkron: klik ganda sebelum render berikutnya tetap satu permintaan.
  const mengunciRef = useRef(false);
  const kunciKembaliMutation = useMutation({
    // Tanpa jaringan permintaan tetap gagal dengan pesan, tidak ditunda lalu terkirim sendiri nanti.
    networkMode: "always",
    mutationFn: async (dokumenId) => {
      const res = await axiosInstance.delete(`${WAKA_API}/perangkat-ajar/dokumen/${dokumenId}/buka-kunci`);
      return res.data;
    },
    onSettled: () => { mengunciRef.current = false; },
    onSuccess: (res) => {
      setKunciKembali(null);
      queryClient.invalidateQueries({ queryKey: [KUNCI_DETAIL_GURU] });
      queryClient.invalidateQueries({ queryKey: ["waka-perangkat-guru-list"] });
      toast({ judul: "Akses unggah dikunci", teks: res?.msg || "Akses unggah dikunci kembali" });
    },
    onError: (err) => {
      setKunciKembali(null);
      // 409: status di layar sudah usang (mis. batas buka kunci sudah lewat), muat ulang.
      if (isKonflik(err)) queryClient.invalidateQueries({ queryKey: [KUNCI_DETAIL_GURU] });
      toast({ judul: "Gagal mengunci kembali", teks: pesanGalat(err, "Terjadi kesalahan saat mengunci kembali"), jenis: "galat" });
    },
  });

  const sedangMengunci = kunciKembaliMutation.isPending;
  const tutupKunci = () => setKunciKembali(null);
  const kunciDokumen = () => {
    if (!kunciKembali || mengunciRef.current) return;
    mengunciRef.current = true;
    kunciKembaliMutation.mutate(kunciKembali.dokumen.id);
  };

  const kembali = () => {
    const query = semesterId ? `?semester=${semesterId}` : "";
    navigate(`/dashboard/waka-kurikulum/perangkat-ajar${query}`);
  };

  const semesterLabel = semesterTerpilih ? labelSemester(semesterTerpilih) : "";

  const isiAntrean = () => {
    if (penugasanList.length === 0) {
      return (
        <section className="kt">
          <KeadaanKosong judul="Guru ini belum memiliki penugasan mapel di semester terpilih" ikon="buku" />
        </section>
      );
    }
    if (tanpaJenis) {
      return (
        <section className="kt">
          <KeadaanKosong judul="Belum ada jenis perangkat ajar yang diwajibkan" ikon="buku" />
        </section>
      );
    }
    if (antrean.length === 0 && adaFilter) {
      return (
        <section className="kt">
          <KeadaanKosong judul="Tidak ada perangkat ajar yang cocok dengan pencarian atau filter" ikon="cari" />
        </section>
      );
    }
    return (
      <>
        {!adaFilter && !perluTindakan(terpilihList) && (
          <section className="kt wqg">
            <KeadaanKosong
              judul="Tidak ada yang perlu ditindak"
              teks={`Semua dokumen ${dipilih === null ? "guru ini" : "di kelas ini"} sudah disetujui.`}
            />
          </section>
        )}
        {antrean.map((grup) => (
          <AntreanDokumen
            key={grup.huruf}
            grup={grup}
            denganKelas={denganKelas}
            terbuka={terbuka}
            onBuka={() => setDisetujuiDibuka(!terbuka)}
            bacaSaja={isArsip}
            timezone={timezone}
            onPeriksa={setPeriksaId}
            onRiwayat={(penugasan, dok) => setRiwayat({ dokumenId: dok.id, judul: judulDokumen(penugasan, dok) })}
            onBukaKunci={(penugasan, dok) => setBukaKunci({ guru: data?.guru, penugasan, dokumen: dok })}
            onKunciKembali={(penugasan, dok) => setKunciKembali({ penugasan, dokumen: dok })}
          />
        ))}
      </>
    );
  };

  const isi = () => {
    if (isLoading || isSemesterLoading) return <RangkaHalaman teks="Memuat perangkat ajar guru" />;
    if (!semesterId) {
      if (isSemesterError || semesterLuring) {
        return <KeadaanGagal judul="Daftar semester belum bisa dimuat" onUlang={() => muatSemester()} />;
      }
      return (
        <section className="kt">
          <KeadaanKosong judul="Belum ada semester ajaran" ikon="buku" />
        </section>
      );
    }
    const galat = (isError || luring) && (
      <KeadaanGagal
        judul="Ringkasan perangkat ajar belum bisa dimuat"
        pesan={pesanGalat(error, undefined)}
        onUlang={() => refetch()}
      />
    );
    if (!data) return galat || null;
    return (
      <>
        {galat}
        {isArsip && (
          <BannerArsip onBukaArsip={() => navigate(`/dashboard/waka-kurikulum/arsip?semester=${semesterId}`)} />
        )}
        <div className="wdl">
          <RingkasanGuru
            persen={data.kelengkapan_persen}
            ringkasan={data.ringkasan}
            penugasanList={penugasanList}
            dipilih={dipilih}
            onPilih={setPenugasanId}
            aksi={tombolIngatkan()}
          />
          <div className="wkol wqk">
            <h2 className="vh">Dokumen yang perlu perhatian</h2>
            {!tanpaJenis && (
              <div className="walat wq-alat">
                <KolomCari nilai={cari} onUbah={setCari} petunjuk="Cari mapel / kelas / jenis" label="Cari dokumen" />
                <Segmen opsi={OPSI_VERIFIKASI} nilai={verifikasi} onPilih={setVerifikasi} label="Saring verifikasi" />
              </div>
            )}
            {isiAntrean()}
          </div>
        </div>
      </>
    );
  };

  return (
    <>
      <KepalaHalaman
        judul={data?.guru?.nama || "Perangkat Ajar Guru"}
        sub={[
          data && `NIP ${data.guru?.nip || "-"}`,
          semesterLabel && `Perangkat ajar semester ${semesterLabel}`,
        ]}
        kembali={{ label: "Daftar guru", onClick: kembali }}
      >
        <PemilihSemesterWaka
          options={semesterOptions}
          value={semesterId}
          onChange={setSemesterId}
          isLoading={isSemesterLoading}
        />
      </KepalaHalaman>
      {isi()}

      {periksaId && (
        <DialogValidasi
          guruId={safeId}
          dokumenId={periksaId}
          semesterId={semesterId}
          isArsip={isArsip}
          onTutup={() => setPeriksaId(null)}
          onSelesai={handleSelesai}
        />
      )}

      {riwayat && (
        <RiwayatWaka
          dokumenId={riwayat.dokumenId}
          sub={riwayat.judul}
          namaGuru={data?.guru?.nama}
          timezone={timezone}
          onTutup={() => setRiwayat(null)}
        />
      )}

      {bukaKunci && (
        <BukaKunciDialog
          key={bukaKunci.dokumen.id}
          target={bukaKunci}
          timezone={timezone}
          onClose={() => setBukaKunci(null)}
          onSuccess={handleBukaKunciSukses}
        />
      )}

      <Dialog open={Boolean(kunciKembali)} onClose={sedangMengunci ? undefined : tutupKunci} maxWidth="sm" fullWidth>
        <DialogContent>
          <Typography variant="h5" align="center" sx={{ mt: 2, mb: 1 }}>
            Kunci kembali akses unggah?
          </Typography>
          <Typography variant="body2" align="center" color="text.secondary">
            {kunciKembali && judulDokumen(kunciKembali.penugasan, kunciKembali.dokumen)}. Guru tidak bisa lagi mengunggah
            dokumen ini karena tenggat sudah lewat.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ justifyContent: "center", mb: 2 }}>
          <Button sx={{ mr: 3 }} variant="outlined" color="secondary" onClick={tutupKunci} disabled={sedangMengunci}>
            Batal
          </Button>
          <Button
            sx={{ mr: 3, backgroundColor: "#F48C06", "&:hover": { backgroundColor: "#f7a944" } }}
            variant="contained"
            onClick={kunciDokumen}
            disabled={sedangMengunci}
          >
            {sedangMengunci ? "Memproses..." : "Kunci Kembali"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

const PerangkatAjarGuruDetail = () => (
  <HalamanWaka judul="Detail Perangkat Ajar Guru" keterangan="Detail Perangkat Ajar Guru" kelas="wk-guru">
    <IsiDetailGuru />
  </HalamanWaka>
);

export default PerangkatAjarGuruDetail;
