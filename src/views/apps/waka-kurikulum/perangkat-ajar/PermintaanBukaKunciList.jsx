import { useState } from "react";
import { Alert, Box, Button } from "@mui/material";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Alerts from "src/components/alerts/Alerts";
import SearchButton from "src/components/button-group/SearchButton";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import PemilihSemester from "src/components/perangkat-ajar/PemilihSemester";
import { useSemesterTerpilih } from "src/components/perangkat-ajar/useSemesterTerpilih";
import { WAKA_API } from "src/components/perangkat-ajar/perangkatAjarConfig";
import DialogSetujui from "src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/DialogSetujui";
import DialogTolak from "src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/DialogTolak";
import TabelPermintaan from "src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/TabelPermintaan";
import {
  ambilAntrean,
  cocokCari,
  KUNCI_ANTREAN,
  paramsAntrean,
  ulangAntrean,
  uraiGalatAntrean,
} from "src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/antreanBukaKunci.js";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import axiosInstance from "src/utils/axiosInstance";

const tombolUlang = (onClick) => (
  <Button color="inherit" size="small" onClick={onClick}>
    Coba lagi
  </Button>
);

const PermintaanBukaKunciList = () => {
  const timezone = useSchoolTimezone();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [setujui, setSetujui] = useState(null);
  const [tolak, setTolak] = useState(null);

  const {
    options: semesterOptions,
    semesterId,
    setSemesterId,
    isArsip,
    isLoading: isSemesterLoading,
    isError: isSemesterError,
    refetch: muatSemester,
  } = useSemesterTerpilih(WAKA_API);

  const antrean = useQuery({
    queryKey: [KUNCI_ANTREAN, semesterId, page, rowsPerPage],
    queryFn: () => ambilAntrean(axiosInstance, paramsAntrean({ semesterId, page, rowsPerPage })),
    enabled: !!semesterId,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
    retry: ulangAntrean,
  });

  // Sesudah keputusan, halaman terakhir bisa habis: mundur ke halaman terakhir yang masih ada.
  const total = antrean.data?.total ?? 0;
  const halamanAkhir = Math.max(0, Math.ceil(total / rowsPerPage) - 1);
  if (antrean.data && !antrean.isPlaceholderData && page > halamanAkhir) setPage(halamanAkhir);

  const daftar = antrean.data?.list || [];
  const daftarTampil = daftar.filter((butir) => cocokCari(butir, search));

  // Luring: kueri ditahan tanpa galat. Tanpa ini tabel terbaca kosong, atau masih menampilkan data semester
  // atau halaman sebelumnya (keepPreviousData).
  const luring = antrean.fetchStatus === "paused" && (!antrean.data || antrean.isPlaceholderData);
  const galatMuat = antrean.isError || luring ? uraiGalatAntrean(antrean.error) : null;

  const bukaDialog = (buka) => (butir) => {
    setError("");
    setSuccess("");
    buka(butir);
  };

  const tutupDialog = () => {
    setSetujui(null);
    setTolak(null);
  };

  const handleSelesai = (pesan) => {
    tutupDialog();
    setError("");
    setSuccess(pesan);
  };

  const handleDitutup = (pesan) => {
    tutupDialog();
    setSuccess("");
    setError(pesan);
  };

  const handleSemesterChange = (id) => {
    setSemesterId(id);
    setPage(0);
  };

  const pesanKosong = !semesterId
    ? "Belum ada semester ajaran"
    : daftar.length > 0
      ? "Tidak ada permintaan yang cocok di halaman ini"
      : "Tidak ada permintaan buka kunci yang menunggu";

  const isi = () => {
    if (isSemesterError) {
      return (
        <Alert severity="error" action={tombolUlang(() => muatSemester())}>
          Daftar semester belum bisa dimuat.
        </Alert>
      );
    }
    if (galatMuat) {
      return (
        <Alert
          severity={galatMuat.jenis === "belum_tersedia" ? "info" : "error"}
          action={galatMuat.bisaCobaLagi ? tombolUlang(() => antrean.refetch()) : undefined}
        >
          {galatMuat.pesan}
        </Alert>
      );
    }
    return (
      <>
        {isArsip && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Semester ini sudah diarsipkan. Permintaan hanya bisa ditolak.
          </Alert>
        )}
        <TabelPermintaan
          daftar={daftarTampil}
          total={total}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={(_e, baru) => setPage(baru)}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          onSetujui={bukaDialog(setSetujui)}
          onTolak={bukaDialog(setTolak)}
          isLoading={isSemesterLoading || antrean.isLoading}
          usang={antrean.isPlaceholderData}
          bisaSetujui={!isArsip}
          timezone={timezone}
          emptyMessage={pesanKosong}
        />
      </>
    );
  };

  return (
    <PageContainer title="Permintaan Buka Kunci" description="Permintaan Buka Kunci Perangkat Ajar dari Guru">
      <ParentCard title="Permintaan Buka Kunci">
        <Alerts error={error} success={success} />
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 2,
            width: "100%",
            mb: 3,
          }}
        >
          <SearchButton value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari di halaman ini" />
          <PemilihSemester
            options={semesterOptions}
            value={semesterId}
            onChange={handleSemesterChange}
            isLoading={isSemesterLoading}
          />
        </Box>

        {isi()}
      </ParentCard>

      {setujui && (
        <DialogSetujui
          key={setujui.id}
          target={setujui}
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
          onClose={tutupDialog}
          onSelesai={handleSelesai}
          onDitutup={handleDitutup}
        />
      )}
    </PageContainer>
  );
};

export default PermintaanBukaKunciList;
