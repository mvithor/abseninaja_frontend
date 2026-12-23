import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import Alerts from "src/components/alerts/Alerts";
import CancelButton from "src/components/button-group/CancelButton";
import BingkaiFormulir from "src/apps/guru-bk/jurnal/BingkaiFormulir";
import JurnalForm from "src/apps/guru-bk/jurnal/JurnalForm";
import PeringatanSalinan from "src/apps/guru-bk/jurnal/PeringatanSalinan";
import { isianMenyalinAduan } from "src/apps/guru-bk/jurnal/salinanAduan";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import { metaStatusJadwal } from "src/components/jadwal-bk/jadwalConfig";
import { invalidasiJurnal } from "src/components/jurnal-bk/jurnalConfig";
import { aksesDitolak, belumTerbukti, cobaUlangBk } from "src/components/jurnal-bk/aksesBk";
import { alamatTanpaSisaLama } from "src/components/jurnal-bk/alamatLama";
import PeringatanMurid from "src/components/jurnal-bk/PeringatanMurid";
import { useKunciBuka } from "src/components/jurnal-bk/useKunciBuka";
import { useMuridTujuan } from "src/components/jurnal-bk/useMuridTujuan";
import { KATEGORI_KE_JURNAL } from "src/components/pengaduan-bk/pengaduanConfig";
import { isKonflik, parseTanggalYMD, pesanGalat } from "src/components/perangkat-ajar/perangkatAjarConfig";
import axiosInstance from "src/utils/axiosInstance";

const ambil = (path) => async () => (await axiosInstance.get(`${BK_API}${path}`)).data?.data;
const uuidAtauNull = (v) => (isUUID(v || "") ? v : null);
const PETUNJUK_DI_LUAR = "Keluarkan murid di luar kelas tanggung jawab dari isian Murid, lalu simpan lagi.";

// Sumber isi awal (opsional). Murid dibawa lewat state router `muridTerpilih` ({ id }), bukan lewat URL; nama dan kelas
// diambil dari server. Lewat query string:
//   ?jadwal=<id>     "Catat hasil" sesi konseling: tanggal, jam, siswa, layanan, topik terisi; sesi jadi selesai
//   ?pengaduan=<id>  dari pengaduan anonim: kategori dan judul berkode tiket terisi; pengaduan jadi ditindaklanjuti.
//                    Teks pengaduan TIDAK disalin: kalimat pelapor bisa terbaca lewat jurnal dan ekspor profil.
// Formulir bersumber baru dipasang sesudah sumbernya terbaca, supaya isian awal dan tautannya selalu sepasang.
// `onTutup`: dibuka sebagai dialog di atas Jurnal Harian; tanpa sumber dari alamat atau state router.
const JurnalAdd = ({ onTutup }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const { pathname, search, state } = useLocation();
  const tertanam = Boolean(onTutup);
  const tutup = onTutup ?? (() => navigate(-1));
  const muridDibawa = tertanam ? null : state?.muridTerpilih;
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  // Penolakan kiriman terakhir: menetap di dekat tombol Simpan.
  const [galatKirim, setGalatKirim] = useState("");
  // Dibaca sekali, lalu state riwayat peramban dan parameter alamat lama dibersihkan.
  const [siswaId] = useState(() => uuidAtauNull(muridDibawa?.id));
  useEffect(() => {
    if (tertanam) return;
    const bersih = alamatTanpaSisaLama(pathname, search);
    if (muridDibawa || bersih !== `${pathname}${search}`) navigate(bersih, { replace: true, state: null });
  }, [tertanam, muridDibawa, pathname, search, navigate]);
  const jadwalId = tertanam ? null : uuidAtauNull(searchParams.get("jadwal"));
  const pengaduanId = tertanam ? null : uuidAtauNull(searchParams.get("pengaduan"));

  const tujuan = useMuridTujuan(siswaId);
  // Sesi konseling membawa muridnya: sama seperti murid tujuan, hanya jawaban sejak formulir dibuka yang dipakai.
  const bukaJadwal = useKunciBuka(jadwalId);
  const jadwalQ = useQuery({
    queryKey: ["bk-jadwal-detail", jadwalId, bukaJadwal],
    queryFn: ambil(`/jadwal/${jadwalId}`),
    enabled: !!jadwalId,
    gcTime: 0,
    retry: cobaUlangBk,
  });
  // Kunci per pembukaan: salinan rincian milik halaman pengaduan tidak pernah dipakai sebagai sumber isian.
  const bukaPengaduan = useKunciBuka(pengaduanId);
  const pengaduanQ = useQuery({
    queryKey: ["bk-pengaduan-detail", pengaduanId, bukaPengaduan],
    queryFn: ambil(`/pengaduan/${pengaduanId}`),
    enabled: !!pengaduanId,
    gcTime: 0,
    retry: cobaUlangBk,
  });
  const jadwal = aksesDitolak(jadwalQ.error) ? undefined : jadwalQ.data;
  const pengaduan = aksesDitolak(pengaduanQ.error) ? undefined : pengaduanQ.data;

  const sumber = [
    jadwalId && { nama: "sesi konseling", kueri: jadwalQ, data: jadwal },
    pengaduanId && { nama: "pengaduan", kueri: pengaduanQ, data: pengaduan },
  ].filter(Boolean);
  const sumberKurang = sumber.filter((s) => !s.data);
  const sumberGagal = sumberKurang.find((s) => belumTerbukti(s.kueri));

  // Formulir yang sudah terpasang tidak dibongkar lagi oleh pemeriksaan ulang, supaya ketikan tidak hilang.
  const kunciSumber = `${jadwalId}|${pengaduanId}`;
  const [terpasangUntuk, setTerpasangUntuk] = useState(null);
  const terpasang = terpasangUntuk === kunciSumber;
  if (!terpasang && !tujuan.memuat && !sumberKurang.length) setTerpasangUntuk(kunciSumber);
  // Sesudah terpasang: sumber yang tidak lagi terbukti (murid sesinya ikut) menahan simpan.
  const jadwalTertahan = Boolean(jadwalId) && (!jadwal || belumTerbukti(jadwalQ));
  const pengaduanTertahan = Boolean(pengaduanId) && (!pengaduan || belumTerbukti(pengaduanQ));
  // Sesudah 409: sesi yang tidak lagi berstatus Terjadwal tidak bisa dicatat lagi. Simpan ditahan, ketikan tetap.
  const [pernahKonflik, setPernahKonflik] = useState(false);
  const statusSesi = jadwal?.status?.kode;
  const sesiTertutup = pernahKonflik && Boolean(statusSesi) && statusSesi !== "terjadwal";

  const nilaiAwal = jadwal
    ? {
        tanggal: parseTanggalYMD(jadwal.tanggal),
        jam_mulai: jadwal.jam_mulai,
        jam_selesai: jadwal.jam_selesai,
        jenis_layanan: jadwal.jenis_layanan?.kode,
        judul: jadwal.topik,
      }
    : pengaduan
      ? {
          kategori: KATEGORI_KE_JURNAL[pengaduan.kategori?.kode],
          judul: `Tindak lanjut pengaduan ${pengaduan.kode_tiket}: ${pengaduan.kategori?.label}`,
          rahasia: true,
        }
      : {};
  // Kosong sampai akses terbukti; formulir mengikuti bila murid datang belakangan atau kemudian ditolak.
  const siswaAwal = jadwal?.siswa || (tujuan.murid ? [tujuan.murid] : []);

  const mutation = useMutation({
    mutationFn: async (payload) =>
      (await axiosInstance.post(`${BK_API}/jurnal`, { ...payload, jadwal_id: jadwalId || undefined, pengaduan_id: pengaduanId || undefined })).data,
    onSuccess: (data) => {
      invalidasiJurnal(queryClient);
      ["bk-jadwal", "bk-jadwal-detail", "bk-pengaduan", "bk-pengaduan-detail"].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      setError("");
      setGalatKirim("");
      setSuccess(data?.msg || "Catatan penanganan berhasil disimpan");
      setTimeout(tutup, 1200);
    },
    onError: (err) => {
      const pesan = pesanGalat(err, "Terjadi kesalahan saat menyimpan catatan");
      setSuccess("");
      setError(pesan);
      const muridDiLuar = err?.response?.status === 403 && /siswa|murid/i.test(pesan);
      setGalatKirim(muridDiLuar ? `${pesan.replace(/\.$/, "")}. ${PETUNJUK_DI_LUAR}` : pesan);
      // 409: sesi sudah punya catatan, dibatalkan, atau tidak hadir. Sumbernya diambil ulang; formulir tidak dibongkar.
      if (jadwalId && isKonflik(err)) {
        setPernahKonflik(true);
        ["bk-jadwal", "bk-jadwal-detail"].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      }
    },
  });

  // Kiriman yang menunggu keputusan karena memuat kalimat pelapor. Hanya memegang ketikan pengguna sendiri.
  const [salinan, setSalinan] = useState(null);
  const kirim = (payload) => {
    const isian = pengaduan ? isianMenyalinAduan(pengaduan, payload) : [];
    if (isian.length) setSalinan({ payload, isian });
    else mutation.mutate(payload);
  };
  const tahan = jadwalTertahan || pengaduanTertahan || Boolean(tujuan.tertahan);

  return (
    <>
      <BingkaiFormulir
        tertanam={tertanam}
        judulPeramban="Catat Penanganan"
        judul={jadwalId ? "Catat Hasil Sesi Konseling" : "Catat Penanganan"}
        keterangan="Isi seperlunya. Catatan bisa diubah lagi nanti."
        sibuk={mutation.isPending || Boolean(success)}
        onTutup={tutup}
      >
        <Alerts error={error} success={success} />
        <PeringatanMurid {...tujuan} />
        {terpasang && jadwalTertahan && (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={<Button color="inherit" size="small" onClick={() => jadwalQ.refetch()}>Coba lagi</Button>}
          >
            Data sesi konseling belum dapat diperiksa ulang. Murid disembunyikan dan catatan belum bisa disimpan; isian lain
            tetap ada.
          </Alert>
        )}
        {terpasang && pengaduanTertahan && (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={<Button color="inherit" size="small" onClick={() => pengaduanQ.refetch()}>Coba lagi</Button>}
          >
            Data pengaduan belum dapat diperiksa ulang. Murid disembunyikan dan catatan belum bisa disimpan; isian lain tetap
            ada.
          </Alert>
        )}
        {sesiTertutup && (
          <Alert severity="warning" sx={{ mb: 3 }}>
            {`Sesi ini sekarang berstatus ${metaStatusJadwal(statusSesi).label}, jadi hasilnya tidak bisa dicatat lagi dari formulir ini. Teks yang diketik tetap ada di formulir; salin bila masih diperlukan.`}
          </Alert>
        )}
        {jadwal && !sesiTertutup && (
          <Alert severity="info" sx={{ mb: 3 }}>
            Setelah disimpan, sesi &quot;{jadwal.topik}&quot; otomatis ditandai <strong>Selesai</strong>.
          </Alert>
        )}
        {pengaduan && (
          <Alert severity="info" sx={{ mb: 3 }}>
            Catatan ini akan ditautkan ke pengaduan {pengaduan.kode_tiket}. Pilih murid yang terlibat bila sudah teridentifikasi;
            jangan mencantumkan pelapor.
          </Alert>
        )}
        {terpasang ? (
          <JurnalForm
            key={kunciSumber}
            siswaAwal={siswaAwal}
            nilaiAwal={nilaiAwal}
            keteranganUraian={pengaduanId ? "Jangan menyalin teks pengaduan: kalimat pelapor bisa mengarah ke identitasnya." : undefined}
            tahan={tahan}
            kunciSimpan={sesiTertutup}
            galatKirim={galatKirim}
            onSubmit={kirim}
            onCancel={tutup}
            isSubmitting={mutation.isPending || Boolean(success)}
          />
        ) : sumberGagal ? (
          <>
            <Alert
              severity="error"
              sx={{ mb: 2 }}
              action={<Button color="inherit" size="small" onClick={() => sumberGagal.kueri.refetch()}>Coba lagi</Button>}
            >
              {aksesDitolak(sumberGagal.kueri.error)
                ? `Data ${sumberGagal.nama} tidak dapat dibuka, jadi formulir tidak dibuka.`
                : `Data ${sumberGagal.nama} gagal dimuat, jadi formulir belum dibuka. Periksa koneksi lalu coba lagi.`}
            </Alert>
            <CancelButton onClick={tutup} />
          </>
        ) : (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        )}
      </BingkaiFormulir>
      {salinan && !tahan && (
        <PeringatanSalinan
          kodeTiket={pengaduan?.kode_tiket}
          diUraian={salinan.isian.includes("uraian")}
          onUbah={() => setSalinan(null)}
          onSimpan={() => {
            setSalinan(null);
            mutation.mutate(salinan.payload);
          }}
        />
      )}
    </>
  );
};

JurnalAdd.propTypes = { onTutup: PropTypes.func };

export default JurnalAdd;
