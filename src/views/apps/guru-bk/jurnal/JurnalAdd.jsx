import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import Alerts from "src/components/alerts/Alerts";
import CancelButton from "src/components/button-group/CancelButton";
import BingkaiFormulir from "src/apps/guru-bk/jurnal/BingkaiFormulir";
import JurnalForm from "src/apps/guru-bk/jurnal/JurnalForm";
import PeringatanSalinan from "src/apps/guru-bk/jurnal/PeringatanSalinan";
import { useKirimCatatan } from "src/apps/guru-bk/jurnal/useKirimCatatan";
import { kembaliDariFormulir } from "src/apps/guru-bk/jurnal/kembaliKeDaftar";
import { LARANGAN_SALIN, useSumberAduan } from "src/apps/guru-bk/jurnal/useSumberAduan";
import { labelTanggal } from "src/apps/guru-bk/tampilan/hariBk";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import { metaStatusJadwal } from "src/components/jadwal-bk/jadwalConfig";
import { hariIniDi } from "src/components/jurnal-bk/jurnalConfig";
import { aksesDitolak, belumTerbukti, cobaUlangBk } from "src/components/jurnal-bk/aksesBk";
import { alamatTanpaSisaLama } from "src/components/jurnal-bk/alamatLama";
import PenangananDetailDialog from "src/components/jurnal-bk/PenangananDetailDialog";
import PeringatanMurid from "src/components/jurnal-bk/PeringatanMurid";
import { useKunciBuka } from "src/components/jurnal-bk/useKunciBuka";
import { useMuridTujuan } from "src/components/jurnal-bk/useMuridTujuan";
import { parseTanggalYMD } from "src/components/perangkat-ajar/perangkatAjarConfig";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import axiosInstance from "src/utils/axiosInstance";
import { rekamSesi } from "src/utils/cacheSesi";

const ambil = (path) => async () => (await axiosInstance.get(`${BK_API}${path}`)).data?.data;
const uuidAtauNull = (v) => (isUUID(v || "") ? v : null);
const STATUS_BISA_DICATAT = ["terjadwal", "selesai"];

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
  const timezone = useSchoolTimezone();
  const tutup = onTutup ?? (() => kembaliDariFormulir(navigate));
  const muridDibawa = tertanam ? null : state?.muridTerpilih;
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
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
  const aduan = useSumberAduan(pengaduanId);
  const { kueri: pengaduanQ, pengaduan, tertahan: pengaduanTertahan } = aduan;
  const jadwal = aksesDitolak(jadwalQ.error) ? undefined : jadwalQ.data;

  const sumber = [
    jadwalId && { nama: "sesi konseling", kueri: jadwalQ, data: jadwal },
    pengaduanId && { nama: "pengaduan", kueri: pengaduanQ, data: pengaduan },
  ].filter(Boolean);
  const sumberKurang = sumber.filter((s) => !s.data);
  const sumberGagal = sumberKurang.find((s) => belumTerbukti(s.kueri));

  // Dibaca dari jawaban terakhir: sesi hanya bisa dicatat oleh pemiliknya, bila belum punya catatan, statusnya
  // Terjadwal atau Selesai, dan hari pelaksanaannya sudah tiba.
  const statusSesi = jadwal?.status?.kode;
  let alasanTertutup = null;
  if (jadwal?.bisa_ubah === false) {
    alasanTertutup = `Sesi ini dijadwalkan oleh ${jadwal.bk?.nama || "Guru BK lain"}, jadi hasilnya hanya bisa dicatat oleh pemilik jadwal.`;
  } else if (jadwal && (jadwal.jurnal_id || (statusSesi && !STATUS_BISA_DICATAT.includes(statusSesi)))) {
    alasanTertutup = `Sesi ini sekarang berstatus ${metaStatusJadwal(statusSesi).label}${jadwal.jurnal_id ? " dan sudah punya catatan" : ""}, jadi hasilnya tidak bisa dicatat lagi dari formulir ini.`;
  } else if (jadwal && jadwal.tanggal > hariIniDi(timezone)) {
    alasanTertutup = `Sesi ini dijadwalkan ${labelTanggal(jadwal.tanggal)}. Hasilnya baru bisa dicatat mulai hari pelaksanaan.`;
  }
  const sesiTertutup = Boolean(alasanTertutup);
  const [catatanDibuka, setCatatanDibuka] = useState(null);

  // Formulir yang sudah terpasang tidak dibongkar lagi oleh pemeriksaan ulang, supaya ketikan tidak hilang.
  const kunciSumber = `${jadwalId}|${pengaduanId}`;
  const [terpasangUntuk, setTerpasangUntuk] = useState(null);
  const terpasang = terpasangUntuk === kunciSumber;
  if (!terpasang && !tujuan.memuat && !sumberKurang.length && !sesiTertutup) setTerpasangUntuk(kunciSumber);
  // Sesudah terpasang: sumber yang tidak lagi terbukti (murid sesinya ikut) menahan simpan.
  const jadwalTertahan = Boolean(jadwalId) && (!jadwal || belumTerbukti(jadwalQ));

  // Penutupan sesudah tersimpan ditunda sebentar; batal bila formulir dibongkar atau sesi masuk berganti.
  // Jawaban yang tiba sesudah halaman dilepas tidak menjadwalkannya sama sekali.
  const halamanAda = useRef(true);
  const jedaTutup = useRef(null);
  useEffect(() => {
    halamanAda.current = true;
    return () => {
      halamanAda.current = false;
      clearTimeout(jedaTutup.current);
    };
  }, []);

  const nilaiAwal = jadwal
    ? {
        tanggal: parseTanggalYMD(jadwal.tanggal),
        jam_mulai: jadwal.jam_mulai,
        jam_selesai: jadwal.jam_selesai,
        jenis_layanan: jadwal.jenis_layanan?.kode,
        judul: jadwal.topik,
      }
    : aduan.nilaiAwal || {};
  // Kosong sampai akses terbukti; formulir mengikuti bila murid datang belakangan atau kemudian ditolak.
  const siswaAwal = jadwal?.siswa || (tujuan.murid ? [tujuan.murid] : []);

  const { mutation, galatKirim, salinan, kirim, batalSalinan, kirimSalinan } = useKirimCatatan({
    jadwalId,
    pengaduanId,
    aduan: [pengaduan],
    onTersimpan: (data) => {
      setError("");
      setSuccess(data?.msg || "Catatan penanganan berhasil disimpan");
      if (!halamanAda.current) return;
      const masihSah = rekamSesi();
      jedaTutup.current = setTimeout(() => {
        if (masihSah()) tutup();
      }, 1200);
    },
    onGagal: (err, pesan, soalSumber) => {
      setSuccess("");
      setError(pesan);
      if (!soalSumber) return;
      // Sumbernya diambil ulang supaya keadaan tombol mengikuti server; formulir tidak dibongkar.
      [...(jadwalId ? ["bk-jadwal", "bk-jadwal-detail"] : []), ...(pengaduanId ? ["bk-pengaduan", "bk-pengaduan-detail"] : [])]
        .forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      if (siswaId) tujuan.cobaLagi();
    },
  });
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
            Data sesi konseling belum dapat diperiksa ulang. Murid dan isian dari sesi disembunyikan dan catatan belum bisa
            disimpan; ketikan tetap ada.
          </Alert>
        )}
        {terpasang && pengaduanTertahan && (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={<Button color="inherit" size="small" onClick={() => pengaduanQ.refetch()}>Coba lagi</Button>}
          >
            Data pengaduan belum dapat diperiksa ulang. Murid dan isian dari pengaduan disembunyikan dan catatan belum bisa
            disimpan; ketikan tetap ada.
          </Alert>
        )}
        {sesiTertutup && !jadwalTertahan && (
          <Alert severity="warning" sx={{ mb: 3 }}>
            {alasanTertutup}
            {terpasang ? " Teks yang diketik tetap ada di formulir; salin bila masih diperlukan." : ""}
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
              {jadwal.jurnal_id && (
                <Button color="inherit" size="small" variant="outlined" onClick={() => setCatatanDibuka(jadwal.jurnal_id)}>
                  Buka catatan yang ada
                </Button>
              )}
              <Button color="inherit" size="small" variant="outlined" onClick={() => jadwalQ.refetch()}>
                Muat ulang
              </Button>
            </Box>
          </Alert>
        )}
        {jadwal && !jadwalTertahan && !sesiTertutup && (
          <Alert severity="info" sx={{ mb: 3 }}>
            Setelah disimpan, sesi &quot;{jadwal.topik}&quot; otomatis ditandai <strong>Selesai</strong>.
          </Alert>
        )}
        {pengaduan && !pengaduanTertahan && (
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
            keteranganUraian={pengaduanId ? LARANGAN_SALIN : undefined}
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
        ) : sesiTertutup && !jadwalTertahan ? (
          <CancelButton onClick={tutup} />
        ) : (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        )}
      </BingkaiFormulir>
      {salinan && !tahan && !sesiTertutup && (
        <PeringatanSalinan
          kodeTiket={pengaduan?.kode_tiket}
          diUraian={salinan.isian.includes("uraian")}
          onUbah={batalSalinan}
          onSimpan={kirimSalinan}
        />
      )}
      {jadwalId && (
        <PenangananDetailDialog
          entri={catatanDibuka ? { id: catatanDibuka } : null}
          timezone={timezone}
          onClose={() => setCatatanDibuka(null)}
        />
      )}
    </>
  );
};

JurnalAdd.propTypes = { onTutup: PropTypes.func };

export default JurnalAdd;
