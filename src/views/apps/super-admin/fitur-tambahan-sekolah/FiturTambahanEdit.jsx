import { useState, useMemo, useEffect, useLayoutEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  CircularProgress,
} from "@mui/material";
import axiosInstance from "src/utils/axiosInstance";
import PageContainer from "src/components/container/PageContainer";
import ParentCard from "src/components/shared/ParentCard";
import Alerts from "src/components/alerts/Alerts";
import { jagaMutasiSesi, rekamSesi } from "src/utils/cacheSesi";
import FiturSekolahEditForm from "src/apps/super-admin/fitur-tambahan-sekolah/edit/FiturSekolahEditForm";
import PengembalianSaldoTunai from "src/apps/super-admin/fitur-tambahan-sekolah/saldo-tunai/PengembalianSaldoTunai";
import RiwayatPengembalianTunai from "src/apps/super-admin/fitur-tambahan-sekolah/saldo-tunai/RiwayatPengembalianTunai";
import { bacaSaklarKantin } from "src/apps/super-admin/fitur-tambahan-sekolah/saldo-tunai/saldoTunai";
import {
  KALIMAT_DOMPET_DIBEKUKAN, KUNCI_FITUR_KANTIN, daftarNamaFitur, isiKonfirmasiNonaktif, kunciFiturDikenal, pesanFiturServer, pesanSekolahMandiri, rincianDampakKantin,
} from "src/apps/super-admin/fitur-tambahan-sekolah/teksFitur";

const fetchFiturSekolah = async (sekolahId) => {
  const response = await axiosInstance.get(`/api/v1/super-admin/fitur-tambahan/${sekolahId}`);
  return response.data; // { data, meta } — meta bisa TIDAK ADA kalau data kosong
};

const FiturTambahanEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [suksesMenetap, setSuksesMenetap] = useState(false);
  // Satu pewaktu per jenis pesan: pesan atau aksi baru membatalkan pewaktu lama supaya pesan baru tidak dihapus olehnya.
  const pewaktuSukses = useRef(null);
  const pewaktuGalat = useRef(null);
  // Ref, bukan state: jawaban permintaan yang tumpang tindih dapat memakai closure dari render lama.
  const adaPesanMenetap = useRef(false);

  const tampilkanSukses = (teks, menetap = false) => {
    // Jawaban sakelar lain yang tiba belakangan tidak menimpa pesan menetap; aksi baru mengosongkannya lebih dulu (teks "").
    if (teks && !menetap && adaPesanMenetap.current) return;
    adaPesanMenetap.current = menetap;
    clearTimeout(pewaktuSukses.current);
    setSuccess(teks);
    setSuksesMenetap(menetap);
    if (teks && !menetap) pewaktuSukses.current = setTimeout(() => setSuccess(""), 3000);
  };
  const tampilkanGalat = (teks) => {
    clearTimeout(pewaktuGalat.current);
    setError(teks);
    if (teks) pewaktuGalat.current = setTimeout(() => setError(""), 4000);
  };
  const [togglingKey, setTogglingKey] = useState(null);
  // Deaktivasi dua tahap: null = tidak ada dialog terbuka. Kalau backend
  // balas peringatan:true (preview dampak tanpa eksekusi), state ini diisi
  // dan dialog konfirmasi muncul. Baru kalau user konfirmasi, request kedua
  // dikirim dengan confirm:true.
  const [confirmDialog, setConfirmDialog] = useState(null);

  // sekolah_id integer, BUKAN uuid — beda dari siswa.id
  const safeId = useMemo(() => {
    const parsed = Number(id);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }, [id]);

  // Alamat dapat berpindah ke sekolah lain tanpa komponen dipasang ulang: dialog, sakelar berputar, dan pesan milik sekolah
  // sebelumnya dibuang pada render itu juga.
  const [sekolahTampil, setSekolahTampil] = useState(safeId);
  if (sekolahTampil !== safeId) {
    setSekolahTampil(safeId);
    setConfirmDialog(null);
    setTogglingKey(null);
    setSuccess("");
    setError("");
  }
  // Ref: callback mutasi yang tertinggal di render lama tetap membaca sekolah yang sedang dibuka.
  const sekolahKini = useRef(safeId);
  // Layout effect: berlaku sebelum jawaban apa pun sempat diproses sesudah render sekolah yang baru.
  useLayoutEffect(() => {
    sekolahKini.current = safeId;
  }, [safeId]);
  // Permintaan yang masih terbang per `sekolah:fitur`. Ref, bukan state: klik kedua dapat tiba sebelum render ulang.
  const terkirim = useRef(new Set());
  const lepasKunci = (variables) => (
    terkirim.current.delete(`${variables?.sekolahId ?? sekolahKini.current}:${variables?.fiturKey}`)
  );
  // Jawaban untuk sekolah atau sesi yang sudah ditinggalkan tidak boleh mengubah layar.
  const jawabanBasi = (variables) => (
    (variables?.sekolahId !== undefined && variables.sekolahId !== sekolahKini.current)
    || variables?.masihSah?.() === false
  );

  // Fallback dari data yang sudah ada di tangan waktu user klik "Kelola" di
  // list — dipakai kalau response getFiturSekolah kebetulan tidak membawa
  // meta (cabang eligibleKeys.length === 0 di backend tidak menyertakannya).
  const fallbackMeta = location.state?.nama
    ? {
        nama: location.state.nama,
        bentuk_pendidikan_kode: location.state?.bentuk_pendidikan?.kode || null,
      }
    : null;

  const { data, isLoading, isError, error: queryError } = useQuery({
    queryKey: ["fitur-sekolah", safeId],
    queryFn: () => fetchFiturSekolah(safeId),
    enabled: !!safeId,
  });

  // Redirect lewat effect — SEMUA hook di atas dan di bawah ini tetap
  // terpanggil setiap render, urutannya gak pernah berubah. Ini pola yang
  // sama persis dengan SiswaEdit.jsx.
  useEffect(() => {
    if (!safeId) {
      navigate("/dashboard/super-admin/fitur-tambahan");
    }
  }, [safeId, navigate]);

  const fiturList = data?.data || [];
  const meta = data?.meta || fallbackMeta;
  const kantin = fiturList.find((f) => f.fitur_key === KUNCI_FITUR_KANTIN);

  const toggleMutation = useMutation({
    // Penjaga mutasi bersama: tanpa antrean saat luring (PUT tidak terkirim sendiri ketika koneksi pulih), tanpa ulang
    // otomatis, dan tidak dikirim bila sesi berganti sebelum kirim. `onSuccess`/`onError` sengaja di luar penjaga: keduanya
    // selalu berjalan supaya kunci dilepas, lalu `jawabanBasi` menyaring sekolah dan sesi.
    ...jagaMutasiSesi({
      mutationFn: async ({ sekolahId, fiturKey, enabled, confirm, masihSah }) => {
        const response = await axiosInstance.put(
          `/api/v1/super-admin/fitur-tambahan/${sekolahId}/fitur/${fiturKey}`,
          { enabled, confirm },
          { sesiMasihSama: masihSah },
        );
        return response.data;
      },
    }),
    onSuccess: (response, variables) => {
      lepasKunci(variables);
      if (jawabanBasi(variables)) {
        // Perubahan di sekolah sebelumnya sudah tersimpan: hanya datanya yang ditandai usang. Jawaban sesi lama tidak
        // boleh menyentuh cache sama sekali.
        if (!response.peringatan && variables.masihSah?.() !== false) {
          queryClient.invalidateQueries({ queryKey: ["fitur-sekolah", variables.sekolahId] });
        }
        return;
      }

      // Deaktivasi tahap pertama — belum benar-benar dieksekusi backend,
      // cuma preview dampak. Buka dialog, jangan invalidate query (belum
      // ada yang berubah).
      if (response.peringatan) {
        setTogglingKey(null);
        setConfirmDialog({
          sekolahId: variables.sekolahId ?? safeId,
          masihSah: variables.masihSah,
          fiturKey: variables.fiturKey,
          rincianKantin: variables.fiturKey === KUNCI_FITUR_KANTIN ? rincianDampakKantin(response) : null,
          ...isiKonfirmasiNonaktif(variables.fiturKey, response.pesan, kunciFiturDikenal(fiturList)),
          jumlahJurusanAktif: response.jumlah_jurusan_aktif,
          jumlahKepalaJurusanAktif: response.jumlah_kepala_jurusan_aktif,
        });
        return;
      }

      setTogglingKey(null);
      setConfirmDialog(null);
      // `kurang` (presensi pegawai menyala sebelum lengkap): msg berisi langkah lanjutan, jadi tidak hilang sendiri.
      tampilkanSukses(
        pesanFiturServer(response.msg, "Fitur berhasil diperbarui", kunciFiturDikenal(fiturList, variables.fiturKey)),
        response.kurang?.length > 0,
      );
      queryClient.invalidateQueries({ queryKey: ["fitur-sekolah", variables.sekolahId ?? safeId] });
    },
    onError: (err, variables) => {
      lepasKunci(variables);
      if (jawabanBasi(variables)) return;
      setTogglingKey(null);
      const mandiri = pesanSekolahMandiri(err);
      if (mandiri) {
        // Tidak ada yang dapat dikonfirmasi lagi, dan pesannya tidak boleh tertutup dialog.
        setConfirmDialog(null);
        tampilkanGalat(mandiri);
        return;
      }
      const data = err?.response?.data;
      const dikenal = kunciFiturDikenal(fiturList, variables?.fiturKey, data?.missing_dependencies, data?.blocking_dependents);
      const parts = [
        pesanFiturServer(data?.msg, null, dikenal),
        data?.missing_dependencies?.length
          ? `Perlu aktif dulu: ${daftarNamaFitur(data.missing_dependencies)}`
          : null,
        data?.blocking_dependents?.length
          ? `Nonaktifkan dulu: ${daftarNamaFitur(data.blocking_dependents)}`
          : null,
      ].filter(Boolean);
      tampilkanGalat(parts.join(' | ') || "Terjadi kesalahan saat memperbarui fitur");
    },
  });

  // Aktivasi maupun deaktivasi sama-sama mulai dengan confirm:false —
  // backend yang menentukan apakah itu langsung dieksekusi (aktivasi) atau
  // baru preview dampak (deaktivasi). Tidak perlu percabangan di FE.
  const bersihkanPesan = () => {
    tampilkanSukses("");
    tampilkanGalat("");
  };

  const kirim = (variables) => {
    // Callback dari render sekolah sebelumnya tidak mengirim apa pun.
    if (variables.sekolahId !== sekolahKini.current) return;
    const kunci = `${variables.sekolahId}:${variables.fiturKey}`;
    if (terkirim.current.has(kunci)) return;
    terkirim.current.add(kunci);
    bersihkanPesan();
    setTogglingKey(variables.fiturKey);
    toggleMutation.mutate(variables);
  };

  const handleToggle = (fiturKey, nextEnabled) => {
    kirim({ sekolahId: safeId, fiturKey, enabled: nextEnabled, confirm: false, masihSah: rekamSesi() });
  };

  // Dialog hanya berlaku untuk sekolah yang pratinjaunya ia tampilkan.
  const dialog = confirmDialog?.sekolahId === safeId ? confirmDialog : null;

  const handleConfirmDeactivate = () => {
    if (!dialog) return;
    if (dialog.masihSah?.() === false) {
      setConfirmDialog(null);
      return;
    }
    kirim({
      sekolahId: dialog.sekolahId,
      fiturKey: dialog.fiturKey,
      enabled: false,
      confirm: true,
      masihSah: dialog.masihSah,
    });
  };

  // Escape dan klik latar mengikuti tombol "Batal": dialog tidak ditutup selagi menyimpan.
  const handleCancelDialog = () => {
    if (toggleMutation.isPending) return;
    setConfirmDialog(null);
  };

  const handleCancel = () => navigate("/dashboard/super-admin/fitur-tambahan");

  // Early return buat RENDER (bukan hook) — aman di sini karena semua hook
  // di atas sudah selesai dipanggil, urutannya tetap konsisten tiap render.
  if (!safeId) {
    return null;
  }

  const saklarKantin = bacaSaklarKantin(data?.data, Boolean(pesanSekolahMandiri(queryError)));

  return (
    <PageContainer title="Kelola Fitur Sekolah" description="Kelola Fitur Tambahan Sekolah">
      <ParentCard title="Kelola Fitur Tambahan">
        <Alerts
          error={error || (isError && (pesanSekolahMandiri(queryError) || queryError?.message))}
          success={success}
          durasiSukses={suksesMenetap ? 0 : undefined}
          onTutupSukses={suksesMenetap ? () => tampilkanSukses("") : undefined}
        />
        <FiturSekolahEditForm
          meta={meta}
          fiturList={fiturList}
          onToggle={handleToggle}
          togglingKey={togglingKey}
          handleCancel={handleCancel}
          isLoading={isLoading}
        />
      </ParentCard>

      <PengembalianSaldoTunai
        key={safeId}
        sekolahId={safeId}
        saklar={saklarKantin}
        versiSaklar={kantin?.updated_at}
      />
      {saklarKantin && <RiwayatPengembalianTunai key={`riwayat-${safeId}`} sekolahId={safeId} />}

      <Dialog open={Boolean(dialog)} onClose={handleCancelDialog} fullWidth maxWidth="sm">
        <DialogTitle>Konfirmasi Nonaktifkan Fitur</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            {dialog?.pesan}
          </DialogContentText>
          {dialog && dialog.tampilkanJurusan !== false && (
            <>
              <DialogContentText>
                Jurusan aktif terdampak: <strong>{dialog.jumlahJurusanAktif ?? 0}</strong>
              </DialogContentText>
              <DialogContentText>
                Kepala Jurusan ter-assign: <strong>{dialog.jumlahKepalaJurusanAktif ?? 0}</strong>
              </DialogContentText>
            </>
          )}
          {dialog?.rincianKantin && (
            <>
              {dialog.rincianKantin.map(({ kunci, label, nilai }) => (
                <DialogContentText key={kunci}>
                  {label}: <strong>{nilai}</strong>
                </DialogContentText>
              ))}
              <DialogContentText variant="body2" sx={{ mt: 1 }}>
                {KALIMAT_DOMPET_DIBEKUKAN}
              </DialogContentText>
            </>
          )}
          {dialog?.catatan && (
            <DialogContentText sx={{ mt: 2 }}>
              {dialog.catatan}
            </DialogContentText>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancelDialog} disabled={toggleMutation.isPending}>
            Batal
          </Button>
          <Button
            onClick={handleConfirmDeactivate}
            color="error"
            variant="contained"
            disabled={toggleMutation.isPending}
            startIcon={toggleMutation.isPending ? <CircularProgress size={16} color="inherit" /> : null}
          >
            Ya, Nonaktifkan
          </Button>
        </DialogActions>
      </Dialog>
    </PageContainer>
  );
};

export default FiturTambahanEdit;