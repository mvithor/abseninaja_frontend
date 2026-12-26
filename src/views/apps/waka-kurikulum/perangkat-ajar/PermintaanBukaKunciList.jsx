import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { TablePagination } from "@mui/material";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import TablePaginationActions from "src/components/table-pagination-actions/TablePaginationActions";
import { labelSemester, useSemesterTerpilih } from "src/components/perangkat-ajar/useSemesterTerpilih";
import { WAKA_API } from "src/components/perangkat-ajar/perangkatAjarConfig";
import { useToast } from "src/apps/admin-sekolah/dasbor/umum/konteksToast";
import { opsiRingkasan } from "src/apps/waka-kurikulum/deadline/kueriTenggat";
import DaftarKeputusan from "src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/DaftarKeputusan";
import DaftarPermintaan from "src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/DaftarPermintaan";
import DialogSetujui from "src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/DialogSetujui";
import DialogTolak from "src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/DialogTolak";
import {
  ambilAntrean,
  cocokCari,
  KUNCI_ANTREAN,
  paramsAntrean,
  ulangAntrean,
  uraiGalatAntrean,
} from "src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/antreanBukaKunci.js";
import { KolomCari, Segmen } from "src/apps/waka-kurikulum/tampilan/Alat";
import HalamanWaka from "src/apps/waka-kurikulum/tampilan/HalamanWaka";
import {
  BannerArsip,
  KartuTanpaPenugasan,
  KeadaanGagal,
  KeadaanKosong,
  KeadaanMuat,
} from "src/apps/waka-kurikulum/tampilan/Keadaan";
import KepalaHalaman from "src/apps/waka-kurikulum/tampilan/KepalaHalaman";
import PemilihSemesterWaka from "src/apps/waka-kurikulum/tampilan/PemilihSemesterWaka";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import useDebouncedValue from "src/hooks/useDebouncedValue";
import axiosInstance from "src/utils/axiosInstance";
import { hariIniSekolah } from "src/utils/waktuSekolah";

const PILIHAN_BARIS = [5, 10, 20, 25];

const kartuKosong = (judul, teks, ikon) => (
  <section className="kt">
    <KeadaanKosong judul={judul} teks={teks} ikon={ikon} />
  </section>
);

export const IsiPermintaan = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const timezone = useSchoolTimezone();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [search, setSearch] = useState("");
  const [keadaan, setKeadaan] = useState("menunggu");
  // Server yang mengirim `meta.hitungan` juga mencari sendiri dan mempunyai daftar yang sudah diputuskan.
  const [serverBaru, setServerBaru] = useState(false);
  const kataTertunda = useDebouncedValue(search.trim(), 300);
  const q = serverBaru ? kataTertunda : "";
  const [setujui, setSetujui] = useState(null);
  const [tolak, setTolak] = useState(null);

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

  const antrean = useQuery({
    queryKey: [KUNCI_ANTREAN, semesterId, page, rowsPerPage, keadaan, q],
    queryFn: async () => ({
      ...(await ambilAntrean(axiosInstance, paramsAntrean({ semesterId, page, rowsPerPage, keadaan, q }))),
      keadaan,
    }),
    enabled: !!semesterId,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    retry: ulangAntrean,
  });

  // Sesudah keputusan, halaman terakhir bisa habis: mundur ke halaman terakhir yang masih ada.
  const total = antrean.data?.total ?? 0;
  const halamanAkhir = Math.max(0, Math.ceil(total / rowsPerPage) - 1);
  if (antrean.data && !antrean.isPlaceholderData && page > halamanAkhir) setPage(halamanAkhir);
  const hitungan = antrean.data?.hitungan;
  if (antrean.data && !antrean.isPlaceholderData && Boolean(hitungan) !== serverBaru) setServerBaru(Boolean(hitungan));
  // Sedang berpindah tab: baris yang masih di layar milik tab sebelumnya.
  const bedaTab = Boolean(antrean.data?.keadaan) && antrean.data.keadaan !== keadaan;
  const diputuskan = keadaan === "diputuskan";

  // Antrean kosong bisa berarti belum ada penugasan sama sekali; baru saat itu ringkasan ditanyakan.
  const antreanKosong = Boolean(antrean.data) && !antrean.isPlaceholderData && !diputuskan && !q && total === 0;
  const ringkasan = useQuery({ ...opsiRingkasan(semesterId), enabled: !!semesterId && antreanKosong });
  const tanpaPenugasan = antreanKosong && ringkasan.data?.total_guru === 0;

  const daftar = antrean.data?.list || [];
  // Server lama tidak menerima kata kunci: saring baris halaman yang sudah dimuat.
  const daftarTampil = serverBaru ? daftar : daftar.filter((butir) => cocokCari(butir, search));

  // Luring: kueri ditahan tanpa galat. Tanpa ini daftar terbaca kosong, atau masih menampilkan data semester
  // atau halaman sebelumnya (keepPreviousData).
  const luring = antrean.fetchStatus === "paused" && (!antrean.data || antrean.isPlaceholderData);
  const galatMuat = antrean.isError || luring ? uraiGalatAntrean(antrean.error) : null;

  const tutupDialog = () => {
    setSetujui(null);
    setTolak(null);
  };

  const handleSelesai = (judul, teks) => {
    tutupDialog();
    toast({ judul, teks });
  };

  const handleDitutup = (pesan) => {
    tutupDialog();
    toast({ judul: "Keputusan tidak diproses", teks: pesan, jenis: "galat" });
  };

  const handleSemesterChange = (id) => {
    setSemesterId(id);
    setPage(0);
  };

  const pilihKeadaan = (nilai) => {
    setKeadaan(nilai);
    setPage(0);
  };

  const ubahCari = (kata) => {
    setSearch(kata.slice(0, 100));
    if (serverBaru) setPage(0);
  };

  const isiDaftar = () => {
    if (bedaTab) return <KeadaanMuat teks="Memuat permintaan buka kunci" />;
    if (daftarTampil.length === 0) {
      if (daftar.length === 0) {
        if (q) return kartuKosong("Tidak ada yang cocok", "Coba kata lain.");
        if (diputuskan) {
          return kartuKosong("Belum ada keputusan", "Permintaan yang sudah disetujui atau ditolak tampil di sini.");
        }
        return kartuKosong("Tidak ada permintaan yang menunggu", "Guru yang dokumennya terkunci bisa meminta dibuka kembali.");
      }
      // Server lama: pencarian hanya menyaring halaman yang dimuat.
      return kartuKosong(
        "Tidak ada yang cocok",
        total > daftar.length ? "Tidak ada permintaan yang cocok di halaman ini. Coba kata lain." : "Coba kata lain.",
      );
    }
    if (diputuskan) {
      return <DaftarKeputusan daftar={daftarTampil} timezone={timezone} usang={antrean.isPlaceholderData} />;
    }
    return (
      <DaftarPermintaan
        daftar={daftarTampil}
        hariIni={hariIniSekolah(timezone)}
        timezone={timezone}
        onSetujui={setSetujui}
        onTolak={setTolak}
        bisaSetujui={!isArsip}
        usang={antrean.isPlaceholderData}
      />
    );
  };

  const isi = () => {
    if (isSemesterError || semesterLuring) {
      return <KeadaanGagal judul="Daftar semester belum bisa dimuat" onUlang={() => muatSemester()} />;
    }
    if (galatMuat) {
      if (galatMuat.jenis === "belum_tersedia") return kartuKosong("Belum tersedia", galatMuat.pesan, "info");
      return (
        <KeadaanGagal
          judul="Permintaan buka kunci belum bisa dimuat"
          pesan={galatMuat.pesan}
          onUlang={galatMuat.bisaCobaLagi ? () => antrean.refetch() : undefined}
        />
      );
    }
    if (!isSemesterLoading && !semesterId) return kartuKosong("Belum ada semester ajaran");
    if (!antrean.data || (antreanKosong && ringkasan.isLoading)) return <KeadaanMuat teks="Memuat permintaan buka kunci" />;
    if (tanpaPenugasan) return <KartuTanpaPenugasan />;
    return (
      <div className="bkm">
        <div className="bk-alat">
          <Segmen
            label="Tampilkan permintaan"
            nilai={keadaan}
            onPilih={pilihKeadaan}
            opsi={[
              { nilai: "menunggu", label: "Menunggu", jumlah: hitungan?.menunggu ?? total },
              ...(serverBaru ? [{ nilai: "diputuskan", label: "Sudah diputuskan", jumlah: hitungan?.diputuskan }] : []),
            ]}
          />
          <KolomCari
            nilai={search}
            onUbah={ubahCari}
            petunjuk={serverBaru ? "Cari guru, mapel, atau kelas" : "Cari guru, mapel, atau jenis"}
            label="Cari permintaan"
            kelas="bk-cari"
          />
        </div>
        {isiDaftar()}
        {!bedaTab && total > PILIHAN_BARIS[0] && (
          <TablePagination
            component="div"
            rowsPerPageOptions={PILIHAN_BARIS}
            count={total}
            rowsPerPage={rowsPerPage}
            page={Math.min(page, halamanAkhir)}
            onPageChange={(_e, baru) => setPage(baru)}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
            ActionsComponent={TablePaginationActions}
          />
        )}
      </div>
    );
  };

  const semester = semesterTerpilih ? labelSemester(semesterTerpilih) : "";

  return (
    <>
      <KepalaHalaman
        judul="Permintaan Buka Kunci"
        sub={["Guru meminta unggahan yang terkunci karena lewat tenggat dibuka lagi."]}
      >
        <PemilihSemesterWaka
          options={semesterOptions}
          value={semesterId}
          onChange={handleSemesterChange}
          isLoading={isSemesterLoading}
        />
      </KepalaHalaman>
      {isArsip && (
        <BannerArsip onBukaArsip={() => navigate(`/dashboard/waka-kurikulum/arsip?semester=${semesterId}`)} />
      )}
      {isi()}
      {setujui && (
        <DialogSetujui
          key={setujui.id}
          target={setujui}
          semester={semester}
          timezone={timezone}
          onClose={tutupDialog}
          onSelesai={handleSelesai}
          onDitutup={handleDitutup}
        />
      )}
      {tolak && (
        <DialogTolak
          key={tolak.id}
          target={tolak}
          semester={semester}
          timezone={timezone}
          onClose={tutupDialog}
          onSelesai={handleSelesai}
          onDitutup={handleDitutup}
        />
      )}
    </>
  );
};

const PermintaanBukaKunciList = () => (
  <HalamanWaka judul="Permintaan Buka Kunci" keterangan="Permintaan Buka Kunci Perangkat Ajar dari Guru" kelas="wk-buka">
    <IsiPermintaan />
  </HalamanWaka>
);

export default PermintaanBukaKunciList;
