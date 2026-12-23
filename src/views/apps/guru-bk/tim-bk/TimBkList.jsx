import { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  Typography,
} from "@mui/material";
import { IconAlertTriangle, IconPlus } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alerts from "src/components/alerts/Alerts";
import PageContainer from "src/components/container/PageContainer";
import DaftarAnggota from "src/apps/guru-bk/tim-bk/DaftarAnggota";
import PetaKelas from "src/apps/guru-bk/tim-bk/PetaKelas";
import TimBkFormDialog from "src/apps/guru-bk/tim-bk/TimBkFormDialog";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import { isKonflik, pesanGalat } from "src/components/perangkat-ajar/perangkatAjarConfig";
import {
  FONT_ISI,
  FONT_JUDUL,
  JARAK,
  RADIUS,
  muatFontBk,
  useToken,
} from "src/apps/guru-bk/tampilan/tokenBk";
import { TombolUtama } from "src/apps/guru-bk/tampilan/potonganBk";
import axiosInstance from "src/utils/axiosInstance";
import { jagaMutasiSesi, rekamSesi } from "src/utils/cacheSesi";

const KUNCI_SEGAR = ["bk-tim", "bk-referensi-kelas", "bk-pemetaan-ringkasan", "bk-pemetaan-siswa"];

const PESAN_PEMEGANG_BERUBAH = "Pemegang kelas ini sudah berubah. Peta kelas dimuat ulang.";

const fetchTim = async (konfig) => {
  const res = await axiosInstance.get(`${BK_API}/tim`, konfig);
  return {
    list: Array.isArray(res.data?.data) ? res.data.data : [],
    kelasTanpaBk: res.data?.meta?.kelas_tanpa_bk || [],
  };
};

const fetchKelas = async () =>
  (await axiosInstance.get(`${BK_API}/referensi/kelas`)).data?.data || [];

const TimBkList = () => {
  const t = useToken();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [cari, setCari] = useState("");
  const [status, setStatus] = useState("semua");
  const [sorot, setSorot] = useState(null);
  // form: undefined = tertutup, null = tambah anggota, objek = atur kelas anggota itu
  const [form, setForm] = useState(undefined);
  const [konfirmasi, setKonfirmasi] = useState(null);

  // Open Sans + Poppins hanya dimuat saat halaman BK bergaya baru dibuka (lihat tokenBk.js).
  useEffect(muatFontBk, []);

  const { data: konteks } = useKonteksBk();
  const bolehKelola = Boolean(konteks?.is_koordinator && konteks?.aktif);

  const { data, isLoading, isError, error: queryError } = useQuery({
    queryKey: ["bk-tim"],
    queryFn: () => fetchTim(),
  });
  const { data: kelas = [], isLoading: kelasLoading } = useQuery({
    queryKey: ["bk-referensi-kelas"],
    queryFn: fetchKelas,
  });

  const tampilkanSukses = (msg) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(""), 4000);
  };
  const tampilkanGalat = (msg) => {
    setError(msg);
    setTimeout(() => setError(""), 5000);
  };

  const segarkan = () => KUNCI_SEGAR.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));

  const aktifMutation = useMutation({
    mutationFn: async ({ id, aktif }) =>
      (await axiosInstance.patch(`${BK_API}/tim/${id}`, { aktif })).data,
    onSuccess: (res) => {
      setKonfirmasi(null);
      segarkan();
      tampilkanSukses(res?.msg || "Status akun BK diperbarui");
    },
    onError: (err) => {
      setKonfirmasi(null);
      if (isKonflik(err)) segarkan();
      tampilkanGalat(pesanGalat(err, "Terjadi kesalahan saat mengubah status akun"));
    },
  });

  // Menetapkan atau memindahkan kelas: SATU permintaan transaksional, server menolak (409) bila
  // pemegangnya sudah bukan `dariId`. Melepas tanpa tujuan baru: PATCH anggota dengan kelas_ids dari
  // daftar yang baru diambil, bukan salinan saat layar digambar. `sesiMasihSama` menahan tiap permintaan
  // bila sesi berganti, jagaMutasiSesi menahan efek jawabannya.
  const pindahMutation = useMutation(
    jagaMutasiSesi({
      mutationFn: async ({ kelasId, dariId, keId }) => {
        const konfig = { sesiMasihSama: rekamSesi() };
        if (keId) {
          const badan = { kelas_id: kelasId, dari_anggota_id: dariId, ke_anggota_id: keId };
          return (await axiosInstance.post(`${BK_API}/tim/pindah-kelas`, badan, konfig)).data;
        }
        const lama = (await fetchTim(konfig)).list.find((a) => a.id === dariId);
        const dipegang = (lama?.kelas || []).map((k) => k.id);
        if (!dipegang.includes(kelasId)) {
          throw Object.assign(new Error(PESAN_PEMEGANG_BERUBAH), {
            response: { status: 409, data: { msg: PESAN_PEMEGANG_BERUBAH } },
          });
        }
        const sisa = { kelas_ids: dipegang.filter((id) => id !== kelasId) };
        return (await axiosInstance.patch(`${BK_API}/tim/${dariId}`, sisa, konfig)).data;
      },
      onSuccess: (res) => {
        segarkan();
        tampilkanSukses(res?.msg || "Tanggung jawab kelas diperbarui");
      },
      onError: (err) => {
        segarkan();
        tampilkanGalat(pesanGalat(err, "Gagal memindahkan tanggung jawab kelas"));
      },
    }),
  );

  const anggotaTampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (data?.list || [])
      .filter((a) => (status === "semua" ? true : status === "aktif" ? a.aktif : !a.aktif))
      .filter(
        (a) =>
          !q ||
          [a.pegawai?.nama, a.pegawai?.nip].some((v) => String(v || "").toLowerCase().includes(q)) ||
          (a.kelas || []).some((k) => k.nama.toLowerCase().includes(q)),
      );
  }, [data, cari, status]);

  const kelasTanpaBk = data?.kelasTanpaBk || [];

  const tugaskanPertama = () => {
    const target = kelasTanpaBk[0];
    if (!target) return;
    setSorot(target.id);
    document.getElementById(`kelas-${target.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  return (
    <PageContainer title="Tim BK" description="Anggota Tim BK dan tanggung jawab kelas">
      <Box
        sx={{
          pb: 5,
          display: "flex",
          flexDirection: "column",
          gap: `${JARAK}px`,
          fontFamily: FONT_ISI,
          color: t.t9,
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: { xs: "stretch", sm: "flex-end" },
            justifyContent: "space-between",
            flexDirection: { xs: "column", sm: "row" },
            gap: "16px",
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Box component="h1" sx={{ m: 0, font: `600 26px/1.25 ${FONT_JUDUL}`, color: t.t9 }}>
              Tim BK
            </Box>
            <Box sx={{ mt: "2px", fontSize: 15, color: t.t5 }}>
              Anggota tim dan kelas yang menjadi tanggung jawab masing-masing
            </Box>
          </Box>
          {bolehKelola && (
            <TombolUtama icon={IconPlus} onClick={() => setForm(null)}>
              Tambah Anggota
            </TombolUtama>
          )}
        </Box>

        <Alerts
          error={error || (isError && (queryError?.response?.data?.msg || queryError?.message))}
          success={success}
        />

        {kelasTanpaBk.length > 0 && (
          <Box
            role="note"
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "12px 16px",
              p: "16px 20px",
              borderRadius: `${RADIUS}px`,
              bgcolor: t.penanda,
              fontSize: 15,
              lineHeight: 1.6,
              color: t.t9,
            }}
          >
            <Box sx={{ flex: "0 0 18px", display: "flex", color: t.telat }}>
              <IconAlertTriangle size={18} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 220 }}>
              {kelasTanpaBk.length} kelas belum punya guru BK:{" "}
              {kelasTanpaBk.map((k, i) => (
                <Box component="b" key={k.id}>
                  {i > 0 ? ", " : ""}
                  {k.nama}
                  {k.jumlah_siswa != null ? ` (${k.jumlah_siswa} murid)` : ""}
                </Box>
              ))}
              . Pilih guru BK di peta kelas atau tambah anggota baru.
            </Box>
            {bolehKelola && (
              <ButtonBase
                onClick={tugaskanPertama}
                sx={{
                  minHeight: 40,
                  px: "16px",
                  border: `1px solid ${t.m500}`,
                  borderRadius: `${RADIUS}px`,
                  bgcolor: t.kertas,
                  color: t.m600,
                  font: `600 13px/1 ${FONT_ISI}`,
                  whiteSpace: "nowrap",
                }}
              >
                Tugaskan {kelasTanpaBk[0].nama}
              </ButtonBase>
            )}
          </Box>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "360px minmax(0, 1fr)" },
            gap: "24px",
            alignItems: "start",
          }}
        >
          <DaftarAnggota
            anggota={anggotaTampil}
            isLoading={isLoading}
            cari={cari}
            onCari={setCari}
            status={status}
            onStatus={setStatus}
            bolehKelola={bolehKelola}
            bkSaya={konteks?.id}
            onAturKelas={(a) => setForm(a)}
            onToggleAktif={(a) =>
              a.aktif ? setKonfirmasi(a) : aktifMutation.mutate({ id: a.id, aktif: true })
            }
          />

          <PetaKelas
            kelas={kelas}
            anggota={data?.list || []}
            isLoading={kelasLoading || isLoading}
            bolehKelola={bolehKelola}
            sedangSimpan={pindahMutation.isPending}
            sorot={sorot}
            onPilihBk={(k, keId) => {
              setSorot(null);
              if ((k.bk?.id || "") === keId) return;
              pindahMutation.mutate({ kelasId: k.id, dariId: k.bk?.id || null, keId: keId || null });
            }}
          />
        </Box>
      </Box>

      {form !== undefined && (
        <TimBkFormDialog
          key={form?.id || "tambah"}
          anggota={form}
          onClose={() => setForm(undefined)}
          onSuccess={(msg) => {
            setForm(undefined);
            segarkan();
            tampilkanSukses(msg);
          }}
        />
      )}

      <Dialog open={Boolean(konfirmasi)} onClose={() => setKonfirmasi(null)} fullWidth maxWidth="xs">
        <DialogContent>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Nonaktifkan {konfirmasi?.pegawai?.nama}?
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Akun BK ini kehilangan akses ke seluruh data murid binaannya. Kelas tanggung jawabnya
            menjadi kosong sampai ditugaskan ke guru BK lain.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setKonfirmasi(null)}>Batal</Button>
          <Button
            variant="contained"
            color="error"
            disabled={aktifMutation.isPending}
            onClick={() => aktifMutation.mutate({ id: konfirmasi.id, aktif: false })}
          >
            Nonaktifkan
          </Button>
        </DialogActions>
      </Dialog>
    </PageContainer>
  );
};

export default TimBkList;
