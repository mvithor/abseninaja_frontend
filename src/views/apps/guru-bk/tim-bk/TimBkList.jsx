import { useRef, useState } from "react";
import { Box, Skeleton } from "@mui/material";
import { IconAlertTriangle, IconPlus } from "@tabler/icons-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import DaftarAnggota from "src/apps/guru-bk/tim-bk/DaftarAnggota";
import DialogTim from "src/apps/guru-bk/tim-bk/DialogTim";
import PetaKelas from "src/apps/guru-bk/tim-bk/PetaKelas";
import TimBkFormDialog from "src/apps/guru-bk/tim-bk/TimBkFormDialog";
import TugaskanDialog from "src/apps/guru-bk/tim-bk/TugaskanDialog";
import { jumlahMurid, namaPendek, saringAnggota } from "src/apps/guru-bk/tim-bk/timUtil";
import { useToast } from "src/apps/admin-sekolah/dasbor/umum/konteksToast";
import { useKonteksBk } from "src/components/pemetaan-siswa/useKonteksBk";
import { BK_API } from "src/components/pemetaan-siswa/pemetaanConfig";
import { isKonflik, pesanGalat } from "src/components/perangkat-ajar/perangkatAjarConfig";
import BilahGalatBk from "src/apps/guru-bk/tampilan/BilahGalatBk";
import HalamanBk from "src/apps/guru-bk/tampilan/HalamanBk";
import KepalaHalamanBk from "src/apps/guru-bk/tampilan/KepalaHalamanBk";
import {
  FONT_ISI,
  KASAR_BK,
  PONSEL_BK,
  RADIUS,
  TUMPUK_BK,
  LACI_BK,
  campurWarna,
  useToken,
} from "src/apps/guru-bk/tampilan/tokenBk";
import { TombolGaris, TombolUtama } from "src/apps/guru-bk/tampilan/potonganBk";
import axiosInstance from "src/utils/axiosInstance";
import { jagaMutasiSesi, rekamSesi } from "src/utils/cacheSesi";

const KUNCI_SEGAR = ["bk-tim", "bk-referensi-kelas", "bk-pemetaan-ringkasan", "bk-pemetaan-siswa"];
const PESAN_PUTUS = "Sambungan ke data terputus. Perubahan yang sudah disimpan tetap aman.";

const fetchTim = async () => {
  const res = await axiosInstance.get(`${BK_API}/tim`);
  return {
    list: Array.isArray(res.data?.data) ? res.data.data : [],
    kelasTanpaBk: res.data?.meta?.kelas_tanpa_bk || [],
  };
};

const fetchKelas = async () =>
  (await axiosInstance.get(`${BK_API}/referensi/kelas`)).data?.data || [];

/** Pemberitahuan kelas tanpa guru BK (rancangan .tm-nt). */
const CatatanKelasKosong = ({ kelas, bolehKelola, onTugaskan }) => {
  const t = useToken();
  return (
    <Box
      role="status"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "16px",
        p: "16px 20px",
        borderRadius: `${RADIUS}px`,
        bgcolor: campurWarna(t.telat, t.kertas, 10),
        color: t.t9,
        "& > svg": { flex: "0 0 20px", color: t.telat },
        [PONSEL_BK]: { flexWrap: "wrap", gap: "12px", p: "14px 16px" },
      }}
    >
      <IconAlertTriangle size={20} stroke={1.8} aria-hidden="true" />
      <Box component="p" sx={{ m: 0, flex: 1, fontSize: 15, lineHeight: 1.7, [PONSEL_BK]: { flex: "1 1 calc(100% - 36px)", fontSize: 14 } }}>
        {kelas.length} kelas belum punya guru BK:{" "}
        {kelas.map((k, i) => (
          <span key={k.id}>
            {i > 0 ? ", " : ""}
            <Box component="b" sx={{ fontWeight: 600 }}>{k.nama}</Box>
            {k.jumlah_siswa != null ? ` (${k.jumlah_siswa} murid)` : ""}
          </span>
        ))}
        {bolehKelola ? ". Tugaskan lewat tombol Atur kelas atau tambah anggota baru." : "."}
      </Box>
      {bolehKelola && (
        <TombolGaris
          onClick={() => onTugaskan(kelas[0])}
          sx={{
            flex: "0 0 auto",
            minHeight: 40,
            px: "16px",
            fontSize: 15,
            [PONSEL_BK]: { width: "100%", minHeight: 40, px: "16px", fontSize: 14 },
            [KASAR_BK]: { minHeight: 44 },
          }}
        >
          Tugaskan {kelas[0].nama}
        </TombolGaris>
      )}
    </Box>
  );
};

/** Rangka memuat (rancangan .jr-sk). */
const RangkaTim = () => {
  const t = useToken();
  return (
    <Box
      aria-busy="true"
      aria-label="Memuat tim BK"
      sx={{ display: "flex", flexDirection: "column", gap: "12px", p: "20px", border: `1px solid ${t.garis}`, borderRadius: `${RADIUS}px`, bgcolor: t.kertas }}
    >
      <Skeleton variant="rounded" animation="wave" height={32} width="40%" sx={{ borderRadius: "8px" }} />
      {[1, 2, 3].map((i) => (
        <Skeleton key={i} variant="rounded" animation="wave" height={48} sx={{ borderRadius: "8px" }} />
      ))}
    </Box>
  );
};

/** Isi halaman; dipisah dari `HalamanBk` supaya toast-nya terjangkau. */
export const IsiTimBk = () => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [cari, setCari] = useState("");
  const [status, setStatus] = useState("semua");
  const [terpilihId, setTerpilihId] = useState(null);
  // form: undefined = tertutup, null = tambah anggota, objek = atur kelas anggota itu
  const [form, setForm] = useState(undefined);
  const [konfirmasi, setKonfirmasi] = useState(null);
  const [tugaskan, setTugaskan] = useState(null);

  const { data: konteks } = useKonteksBk();
  const bolehKelola = Boolean(konteks?.is_koordinator && konteks?.aktif);

  const tim = useQuery({ queryKey: ["bk-tim"], queryFn: fetchTim });
  const referensi = useQuery({ queryKey: ["bk-referensi-kelas"], queryFn: fetchKelas });
  const { data } = tim;
  const kelas = referensi.data || [];

  // Menahan kiriman kedua selama yang pertama masih menunggu; tombol nonaktif baru berlaku sesudah render.
  const sedangUbahStatus = useRef(false);
  const sedangPindah = useRef(false);

  const galat = (judul, err, bawaan) => toast({ judul, teks: pesanGalat(err, bawaan), jenis: "galat" });
  const segarkan = () => KUNCI_SEGAR.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));

  const aktifMutation = useMutation(jagaMutasiSesi({
    mutationFn: async ({ id, aktif }) =>
      (await axiosInstance.patch(`${BK_API}/tim/${id}`, { aktif }, { sesiMasihSama: rekamSesi() })).data,
    onSuccess: (res, { aktif, nama }) => {
      setKonfirmasi(null);
      segarkan();
      const dipegang = res?.data?.kelas || [];
      if (!aktif) toast({ judul: `${nama} dinonaktifkan`, teks: "Kelasnya perlu ditugaskan lagi." });
      else {
        toast({
          judul: `${nama} diaktifkan`,
          teks: dipegang.length
            ? `Memegang ${dipegang.length} kelas (${jumlahMurid(dipegang)} murid).`
            : "Tugaskan kelas lewat tombol Atur kelas.",
        });
      }
    },
    onError: (err) => {
      setKonfirmasi(null);
      if (isKonflik(err)) segarkan();
      galat("Status akun belum berubah", err, "Terjadi kesalahan saat mengubah status akun");
    },
    onSettled: () => { sedangUbahStatus.current = false; },
  }));

  // Menetapkan, memindahkan, atau melepas (ke null) kelas: SATU permintaan bersyarat yang hanya menyentuh
  // kelas itu; server menolak (409) bila pemegangnya sudah bukan `dariId`. `sesiMasihSama` menahan permintaan
  // bila sesi berganti, jagaMutasiSesi menahan efek jawabannya.
  const pindahMutation = useMutation(
    jagaMutasiSesi({
      mutationFn: async ({ kelasId, dariId, keId }) => {
        const badan = { kelas_id: kelasId, dari_anggota_id: dariId, ke_anggota_id: keId };
        const konfig = { sesiMasihSama: rekamSesi() };
        return (await axiosInstance.post(`${BK_API}/tim/pindah-kelas`, badan, konfig)).data;
      },
      onSuccess: (res, { dariId, keId }) => {
        setTugaskan(null);
        segarkan();
        const judul = !keId ? "Kelas dilepas" : dariId ? "Kelas dipindahkan" : "Kelas ditugaskan";
        toast({ judul, teks: res?.msg || "Tanggung jawab kelas diperbarui" });
      },
      onError: (err) => {
        setTugaskan(null);
        segarkan();
        galat("Kelas belum berubah", err, "Gagal memindahkan tanggung jawab kelas");
      },
      onSettled: () => { sedangPindah.current = false; },
    }),
  );

  const ubahStatus = (isi) => {
    if (sedangUbahStatus.current) return;
    sedangUbahStatus.current = true;
    aktifMutation.mutate(isi);
  };
  const pindahKelas = (isi) => {
    if (sedangPindah.current) return;
    sedangPindah.current = true;
    pindahMutation.mutate(isi);
  };

  const semua = data?.list || [];
  const anggotaTampil = saringAnggota(semua, cari, status);
  // Anggota yang tersaring keluar dari daftar tidak lagi menyaring peta kelas.
  const terpilih = anggotaTampil.find((a) => a.id === terpilihId) || null;
  const kelasTanpaBk = data?.kelasTanpaBk || [];

  const aturUlang = () => {
    setCari("");
    setStatus("semua");
    setTerpilihId(null);
  };
  const cobaLagi = () => {
    tim.refetch();
    referensi.refetch();
  };
  const toggleAktif = (a) =>
    a.aktif
      ? setKonfirmasi(a)
      : ubahStatus({ id: a.id, aktif: true, nama: namaPendek(a.pegawai?.nama) });
  const ubahBk = (k, keId) => {
    if ((k.bk?.id || "") === keId) return;
    pindahKelas({ kelasId: k.id, dariId: k.bk?.id || null, keId: keId || null });
  };

  const memuat = tim.isLoading || referensi.isLoading;
  const kelasDilepas = konfirmasi?.kelas || [];

  let isi;
  if (memuat) isi = <RangkaTim />;
  else {
    isi = (
      <>
        {tim.isError && (
          <BilahGalatBk judul="Tim BK belum bisa dimuat" onCobaLagi={cobaLagi} sibuk={tim.isFetching}>
            {tim.error?.response?.data?.msg || PESAN_PUTUS}
          </BilahGalatBk>
        )}
        {data && (
          <>
            {kelasTanpaBk.length > 0 && semua.length > 0 && (
              <CatatanKelasKosong kelas={kelasTanpaBk} bolehKelola={bolehKelola} onTugaskan={setTugaskan} />
            )}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "380px minmax(0, 1fr)",
                gap: "24px",
                alignItems: "start",
                [LACI_BK]: { gridTemplateColumns: "320px minmax(0, 1fr)" },
                [TUMPUK_BK]: { gridTemplateColumns: "minmax(0, 1fr)" },
                [PONSEL_BK]: { gap: "16px" },
              }}
            >
              <DaftarAnggota
                anggota={anggotaTampil}
                total={semua.length}
                cari={cari}
                onCari={setCari}
                status={status}
                onStatus={setStatus}
                onAturUlang={aturUlang}
                terpilihId={terpilih?.id}
                onPilih={(id) => setTerpilihId(terpilih?.id === id ? null : id)}
                bkSaya={konteks?.id}
                bolehKelola={bolehKelola}
                onTambah={() => setForm(null)}
              />
              <PetaKelas
                kelas={kelas}
                anggota={semua}
                terpilih={terpilih}
                bolehKelola={bolehKelola}
                sedangSimpan={pindahMutation.isPending}
                sedangUbahStatus={aktifMutation.isPending}
                galat={referensi.isError && !referensi.data ? referensi.error?.response?.data?.msg || PESAN_PUTUS : ""}
                sedangMuatUlang={referensi.isFetching}
                onCobaLagi={cobaLagi}
                onPilihBk={ubahBk}
                onTampilkanSemua={() => setTerpilihId(null)}
                onToggleAktif={toggleAktif}
                onAturKelas={setForm}
              />
            </Box>
          </>
        )}
      </>
    );
  }

  return (
    <Box sx={{ minWidth: 0, pb: "8px", fontFamily: FONT_ISI }}>
      <Box sx={{ mb: "28px", [PONSEL_BK]: { mb: "20px", "& > div": { gap: "12px" } } }}>
        <KepalaHalamanBk judul="Tim BK" sub="Anggota tim dan kelas yang menjadi tanggung jawab masing-masing">
          {bolehKelola && (
            <TombolUtama icon={IconPlus} onClick={() => setForm(null)}>
              Tambah Anggota
            </TombolUtama>
          )}
        </KepalaHalamanBk>
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", gap: "24px" }}>{isi}</Box>

      {form !== undefined && (
        <TimBkFormDialog
          key={form?.id || "tambah"}
          anggota={form}
          onClose={() => setForm(undefined)}
          onSuccess={(pesan) => {
            setForm(undefined);
            segarkan();
            toast(pesan);
          }}
        />
      )}

      {tugaskan && (
        <TugaskanDialog
          key={tugaskan.id}
          kelas={tugaskan}
          anggota={semua}
          sibuk={pindahMutation.isPending}
          onClose={() => setTugaskan(null)}
          onTugaskan={(keId) => pindahKelas({ kelasId: tugaskan.id, dariId: null, keId })}
        />
      )}

      {konfirmasi && (
        <DialogTim
          judul={`Nonaktifkan ${namaPendek(konfirmasi.pegawai?.nama)}?`}
          keterangan="Akses portal Guru BK dicabut."
          labelUtama="Nonaktifkan"
          lebar={480}
          sibuk={aktifMutation.isPending}
          onClose={() => setKonfirmasi(null)}
          onUtama={() =>
            ubahStatus({ id: konfirmasi.id, aktif: false, nama: namaPendek(konfirmasi.pegawai?.nama) })
          }
        >
          <Box component="p" sx={{ m: 0, fontSize: 14, lineHeight: 1.75, opacity: 0.9 }}>
            {/* Server menyimpan kelas anggota nonaktif: kelasnya tampil tanpa guru BK, bukan dihapus. */}
            {kelasDilepas.length > 0 &&
              `${kelasDilepas.length} kelas (${jumlahMurid(kelasDilepas)} murid) belum punya guru BK sampai ditugaskan ke guru BK lain atau akun ini diaktifkan lagi. `}
            Catatan penanganan yang sudah ditulis tetap tersimpan. Akun bisa diaktifkan lagi kapan saja.
          </Box>
        </DialogTim>
      )}
    </Box>
  );
};

const TimBkList = () => (
  <HalamanBk judulPeramban="Tim BK" keterangan="Anggota Tim BK dan tanggung jawab kelas">
    <IsiTimBk />
  </HalamanBk>
);

export default TimBkList;
