import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import { useToast } from "src/apps/admin-sekolah/dasbor/umum/konteksToast";
import CatatanInternal from "src/apps/guru-bk/pengaduan/Detail/CatatanInternal";
import CatatPenanganan from "src/apps/guru-bk/pengaduan/Detail/CatatPenanganan";
import IsiPengaduan from "src/apps/guru-bk/pengaduan/Detail/IsiPengaduan";
import KelolaPengaduanPanel from "src/apps/guru-bk/pengaduan/Detail/KelolaPengaduanPanel";
import LaciPengaduan from "src/apps/guru-bk/pengaduan/Detail/LaciPengaduan";
import PercakapanPelapor from "src/apps/guru-bk/pengaduan/Detail/PercakapanPelapor";
import { STATUS_AKTIF, URL_PENGADUAN } from "src/apps/guru-bk/pengaduan/pengaduanUtil";
import BilahGalatBk from "src/apps/guru-bk/tampilan/BilahGalatBk";
import { RangkaBaris } from "src/apps/guru-bk/tampilan/potonganBk";
import { aksesDitolak, belumTerbukti, cobaUlangBk } from "src/components/jurnal-bk/aksesBk";
import { useKunciBuka } from "src/components/jurnal-bk/useKunciBuka";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import axiosInstance from "src/utils/axiosInstance";

// Isi laci rincian pengaduan di atas papan (rute /pengaduan/:id).
const PengaduanDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { search, state } = useLocation();
  const timezone = useSchoolTimezone();
  const toast = useToast();
  const [kabar, setKabar] = useState("");
  const [catat, setCatat] = useState(false);
  // Kiriman catatan yang sedang berjalan tidak boleh diputus: ref dibaca serentak, state untuk tampilan tombol.
  const [sibuk, setSibuk] = useState(false);
  const sedangKirim = useRef(false);
  const aturSibuk = (nilai) => {
    sedangKirim.current = nilai;
    setSibuk(nilai);
  };
  const safeId = useMemo(() => (id && isUUID(id) ? id : null), [id]);
  const { data: konteks } = useKonteksBk();

  useEffect(() => {
    if (!safeId) navigate(URL_PENGADUAN);
  }, [safeId, navigate]);

  // Kunci per pembukaan: yang tampil selalu jawaban sejak laci ini dibuka.
  const buka = useKunciBuka(safeId);
  const kueri = useQuery({
    queryKey: ["bk-pengaduan-detail", safeId, buka],
    queryFn: async () => (await axiosInstance.get(`${BK_API}/pengaduan/${safeId}`)).data?.data,
    enabled: !!safeId,
    refetchInterval: 30_000, // balasan pelapor bisa masuk saat laci terbuka
    gcTime: 0, // isi pengaduan tidak disimpan sesudah laci ditutup
    retry: cobaUlangBk,
  });
  const { data, isError, error, refetch } = kueri;
  const ditolak = isError && aksesDitolak(error);
  const p = ditolak ? undefined : data;
  // Akses tidak terbukti (galat atau luring): isi dari salinan lama tidak tampil. Komponennya tetap terpasang dengan isi
  // dikosongkan, supaya balasan dan catatan yang sedang diketik bertahan selama gangguan sementara.
  const tertahan = Boolean(p) && belumTerbukti(kueri);
  const tampil = tertahan
    ? { ...p, kode_tiket: "", cuplikan: "", isi: "", lokasi: "", alasan_tutup: null, jurnal_ids: [], percakapan: [], catatan_internal: [] }
    : p;

  // Ditolak (juga saat polling): pengaduan ditugaskan ulang ke BK lain atau di luar lingkup. Kembali ke kotak masuk.
  useEffect(() => {
    if (ditolak) {
      navigate(`${URL_PENGADUAN}${search}`, {
        replace: true,
        state: { pesan: "Pengaduan tidak ditemukan atau sudah tidak ditugaskan ke akun ini." },
      });
    }
  }, [ditolak, navigate, search]);

  const tampilPesan = (pesan) => {
    setKabar(`${pesan.judul}. ${pesan.teks || ""}`.trim());
    toast(pesan);
  };
  const tutup = () => {
    if (!sedangKirim.current) navigate(`${URL_PENGADUAN}${search}`);
  };
  const catatJurnal = () => setCatat(true);
  const kembaliKeDetail = () => {
    if (!sedangKirim.current) setCatat(false);
  };
  const tersimpan = (kodeTiket) => {
    aturSibuk(false);
    setCatat(false);
    tampilPesan({ judul: "Catatan tersimpan", teks: `Catatan penanganan ditautkan ke ${kodeTiket}.` });
  };

  return (
    <LaciPengaduan
      kode={tertahan ? undefined : p?.kode_tiket}
      judul={catat ? "Catat penanganan" : "Detail pengaduan"}
      kabar={tertahan ? "" : kabar}
      sibuk={sibuk}
      tahanLatar={catat}
      onTutup={tutup}
    >
      {p ? (
        <>
          {catat && (
            <CatatPenanganan
              pengaduanId={p.id}
              terbaru={p}
              tahanInduk={tertahan}
              onSibuk={aturSibuk}
              onBatal={kembaliKeDetail}
              onTersimpan={tersimpan}
              onDitolak={refetch}
            />
          )}
          {tertahan && !catat && (
            <BilahGalatBk judul="Rincian belum bisa diperiksa ulang" onCobaLagi={() => refetch()}>
              Isi pengaduan disembunyikan sampai pemeriksaan berhasil. Teks yang sedang diketik tidak hilang.
            </BilahGalatBk>
          )}
          {/* Rincian tetap terpasang selagi mencatat atau tertahan, supaya balasan dan catatan yang diketik tidak hilang. */}
          <div hidden={catat || tertahan}>
            {!tertahan && <IsiPengaduan pengaduan={p} timezone={timezone} />}
            <KelolaPengaduanPanel
              key={`kelola-${p.id}`}
              pengaduan={tampil}
              isKoordinator={Boolean(konteks?.is_koordinator)}
              bkId={konteks?.id}
              awalTutup={Boolean(state?.tutup)}
              onPesan={tampilPesan}
              onCatatJurnal={catatJurnal}
            />
            <PercakapanPelapor key={p.id} pengaduan={tampil} timezone={timezone} bisaBalas={STATUS_AKTIF.includes(p.status?.kode)} />
            <CatatanInternal key={`catatan-${p.id}`} pengaduan={tampil} timezone={timezone} />
          </div>
        </>
      ) : belumTerbukti(kueri) && !ditolak ? (
        <BilahGalatBk judul="Rincian belum bisa dimuat" onCobaLagi={() => refetch()}>
          {error?.response?.data?.msg || "Periksa sambungan lalu muat ulang rincian ini."}
        </BilahGalatBk>
      ) : (
        <RangkaBaris jumlah={4} tinggi={96} />
      )}
    </LaciPengaduan>
  );
};

export default PengaduanDetail;
