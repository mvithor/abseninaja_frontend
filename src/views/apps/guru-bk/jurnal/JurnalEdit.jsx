import { useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate, useParams } from "react-router-dom";
import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import Alerts from "src/components/alerts/Alerts";
import BingkaiFormulir from "src/apps/guru-bk/jurnal/BingkaiFormulir";
import JurnalForm from "src/apps/guru-bk/jurnal/JurnalForm";
import { URL_JURNAL, kembaliDariFormulir } from "src/apps/guru-bk/jurnal/kembaliKeDaftar";
import { muridSama } from "src/apps/guru-bk/jurnal/daftarMurid";
import { LARANGAN_SALIN, judulDariAduan } from "src/apps/guru-bk/jurnal/useSumberAduan";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import { invalidasiJurnal } from "src/components/jurnal-bk/jurnalConfig";
import { aksesDitolak } from "src/components/jurnal-bk/aksesBk";
import { labelTanggal } from "src/apps/guru-bk/tampilan/hariBk";
import { useIsiCatatan } from "src/components/jurnal-bk/useIsiCatatan";
import { pesanGalat } from "src/components/perangkat-ajar/perangkatAjarConfig";
import axiosInstance from "src/utils/axiosInstance";
import { galatSesiBerganti, jagaMutasiSesi, rekamSesi } from "src/utils/cacheSesi";

// `id` dan `onTutup`: dibuka sebagai dialog di atas Jurnal Harian; tanpanya id dibaca dari alamat /edit/:id.
const JurnalEdit = ({ id: idDipilih, onTutup }) => {
  const { id: idAlamat } = useParams();
  const id = idDipilih ?? idAlamat;
  const navigate = useNavigate();
  const tutup = onTutup ?? (() => kembaliDariFormulir(navigate));
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const safeId = useMemo(() => (id && isUUID(id) ? id : null), [id]);

  useEffect(() => {
    if (!safeId) navigate(URL_JURNAL);
  }, [safeId, navigate]);

  // Formulir hanya diisi dari GET /jurnal/:id yang baru, tidak pernah dari baris daftar atau cache lama,
  // supaya isi yang disimpan tidak tertimpa kosong atau salinan usang.
  const { data: entri, ditolak, gagal, cobaLagi } = useIsiCatatan({ id: safeId });
  // Isian dipasang dari jawaban sukses pertama. Selama pemeriksaan ulang gagal formulirnya disembunyikan, bukan dilepas:
  // isi catatan dari server tidak tampil dan ketikan tidak hilang.
  const [awal, setAwal] = useState(null);
  if (entri && awal?.untuk !== safeId) setAwal({ untuk: safeId, entri });
  const isian = !ditolak && awal?.untuk === safeId ? awal.entri : null;
  const memuat = Boolean(safeId) && !isian && !ditolak && !gagal;
  const terkini = entri || isian;
  const [galatKirim, setGalatKirim] = useState("");
  // Server mengganti seluruh daftar murid saat PATCH. `dasarMurid`: daftar server yang sudah diketahui pengguna (bawaan:
  // daftar saat formulir dibuka). `bentrok`: daftar terbaru yang berbeda, menunggu keputusan pengguna.
  const [dasarMurid, setDasarMurid] = useState(null);
  const [bentrok, setBentrok] = useState(null);

  // Waktu tutup sesudah simpan dibatalkan bila formulir dibongkar.
  const terpasang = useRef(true);
  const waktuTutup = useRef(null);
  useEffect(() => {
    terpasang.current = true;
    return () => {
      terpasang.current = false;
      clearTimeout(waktuTutup.current);
    };
  }, []);
  // Menahan kiriman kedua selama yang pertama masih menunggu; tombol nonaktif baru berlaku sesudah render.
  const sedangKirim = useRef(false);

  const mutation = useMutation(jagaMutasiSesi({
    mutationFn: async (payload) => {
      const url = `${BK_API}/jurnal/${safeId}`;
      const sah = rekamSesi();
      const konfig = { sesiMasihSama: sah };
      const kini = (await axiosInstance.get(url, konfig)).data?.data;
      if (!sah()) throw galatSesiBerganti();
      if (!Array.isArray(kini?.siswa)) throw new Error("Daftar murid terbaru tidak dapat diperiksa");
      if (!muridSama(kini.siswa, dasarMurid ?? isian.siswa)) return { bentrok: kini.siswa };
      return (await axiosInstance.patch(url, payload, konfig)).data;
    },
    onSuccess: (data) => {
      if (data?.bentrok) {
        setBentrok(data.bentrok);
        setError("");
        setGalatKirim("");
        return;
      }
      invalidasiJurnal(queryClient);
      setError("");
      setGalatKirim("");
      setSuccess(data?.msg || "Catatan penanganan berhasil diperbarui");
      if (!terpasang.current) return;
      const sah = rekamSesi();
      waktuTutup.current = setTimeout(() => {
        if (sah()) tutup();
      }, 1200);
    },
    onError: (err) => {
      const pesan = pesanGalat(err, "Terjadi kesalahan saat memperbarui catatan");
      setSuccess("");
      setError(pesan);
      setGalatKirim(pesan);
      // Penolakan akses: rincian diperiksa ulang supaya isi yang sudah tidak boleh dibaca tidak tertinggal.
      if (aksesDitolak(err)) cobaLagi();
    },
    onSettled: (data, err) => {
      if (err || data?.bentrok) sedangKirim.current = false;
    },
  }));

  const kirim = (payload) => {
    if (sedangKirim.current) return;
    sedangKirim.current = true;
    mutation.mutate(payload);
  };

  return (
    <BingkaiFormulir
      tertanam={Boolean(onTutup)}
      judulPeramban="Ubah Catatan Penanganan"
      judul="Ubah Catatan Penanganan"
      keterangan={entri && isian?.tanggal ? labelTanggal(isian.tanggal) : undefined}
      sibuk={mutation.isPending || Boolean(success)}
      onTutup={tutup}
    >
        <Alerts error={error} success={success} />
        {ditolak && <Alert severity="warning">Catatan ini tidak lagi dapat dibuka.</Alert>}
        {gagal && (
          <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={cobaLagi}>Coba lagi</Button>}>
            {isian
              ? "Akses belum dapat diperiksa ulang. Catatan disembunyikan dan belum bisa disimpan sampai pemeriksaan berhasil. Ketikan tidak hilang."
              : "Catatan gagal dimuat. Periksa koneksi lalu coba lagi."}
          </Alert>
        )}
        {memuat ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        ) : terkini && !terkini.bisa_ubah ? (
          entri && <Alert severity="warning">Hanya BK penulis ({entri.bk?.nama}) yang dapat mengubah catatan ini.</Alert>
        ) : isian ? (
          <div hidden={!entri}>
            <JurnalForm
              key={isian.id}
              entri={isian}
              keteranganUraian={judulDariAduan(isian.judul) ? LARANGAN_SALIN : undefined}
              tahan={!entri}
              galatKirim={galatKirim}
              bentrokMurid={bentrok}
              onBentrokSelesai={(daftar) => {
                setDasarMurid(daftar);
                setBentrok(null);
              }}
              onSubmit={kirim}
              onCancel={tutup}
              isSubmitting={mutation.isPending || Boolean(success)}
            />
          </div>
        ) : null}
    </BingkaiFormulir>
  );
};

JurnalEdit.propTypes = { id: PropTypes.string, onTutup: PropTypes.func };

export default JurnalEdit;
