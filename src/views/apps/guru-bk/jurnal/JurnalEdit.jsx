import { useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate, useParams } from "react-router-dom";
import { Alert, Box, Button, CircularProgress } from "@mui/material";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { validate as isUUID } from "uuid";
import Alerts from "src/components/alerts/Alerts";
import BingkaiFormulir from "src/apps/guru-bk/jurnal/BingkaiFormulir";
import JurnalForm from "src/apps/guru-bk/jurnal/JurnalForm";
import { muridSama } from "src/apps/guru-bk/jurnal/daftarMurid";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import { invalidasiJurnal } from "src/components/jurnal-bk/jurnalConfig";
import { labelTanggal } from "src/apps/guru-bk/tampilan/hariBk";
import { useIsiCatatan } from "src/components/jurnal-bk/useIsiCatatan";
import { pesanGalat } from "src/components/perangkat-ajar/perangkatAjarConfig";
import axiosInstance from "src/utils/axiosInstance";

const URL_JURNAL = "/dashboard/guru-bk/jurnal";

// `id` dan `onTutup`: dibuka sebagai dialog di atas Jurnal Harian; tanpanya id dibaca dari alamat /edit/:id.
const JurnalEdit = ({ id: idDipilih, onTutup }) => {
  const { id: idAlamat } = useParams();
  const id = idDipilih ?? idAlamat;
  const navigate = useNavigate();
  const tutup = onTutup ?? (() => navigate(-1));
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
  // Isian dipasang dari jawaban sukses pertama dan bertahan selama pemeriksaan ulang gagal, supaya ketikan tidak hilang.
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

  const mutation = useMutation({
    mutationFn: async (payload) => {
      const url = `${BK_API}/jurnal/${safeId}`;
      const kini = (await axiosInstance.get(url)).data?.data;
      if (!Array.isArray(kini?.siswa)) throw new Error("Daftar murid terbaru tidak dapat diperiksa");
      if (!muridSama(kini.siswa, dasarMurid ?? isian.siswa)) return { bentrok: kini.siswa };
      return (await axiosInstance.patch(url, payload)).data;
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
      setTimeout(tutup, 1200);
    },
    onError: (err) => {
      const pesan = pesanGalat(err, "Terjadi kesalahan saat memperbarui catatan");
      setSuccess("");
      setError(pesan);
      setGalatKirim(pesan);
    },
  });

  return (
    <BingkaiFormulir
      tertanam={Boolean(onTutup)}
      judulPeramban="Ubah Catatan Penanganan"
      judul="Ubah Catatan Penanganan"
      keterangan={isian?.tanggal ? labelTanggal(isian.tanggal) : undefined}
      sibuk={mutation.isPending || Boolean(success)}
      onTutup={tutup}
    >
        <Alerts error={error} success={success} />
        {ditolak && <Alert severity="warning">Catatan ini tidak lagi dapat dibuka.</Alert>}
        {gagal && (
          <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={cobaLagi}>Coba lagi</Button>}>
            {isian
              ? "Akses belum dapat diperiksa ulang. Murid disembunyikan dan perubahan belum bisa disimpan; isian lain tetap ada."
              : "Catatan gagal dimuat. Periksa koneksi lalu coba lagi."}
          </Alert>
        )}
        {memuat ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        ) : terkini && !terkini.bisa_ubah ? (
          <Alert severity="warning">Hanya BK penulis ({terkini.bk?.nama}) yang dapat mengubah catatan ini.</Alert>
        ) : isian ? (
          <JurnalForm
            key={isian.id}
            entri={isian}
            tahan={!entri}
            galatKirim={galatKirim}
            bentrokMurid={bentrok}
            onBentrokSelesai={(daftar) => {
              setDasarMurid(daftar);
              setBentrok(null);
            }}
            onSubmit={(payload) => mutation.mutate(payload)}
            onCancel={tutup}
            isSubmitting={mutation.isPending || Boolean(success)}
          />
        ) : null}
    </BingkaiFormulir>
  );
};

JurnalEdit.propTypes = { id: PropTypes.string, onTutup: PropTypes.func };

export default JurnalEdit;
