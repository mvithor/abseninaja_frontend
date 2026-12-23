import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Box, Skeleton } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import { IconCalendar, IconPlus, IconUsers } from "@tabler/icons-react";
import JadwalFormDialog from "src/apps/guru-bk/jadwal/JadwalFormDialog";
import JadwalDetailDialog from "src/apps/guru-bk/jadwal/JadwalDetailDialog";
import KalenderBk from "src/apps/guru-bk/jadwal/KalenderBk";
import BilahJadwal from "src/apps/guru-bk/jadwal/BilahJadwal";
import RelJadwal from "src/apps/guru-bk/jadwal/RelJadwal";
import KosongJadwal from "src/apps/guru-bk/jadwal/KosongJadwal";
import KabarToast from "src/apps/guru-bk/jadwal/KabarToast";
import KeadaanRincian from "src/apps/guru-bk/jadwal/KeadaanRincian";
import { ambilJadwal } from "src/apps/guru-bk/jadwal/ambilJadwal";
import {
  JUDUL_HASIL,
  fokusTanggal,
  gantiTampilan,
  jangkarPeriode,
  keMenit,
  periodeDari,
  pilihRentang,
  ringkasanJadwal,
} from "src/apps/guru-bk/jadwal/kalenderBkUtil";
import PenangananDetailDialog from "src/components/jurnal-bk/PenangananDetailDialog";
import PeringatanMurid from "src/components/jurnal-bk/PeringatanMurid";
import { aksesDitolak } from "src/components/jurnal-bk/aksesBk";
import { useKueriPrivat } from "src/components/jurnal-bk/useKueriPrivat";
import { alamatTanpaSisaLama } from "src/components/jurnal-bk/alamatLama";
import { labelLibur } from "src/components/pemetaan-siswa/labelLibur";
import { useMuridTujuan } from "src/components/jurnal-bk/useMuridTujuan";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { BK_API, LINGKUP } from "src/components/pemetaan-siswa/pemetaanConfig";
import { hariIniDi } from "src/components/jurnal-bk/jurnalConfig";
import { metaStatusJadwal } from "src/components/jadwal-bk/jadwalConfig";
import { isKonflik, parseTanggalYMD, pesanGalat } from "src/components/perangkat-ajar/perangkatAjarConfig";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import {
  KASAR_BK, LACI_BK, LEBAR_BK, PONSEL_BK, gayaKartu, useToken,
} from "src/apps/guru-bk/tampilan/tokenBk";
import HalamanBk from "src/apps/guru-bk/tampilan/HalamanBk";
import KepalaHalamanBk from "src/apps/guru-bk/tampilan/KepalaHalamanBk";
import BilahGalatBk from "src/apps/guru-bk/tampilan/BilahGalatBk";
import { TombolUtama } from "src/apps/guru-bk/tampilan/potonganBk";
import { hariKe, labelRentang, labelTanggal } from "src/apps/guru-bk/tampilan/hariBk";
import axiosInstance from "src/utils/axiosInstance";
import { jagaMutasiSesi } from "src/utils/cacheSesi";

/** "HH:mm" sekarang di zona waktu sekolah. */
const jamSekolah = (timeZone) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(
    new Date(),
  );

// state.muridTerpilih ({ id }) membuka form jadwal baru untuk murid itu (dari profil, riwayat, dasbor).
// Nama dan kelasnya baru diisikan sesudah server membuktikan akses (useMuridTujuan).
const JadwalKonselingPage = () => {
  const t = useToken();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const timezone = useSchoolTimezone();
  const hariIni = hariIniDi(timezone);
  const sekarangMenit = keMenit(jamSekolah(timezone));
  // Kalender dibuka di pekan hari ini menurut zona sekolah, bukan jam peramban.
  const [periode, setPeriode] = useState(() => periodeDari("minggu", hariIni));
  const [lingkup, setLingkup] = useState(LINGKUP.SAYA);
  const [statusAktif, setStatusAktif] = useState("");
  const [form, setForm] = useState(null); // { jadwal?, awal?, muridId? }
  const [detail, setDetail] = useState(null);
  const [catatan, setCatatan] = useState(null);
  const [kabar, setKabar] = useState(null);

  const { data: konteks } = useKonteksBk();
  const libur = labelLibur(konteks, hariIni);
  const isKoordinator = Boolean(konteks?.is_koordinator);
  const lingkupEfektif = isKoordinator ? lingkup : LINGKUP.SAYA;

  const { dari, sampai, tampilan } = periode;
  const params = { lingkup: lingkupEfektif, tanggal_mulai: dari, tanggal_selesai: sampai };
  // Sesi memuat nama murid, topik, dan catatan: hanya jawaban sukses pada pembukaan dan rentang ini (useKueriPrivat).
  const {
    data: jadwalData,
    gagal,
    error,
    isPlaceholderData,
    refetch: muatUlangJadwal,
  } = useKueriPrivat({ kunci: ["bk-jadwal", params], saringan: params, queryFn: () => ambilJadwal(params) });
  const jadwalList = jadwalData || [];

  const paramsHariIni = { lingkup: lingkupEfektif, tanggal_mulai: hariIni, tanggal_selesai: hariIni };
  const {
    data: agendaData,
    memuat: agendaMemuat,
    gagal: agendaGagal,
    refetch: muatUlangAgenda,
  } = useKueriPrivat({ kunci: ["bk-jadwal", paramsHariIni], saringan: paramsHariIni, queryFn: () => ambilJadwal(paramsHariIni) });
  const agendaHariIni = agendaData || [];

  // Sesi Terjadwal sampai hari ini, lintas tanggal: yang waktunya sudah lewat perlu diberi hasil.
  const paramsPerlu = { lingkup: lingkupEfektif, status: "terjadwal", tanggal_selesai: hariIni };
  const {
    data: perluData,
    gagal: perluGagal,
    refetch: muatUlangPerlu,
  } = useKueriPrivat({ kunci: ["bk-jadwal", paramsPerlu], saringan: paramsPerlu, queryFn: () => ambilJadwal(paramsPerlu) });

  const dalamRentang = jadwalList.filter((j) => j.tanggal >= dari && j.tanggal <= sampai);
  const terlihat = statusAktif ? dalamRentang.filter((j) => j.status?.kode === statusAktif) : dalamRentang;
  // Salinan rentang sebelumnya tidak boleh terbaca sebagai "tidak ada jadwal".
  const siap = Boolean(jadwalData) && !(isPlaceholderData && !terlihat.length);

  // Hanya koordinator yang bisa melihat jadwal guru BK lain, dan itu ditanyakan hanya saat jadwal sendiri kosong.
  const sendiriKosong = lingkupEfektif === LINGKUP.SAYA && siap && !dalamRentang.length;
  const paramsSemua = { lingkup: LINGKUP.SEMUA, tanggal_mulai: dari, tanggal_selesai: sampai };
  const { data: semuaData } = useKueriPrivat({
    kunci: ["bk-jadwal", paramsSemua],
    saringan: paramsSemua,
    queryFn: () => ambilJadwal(paramsSemua),
    enabled: isKoordinator && sendiriKosong,
  });
  const jumlahBkLain = sendiriKosong
    ? (semuaData || []).filter((j) => j.bisa_ubah === false && j.tanggal >= dari && j.tanggal <= sampai).length
    : 0;

  // Murid dari state router dibaca sekali lalu dibuang, supaya muat ulang atau kembali tidak membukanya lagi.
  const muridTerpilih = location.state?.muridTerpilih;
  useEffect(() => {
    const bersih = alamatTanpaSisaLama(location.pathname, location.search);
    if (!muridTerpilih && bersih === `${location.pathname}${location.search}`) return;
    const muridId = String(muridTerpilih?.id || "");
    if (isUUID(muridId)) setForm({ awal: {}, muridId });
    navigate(bersih, { replace: true, state: null });
  }, [muridTerpilih, location.pathname, location.search, navigate]);
  const tujuan = useMuridTujuan(form?.muridId || null);

  const kabari = (isi) => setKabar((lama) => ({ ...isi, n: (lama?.n || 0) + 1 }));

  // Server menolak hasil untuk jadwal yang sudah berubah (409), jadi daftar dimuat ulang.
  const beriHasil = useMutation(
    jagaMutasiSesi({
      mutationFn: async ({ jadwal, status }) =>
        (await axiosInstance.patch(`${BK_API}/jadwal/${jadwal.id}`, { status })).data,
      onSuccess: (_res, { jadwal, status }) => {
        queryClient.invalidateQueries({ queryKey: ["bk-jadwal"] });
        queryClient.invalidateQueries({ queryKey: ["bk-jadwal-detail"] });
        kabari({ judul: JUDUL_HASIL[status], teks: ringkasanJadwal(jadwal) });
      },
      onError: (err) => {
        if (isKonflik(err)) queryClient.invalidateQueries({ queryKey: ["bk-jadwal"] });
        kabari({ judul: "Jadwal belum bisa diperbarui", teks: pesanGalat(err, "Gagal memperbarui jadwal"), jenis: "galat" });
      },
    }),
  );
  const onHasil = (jadwal, status) => beriHasil.mutate({ jadwal, status });

  // Hanya id yang diteruskan: dialog catatan mengambil rincian jurnalnya sendiri (satu GET, satu catatan audit).
  const lihatCatatan = (jurnalId) => {
    setDetail(null);
    setCatatan({ id: jurnalId });
  };

  const hitungStatus = {};
  dalamRentang.forEach((j) => {
    hitungStatus[j.status?.kode] = (hitungStatus[j.status?.kode] || 0) + 1;
  });

  // Rincian dan formulir ubah tidak memakai baris daftar: satu GET per jadwal yang dibuka, dan isinya hanya dari jawaban
  // sukses itu. Pindah dari rincian ke formulir ubah memakai jawaban yang sama.
  const rincianId = detail?.id || form?.jadwal?.id || null;
  const rincian = useKueriPrivat({
    kunci: ["bk-jadwal-detail", rincianId],
    saringan: rincianId,
    queryFn: async () => (await axiosInstance.get(`${BK_API}/jadwal/${rincianId}`)).data?.data,
    enabled: Boolean(rincianId),
    refetchOnWindowFocus: "always",
  });
  const rincianDitolak = aksesDitolak(rincian.error);
  useEffect(() => {
    if (rincianDitolak) queryClient.invalidateQueries({ queryKey: ["bk-jadwal"] });
  }, [rincianDitolak, queryClient]);
  const keadaanRincian = {
    ditolak: rincianDitolak,
    gagal: rincian.gagal,
    onCobaLagi: () => rincian.refetch(),
  };

  const buat = () => {
    const jangkar = jangkarPeriode(periode, hariIni);
    setForm({ awal: jangkar > hariIni ? { tanggal: parseTanggalYMD(jangkar) } : {} });
  };

  const buatDiSlot = (ymd, jam) => {
    if (ymd < hariIni) return;
    const [jj, mm] = jam.split(":").map(Number);
    const selesai = `${String(jj).padStart(2, "0")}:${String(mm + 45).padStart(2, "0")}`;
    setForm({
      awal: {
        tanggal: parseTanggalYMD(ymd),
        jam_mulai: jam,
        jam_selesai: mm + 45 < 60 ? selesai : `${String(jj + 1).padStart(2, "0")}:00`,
      },
    });
  };

  /** Isi kartu kosong menurut sebabnya: saringan status, akhir pekan, hanya guru BK lain, atau rentang tanpa sesi. */
  const kosong = () => {
    const rentang = labelRentang(dari, sampai);
    const aksiBuat = { label: "Buat Jadwal", onClick: buat, utama: true };
    if (statusAktif) {
      const pemilik = lingkupEfektif === LINGKUP.SAYA ? "belum ada jadwal sendiri" : "semua guru BK belum punya jadwal";
      return {
        icon: IconCalendar,
        judul: `Tidak ada jadwal berstatus ${metaStatusJadwal(statusAktif).label}`,
        deskripsi: `Pada ${rentang}, ${pemilik} dengan status ini. Hapus saringan untuk melihat semua jadwal pada rentang ini.`,
        aksi: [{ label: "Hapus saringan", onClick: () => setStatusAktif("") }],
      };
    }
    if (dari === sampai && hariKe(dari) >= 5) {
      return {
        icon: IconCalendar,
        judul: "Akhir pekan, tidak ada jadwal",
        deskripsi: `${labelTanggal(dari)} jatuh di akhir pekan. Jadwal konseling biasanya dibuat pada hari sekolah.`,
        aksi: [{ label: "Kembali ke hari ini", onClick: () => setPeriode((p) => pilihRentang(p, hariIni, hariIni)) }, aksiBuat],
      };
    }
    if (jumlahBkLain) {
      return {
        icon: IconUsers,
        judul: "Belum ada jadwal sendiri pada rentang ini",
        deskripsi: `Guru BK lain punya ${jumlahBkLain} jadwal pada ${rentang}. Lihat Semua BK, atau buat jadwal untuk murid yang didampingi.`,
        aksi: [{ label: "Lihat Semua BK", onClick: () => setLingkup(LINGKUP.SEMUA) }, aksiBuat],
      };
    }
    return {
      icon: IconCalendar,
      judul: "Belum ada jadwal konseling",
      deskripsi: `Tidak ada sesi konseling pada ${rentang}. Buat jadwal untuk murid yang perlu ditemui, atau pilih rentang tanggal lain.`,
      aksi: [aksiBuat],
    };
  };

  let isiKalender = null;
  if (siap) {
    isiKalender = terlihat.length ? (
      <KalenderBk
        jadwalList={terlihat}
        tampilan={tampilan}
        dari={dari}
        sampai={sampai}
        hariIni={hariIni}
        sekarangMenit={sekarangMenit}
        pilihId={detail?.id}
        tampilkanBk={lingkupEfektif === LINGKUP.SEMUA}
        onPilihSesi={setDetail}
        onPilihSlot={buatDiSlot}
        onPilihHari={(ymd) => setPeriode(periodeDari("hari", ymd))}
        onHasil={onHasil}
        sedangKirim={beriHasil.isPending}
      />
    ) : (
      <KosongJadwal {...kosong()} />
    );
  } else if (!gagal) {
    isiKalender = (
      <Box aria-busy aria-label="Memuat jadwal" sx={{ ...gayaKartu(t), display: "flex", flexDirection: "column", gap: "12px", p: "20px" }}>
        <Skeleton variant="rounded" animation="wave" width="40%" height={32} sx={{ borderRadius: "8px" }} />
        <Skeleton variant="rounded" animation="wave" height={48} sx={{ borderRadius: "8px" }} />
        <Skeleton variant="rounded" animation="wave" height={48} sx={{ borderRadius: "8px" }} />
      </Box>
    );
  }

  return (
    <HalamanBk judulPeramban="Jadwal Konseling" keterangan="Jadwal konseling Guru BK">
      <Box sx={{ pb: 5, minWidth: 0, borderRadius: "0px" }}>
        <Box sx={{ mb: "24px", borderRadius: "0px" }}>
          <KepalaHalamanBk
            judul="Jadwal Konseling"
            sub={
              <span>
                Sesi konseling murid, hari ini {labelTanggal(hariIni)}
                {libur && ` · ${libur}`}
              </span>
            }
          >
            <TombolUtama
              icon={IconPlus}
              onClick={buat}
              sx={{
                minHeight: 40,
                fontSize: "15px",
                [PONSEL_BK]: { width: "100%" },
                [KASAR_BK]: { minHeight: 44 },
              }}
            >
              Buat Jadwal
            </TombolUtama>
          </KepalaHalamanBk>
        </Box>

        <BilahJadwal
          isKoordinator={isKoordinator}
          lingkup={lingkupEfektif}
          onLingkup={setLingkup}
          hitungStatus={jadwalData ? hitungStatus : null}
          statusAktif={statusAktif}
          onStatus={setStatusAktif}
          dari={dari}
          sampai={sampai}
          hariIni={hariIni}
          onRentang={(a, b) => setPeriode((p) => pilihRentang(p, a, b))}
          tampilan={tampilan}
          onTampilan={(v) => setPeriode((p) => gantiTampilan(p, v, hariIni))}
        />

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) 320px",
            gap: "24px",
            alignItems: "start",
            borderRadius: "0px",
            [LEBAR_BK]: { gridTemplateColumns: "minmax(0, 1fr) 288px" },
            [LACI_BK]: { gridTemplateColumns: "minmax(0, 1fr)" },
          }}
        >
          <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "16px", borderRadius: "0px" }}>
            {gagal && (
              <BilahGalatBk judul="Jadwal belum bisa dimuat" onCobaLagi={() => muatUlangJadwal()}>
                {error?.response?.data?.msg || "Sambungan ke data terputus. Jadwal yang sudah dibuat tetap aman."}
              </BilahGalatBk>
            )}
            {isiKalender}
          </Box>

          <RelJadwal
            agendaHariIni={agendaHariIni}
            perluHasil={perluData || null}
            hariIni={hariIni}
            sekarangMenit={sekarangMenit}
            tampilkanBk={lingkupEfektif === LINGKUP.SEMUA}
            sedangKirim={beriHasil.isPending}
            memuat={agendaMemuat}
            galat={agendaGagal}
            galatPerlu={perluGagal}
            onMuatUlang={() => {
              muatUlangAgenda();
              muatUlangPerlu();
            }}
            onPilihSesi={setDetail}
            onHasil={onHasil}
          />
        </Box>
      </Box>

      <KabarToast kabar={kabar} />

      {form && (
        <JadwalFormDialog
          key={form.jadwal?.id || "baru"}
          jadwal={form.jadwal}
          tahan={form.jadwal && !rincian.data ? <KeadaanRincian {...keadaanRincian} /> : null}
          terkini={form.jadwal ? rincian.data : undefined}
          onLihatRincian={() => {
            setForm(null);
            setDetail(form.jadwal);
          }}
          awal={form.muridId ? { ...form.awal, siswa: tujuan.murid ? [tujuan.murid] : [] } : form.awal}
          peringatan={form.muridId ? <PeringatanMurid {...tujuan} /> : null}
          tahanMurid={Boolean(form.muridId && tujuan.tertahan)}
          bisaLihatSemua={isKoordinator}
          onClose={() => setForm(null)}
          onSuccess={({ judul, teks, tanggal }) => {
            setForm(null);
            setPeriode((p) => fokusTanggal(p, tanggal));
            kabari({ judul, teks });
          }}
        />
      )}
      {detail && (
        <JadwalDetailDialog
          key={detail.id}
          jadwal={rincian.data}
          {...keadaanRincian}
          sekarangMenit={sekarangMenit}
          onClose={() => setDetail(null)}
          onUbah={(j) => {
            setDetail(null);
            setForm({ jadwal: j });
          }}
          onPesan={kabari}
          onLihatCatatan={lihatCatatan}
        />
      )}
      <PenangananDetailDialog entri={catatan} timezone={timezone} onClose={() => setCatatan(null)} />
    </HalamanBk>
  );
};

export default JadwalKonselingPage;
