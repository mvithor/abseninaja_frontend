// Halaman Tenggat: kalender, rincian tanggal, dan daftar semua tenggat. Tambah, ubah, dan hapus lewat dialog; rute
// deadline/tambah dan deadline/edit/:id membuka halaman yang sama dengan dialognya.
import { useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import DeadlinePerangkatAjarForm from "src/apps/waka-kurikulum/deadline/Add/DeadlinePerangkatAjarForm";
import DialogHapusTenggat from "src/apps/waka-kurikulum/deadline/DialogHapusTenggat";
import DeadlinePerangkatAjarEditForm from "src/apps/waka-kurikulum/deadline/Edit/DeadlinePerangkatAjarEditForm";
import PapanTenggat from "src/apps/waka-kurikulum/deadline/List/PapanTenggat";
import {
  jamTitik,
  lengkapiMinta,
  lengkapiUnggahan,
  mintaPerJenis,
  susunBaris,
  tglTampil,
  unggahanPerJenis,
} from "src/apps/waka-kurikulum/deadline/aturanTenggat.js";
import { opsiMintaBuka, opsiRingkasan } from "src/apps/waka-kurikulum/deadline/kueriTenggat";
import { useIngatkan } from "src/apps/waka-kurikulum/pengingat/useIngatkan";
import { GalatDialog } from "src/apps/waka-kurikulum/deadline/IsianTenggat";
import DialogWaka from "src/apps/waka-kurikulum/tampilan/DialogWaka";
import HalamanWaka from "src/apps/waka-kurikulum/tampilan/HalamanWaka";
import IkonWaka from "src/apps/waka-kurikulum/tampilan/IkonWaka";
import { BannerArsip, KeadaanGagal, KeadaanKosong, KeadaanMuat } from "src/apps/waka-kurikulum/tampilan/Keadaan";
import KepalaHalaman from "src/apps/waka-kurikulum/tampilan/KepalaHalaman";
import PemilihSemesterWaka from "src/apps/waka-kurikulum/tampilan/PemilihSemesterWaka";
import { useToast } from "src/apps/admin-sekolah/dasbor/umum/konteksToast";
import { pesanGalat, WAKA_API } from "src/components/perangkat-ajar/perangkatAjarConfig";
import { useJenisPerangkat } from "src/components/perangkat-ajar/useJenisPerangkat";
import { useSemesterTerpilih } from "src/components/perangkat-ajar/useSemesterTerpilih";
import { useSchoolTimezone } from "src/hooks/useSchoolTimezone";
import axiosInstance from "src/utils/axiosInstance";
import { hariIniSekolah, sekarangSekolah } from "src/utils/waktuSekolah";

const URL_HALAMAN = "/dashboard/waka-kurikulum";
const JEDA_KEMBALI_MS = 1500;

const fetchDeadlineList = async (semesterId) => {
  const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/deadline`, {
    params: { semester_ajaran_id: semesterId },
  });
  return Array.isArray(res.data?.data) ? res.data.data : [];
};

const fetchDeadlineById = async (id) => {
  const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/deadline/${id}`);
  return res.data?.data;
};

/** `dialogRute` = dialog yang dibuka oleh alamatnya (`{ mode: "tambah" }` atau `{ mode: "ubah", id }`). */
export const IsiTenggat = ({ dialogRute }) => {
  const toast = useToast();
  const navigate = useNavigate();
  const zona = useSchoolTimezone();
  const [dialog, setDialog] = useState(dialogRute ?? null);
  const jedaRef = useRef(null);
  useEffect(() => () => clearTimeout(jedaRef.current), []);

  const semester = useSemesterTerpilih(WAKA_API);
  const { options, semesterId, isArsip, setSemesterId } = semester;

  const jenis = useJenisPerangkat(WAKA_API);
  const daftar = useQuery({
    queryKey: ["waka-deadline-list", semesterId],
    queryFn: () => fetchDeadlineList(semesterId),
    enabled: !!semesterId,
    refetchOnWindowFocus: false,
  });
  const ringkasan = useQuery(opsiRingkasan(semesterId));
  const minta = useQuery(opsiMintaBuka(semesterId, !isArsip));

  const idRute = dialogRute?.mode === "ubah" ? dialogRute.id : null;
  const rinci = useQuery({
    queryKey: ["waka-deadline-detail", idRute],
    queryFn: () => fetchDeadlineById(idRute),
    enabled: !!idRute,
  });

  const hariIni = hariIniSekolah(zona);
  const deadlineList = useMemo(() => daftar.data ?? [], [daftar.data]);
  const baris = useMemo(
    () => susunBaris({ jenisList: jenis.data ?? [], deadlineList, hariIni, isArsip }),
    [jenis.data, deadlineList, hariIni, isArsip],
  );
  const unggahan = useMemo(
    () => lengkapiUnggahan(unggahanPerJenis(ringkasan.data), deadlineList),
    [ringkasan.data, deadlineList],
  );
  const mintaBuka = useMemo(
    () => (isArsip ? new Map() : lengkapiMinta(mintaPerJenis(minta.data), deadlineList)),
    [minta.data, isArsip, deadlineList],
  );
  const pengingat = useIngatkan(semesterId);

  // Tambah selalu ke semester yang bisa ditulis: alamat tambah bisa membawa semester arsip.
  const semesterTulis = isArsip ? options.find((s) => s.is_aktif) : options.find((s) => s.id === semesterId);

  const tutupDialog = () => {
    if (!dialogRute) {
      setDialog(null);
      return;
    }
    const tujuan = rinci.data?.semester_ajaran_id ?? semesterId;
    navigate(`${URL_HALAMAN}/deadline${tujuan ? `?semester=${tujuan}` : ""}`, { replace: true });
  };

  // Dari alamat dialog: beri waktu pemberitahuan terbaca sebelum kembali ke alamat daftar (halaman dipasang ulang).
  const selesai = (pesan) => {
    setDialog(null);
    toast(pesan);
    if (dialogRute) jedaRef.current = setTimeout(tutupDialog, JEDA_KEMBALI_MS);
  };

  const tersimpan = (judul) => ({ kode, tanggal, jam }) => {
    const singkat = baris.find((b) => b.kode === kode)?.singkat ?? "Tenggat";
    selesai({ judul, teks: `${singkat}: ${tglTampil(tanggal)}, ${jamTitik(jam)}.` });
  };

  const bukaTambah = (awal = {}) => setDialog({ mode: "tambah", ...awal });
  const bukaBukaKunci = () =>
    navigate(`${URL_HALAMAN}/perangkat-ajar/permintaan-buka-kunci?semester=${semesterId}`);

  const gagal = [daftar, jenis].find((q) => q.isError);
  // Luring: kueri ditahan tanpa galat, jangan terbaca sebagai "belum ada tenggat".
  const luring = [daftar, jenis].some((q) => q.fetchStatus === "paused" && !q.data);
  const siap = Boolean(semesterId && daftar.data && jenis.data);

  const isi = () => {
    if (semester.isError || semester.luring) {
      return <KeadaanGagal judul="Daftar semester belum bisa dimuat" onUlang={() => semester.refetch()} />;
    }
    if (gagal) {
      return (
        <KeadaanGagal
          judul="Tenggat belum bisa dimuat"
          pesan={pesanGalat(gagal.error, "Koneksi ke server terputus. Coba lagi beberapa saat.")}
          onUlang={() => [daftar, jenis].forEach((q) => q.isError && q.refetch())}
        />
      );
    }
    if (luring) return <KeadaanGagal judul="Tenggat belum bisa dimuat" />;
    if (!semester.isLoading && !semesterId) {
      return (
        <section className="kt">
          <KeadaanKosong ikon="cal" judul="Belum ada semester ajaran" />
        </section>
      );
    }
    if (!siap) return <KeadaanMuat teks="Memuat tenggat" baris={5} />;
    if (deadlineList.length === 0) {
      return (
        <section className="kt">
          <KeadaanKosong
            ikon="cal"
            judul="Belum ada tenggat di semester ini"
            teks="Tanpa tenggat, unggahan perangkat ajar tidak terkunci otomatis."
          >
            {!isArsip && (
              <button type="button" className="dabt utama" onClick={() => bukaTambah()}>
                <IkonWaka nama="tambah" s={16} w={2} />
                Tambah tenggat
              </button>
            )}
          </KeadaanKosong>
        </section>
      );
    }
    return (
      <PapanTenggat
        key={semesterId}
        baris={baris}
        hariIni={hariIni}
        bacaSaja={isArsip}
        unggahan={unggahan}
        minta={mintaBuka}
        pengingat={isArsip ? undefined : pengingat}
        onTambah={bukaTambah}
        onUbah={(deadline) => setDialog({ mode: "ubah", id: deadline.id })}
        onHapus={(deadline) => setDialog({ mode: "hapus", id: deadline.id })}
        onBukaKunci={bukaBukaKunci}
      />
    );
  };

  const isiDialog = () => {
    if (dialog?.mode === "tambah") {
      if (!semesterTulis) {
        // Hanya lewat alamat tambah (tombolnya tidak ada tanpa semester aktif): jangan diam tanpa dialog.
        if (semester.isLoading) return null;
        return (
          <DialogWaka buka garis lebar={560} onTutup={tutupDialog} kelas="wk-tg" judul="Tambah tenggat">
            <GalatDialog
              pesan={semester.isError || semester.luring
                ? "Daftar semester belum bisa dimuat. Periksa koneksi lalu coba lagi."
                : "Belum ada semester aktif yang bisa diberi tenggat."}
            />
          </DialogWaka>
        );
      }
      return (
        <DeadlinePerangkatAjarForm
          semester={semesterTulis}
          jenisAwal={dialog.jenis}
          tanggalAwal={dialog.tanggal}
          hariIni={hariIni}
          sekarang={sekarangSekolah(zona)}
          onTutup={tutupDialog}
          onSelesai={tersimpan("Tenggat ditambahkan")}
        />
      );
    }
    if (dialog?.mode === "ubah") {
      const dariAlamat = dialog.id === idRute;
      const tenggat = dariAlamat ? rinci.data : deadlineList.find((d) => d.id === dialog.id);
      let galatMuat = "";
      if (dariAlamat && rinci.isError) galatMuat = pesanGalat(rinci.error, "Tenggat belum bisa dimuat.");
      // Luring: kueri ditahan tanpa galat. Tenggatnya belum tentu tidak ada.
      else if (dariAlamat && rinci.fetchStatus === "paused" && !rinci.data) {
        galatMuat = "Koneksi ke server terputus. Coba lagi beberapa saat.";
      }
      return (
        <DeadlinePerangkatAjarEditForm
          key={tenggat?.id ?? "muat"}
          deadline={tenggat}
          isLoading={dariAlamat && rinci.isLoading}
          galatMuat={galatMuat}
          hariIni={hariIni}
          sekarang={sekarangSekolah(zona)}
          onTutup={tutupDialog}
          onSelesai={tersimpan("Tenggat diperbarui")}
        />
      );
    }
    const dihapus = dialog?.mode === "hapus" && deadlineList.find((d) => d.id === dialog.id);
    if (!dihapus) return null;
    const singkat = dihapus.jenis?.label_singkat || dihapus.jenis?.label;
    return (
      <DialogHapusTenggat
        deadline={dihapus}
        belum={unggahan.get(dihapus.jenis?.kode)?.belum}
        onTutup={tutupDialog}
        onSelesai={() => selesai({ judul: "Tenggat dihapus", teks: `${singkat} tidak terkunci otomatis lagi.` })}
        onGagal={(pesan) => {
          setDialog(null);
          toast({ judul: "Tenggat belum terhapus", teks: pesan, jenis: "galat" });
        }}
      />
    );
  };

  return (
    <>
      <KepalaHalaman judul="Tenggat Perangkat Ajar" sub={["Unggahan terkunci otomatis setelah tenggat lewat."]}>
        <PemilihSemesterWaka
          options={options}
          value={semesterId}
          onChange={setSemesterId}
          isLoading={semester.isLoading}
        />
        {!isArsip && semesterId && (
          <button type="button" className="dabt utama" onClick={() => bukaTambah()}>
            <IkonWaka nama="tambah" s={16} w={2} />
            Tambah tenggat
          </button>
        )}
      </KepalaHalaman>
      {isArsip && <BannerArsip onBukaArsip={() => navigate(`${URL_HALAMAN}/arsip?semester=${semesterId}`)} />}
      {isi()}
      {isiDialog()}
    </>
  );
};

IsiTenggat.propTypes = {
  dialogRute: PropTypes.shape({ mode: PropTypes.oneOf(["tambah", "ubah"]).isRequired, id: PropTypes.string }),
};

export const HalamanTenggat = ({ title, dialogRute }) => (
  <HalamanWaka judul={title} keterangan="Pengaturan Tenggat Pengumpulan Perangkat Ajar" kelas="wk-tenggat">
    <IsiTenggat dialogRute={dialogRute} />
  </HalamanWaka>
);

HalamanTenggat.propTypes = { title: PropTypes.string.isRequired, dialogRute: IsiTenggat.propTypes.dialogRute };

const DeadlinePerangkatAjarList = () => <HalamanTenggat title="Tenggat Perangkat Ajar" />;

export default DeadlinePerangkatAjarList;
