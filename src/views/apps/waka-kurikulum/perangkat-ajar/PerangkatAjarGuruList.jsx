import { useCallback, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import HalamanWaka from "src/apps/waka-kurikulum/tampilan/HalamanWaka";
import KepalaHalaman from "src/apps/waka-kurikulum/tampilan/KepalaHalaman";
import PemilihSemesterWaka from "src/apps/waka-kurikulum/tampilan/PemilihSemesterWaka";
import IkonWaka from "src/apps/waka-kurikulum/tampilan/IkonWaka";
import { KolomCari } from "src/apps/waka-kurikulum/tampilan/Alat";
import {
  BannerArsip,
  KartuTanpaPenugasan,
  KeadaanGagal,
  KeadaanKosong,
} from "src/apps/waka-kurikulum/tampilan/Keadaan";
import KartuGuru from "src/apps/waka-kurikulum/perangkat-ajar/List/KartuGuru";
import RangkaHalaman from "src/apps/waka-kurikulum/perangkat-ajar/List/RangkaHalaman";
import {
  saringanDariStatus,
  saringGuru,
  SARINGAN,
  siapkanGuru,
  URUTAN,
} from "src/apps/waka-kurikulum/perangkat-ajar/List/daftarGuru";
import { labelSemester, useSemesterTerpilih } from "src/components/perangkat-ajar/useSemesterTerpilih";
import { useJenisPerangkat } from "src/components/perangkat-ajar/useJenisPerangkat";
import { isIdAngka, pesanGalat, WAKA_API } from "src/components/perangkat-ajar/perangkatAjarConfig";
import Dropdown from "src/apps/admin-sekolah/dasbor/umum/Dropdown";
import { PONSEL } from "src/apps/admin-sekolah/dasbor/umum/layar";
import axiosInstance from "src/utils/axiosInstance";
import "src/apps/waka-kurikulum/perangkat-ajar/List/daftarGuru.css";

const gayaUrut = (t) => ({ "&:hover": { background: t.admin.warna.kertas }, [PONSEL]: { minHeight: 44 } });

// Seluruh guru diambil sekali (tanpa `limit`): saringan, hitungan, dan urutan dikerjakan di sini.
const fetchPerangkatAjarGuru = async (semesterId) => {
  const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/guru`, {
    params: { semester_ajaran_id: semesterId },
  });
  return Array.isArray(res.data?.data) ? res.data.data : [];
};

const PerangkatAjarGuruList = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [cari, setCari] = useState("");
  const statusAlamat = searchParams.get("status");
  const [saringan, setSaringan] = useState(() => saringanDariStatus(statusAlamat));
  // Alamat berganti saat halaman sudah terpasang (mis. dari menu atau tombol kembali): saringan ikut.
  const [statusTerpasang, setStatusTerpasang] = useState(statusAlamat);
  if (statusTerpasang !== statusAlamat) {
    setStatusTerpasang(statusAlamat);
    setSaringan(saringanDariStatus(statusAlamat));
  }
  const [urutan, setUrutan] = useState("rendah");
  const kodeJenis = searchParams.get("jenis") || "";

  const {
    options: semesterOptions,
    semesterId,
    semesterTerpilih,
    isArsip,
    setSemesterId,
    isLoading: isSemesterLoading,
    isError: isSemesterError,
    luring: semesterLuring,
    refetch: muatSemester,
  } = useSemesterTerpilih(WAKA_API);
  const { data: jenisList = [] } = useJenisPerangkat(WAKA_API);

  const { data, isLoading, isError, error, refetch, fetchStatus } = useQuery({
    queryKey: ["waka-perangkat-guru-list", { semesterId }],
    queryFn: () => fetchPerangkatAjarGuru(semesterId),
    enabled: !!semesterId,
    refetchOnWindowFocus: false,
  });
  // Luring: kueri ditahan tanpa galat, jangan terbaca sebagai "belum ada penugasan".
  const luring = fetchStatus === "paused" && !data;

  const semua = useMemo(() => (data || []).map(siapkanGuru), [data]);
  const petaJenis = useMemo(() => new Map(jenisList.map((j) => [j.kode, j])), [jenisList]);
  const tampil = useMemo(
    () => saringGuru(semua, { q: cari, saringan, urutan, jenis: kodeJenis }),
    [semua, cari, saringan, urutan, kodeJenis],
  );
  const hitungan = useMemo(
    () => Object.fromEntries(SARINGAN.map((s) => [s.nilai, semua.filter(s.cocok).length])),
    [semua],
  );
  const jumlahDokumen = semua.reduce((n, g) => n + g.r.total, 0);
  const jumlahAda = semua.reduce((n, g) => n + g.r.ada, 0);
  const jumlahPenugasan = semua.reduce((n, g) => n + g.penugasan.length, 0);

  const bukaDetail = useCallback(
    (guruId) => {
      if (!isIdAngka(guruId)) return;
      const query = semesterId ? `?semester=${semesterId}` : "";
      navigate(`/dashboard/waka-kurikulum/perangkat-ajar/guru/${guruId}${query}`);
    },
    [navigate, semesterId],
  );

  const hapusJenis = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("jenis");
        return next;
      },
      { replace: true },
    );
  };

  const hapusSaringan = () => {
    setCari("");
    setSaringan("semua");
    if (kodeJenis) hapusJenis();
  };

  const semesterLabel = semesterTerpilih ? labelSemester(semesterTerpilih) : "";

  const isi = () => {
    if (isSemesterLoading || isLoading) return <RangkaHalaman teks="Memuat daftar guru" />;
    if (!semesterId) {
      if (isSemesterError || semesterLuring) {
        return <KeadaanGagal judul="Daftar semester belum bisa dimuat" onUlang={() => muatSemester()} />;
      }
      return (
        <section className="kt">
          <KeadaanKosong judul="Belum ada semester ajaran" ikon="buku" />
        </section>
      );
    }
    if ((isError || luring) && !data) {
      return (
        <KeadaanGagal
          judul="Ringkasan perangkat ajar belum bisa dimuat"
          pesan={pesanGalat(error, undefined)}
          onUlang={() => refetch()}
        />
      );
    }
    return (
      <>
        {isArsip && (
          <BannerArsip onBukaArsip={() => navigate(`/dashboard/waka-kurikulum/arsip?semester=${semesterId}`)} />
        )}
        {isError && (
          <KeadaanGagal judul="Daftar guru belum diperbarui" pesan={pesanGalat(error, undefined)} onUlang={() => refetch()} />
        )}
        {semua.length === 0 ? (
          <KartuTanpaPenugasan />
        ) : (
          <section className="kt wdg" aria-labelledby="wq-judul">
            <div className="kpkartu">
              <div>
                <h2 id="wq-judul">Kelengkapan per guru</h2>
                <p>
                  {jumlahAda} dari {jumlahDokumen} dokumen sudah diunggah. Ketuk nama guru untuk melihat rinciannya.
                </p>
              </div>
            </div>
            <div className="walat">
              <KolomCari nilai={cari} onUbah={setCari} petunjuk="Cari nama guru, NIP, atau mapel" label="Cari guru" />
              <div className="wurut">
                <Dropdown
                  id="waka-urut"
                  label="Urutkan daftar"
                  teks={URUTAN.find((o) => o.nilai === urutan)?.label}
                  opsi={URUTAN.map((o) => ({ nilai: o.nilai, teks: o.label, dipilih: o.nilai === urutan }))}
                  onPilih={setUrutan}
                  abaikanPilihUlang
                  sxTombol={gayaUrut}
                  tinggiOpsi={44}
                />
              </div>
            </div>
            <div className="wchips" role="group" aria-label="Saring guru">
              {SARINGAN.map((s) => (
                <button
                  type="button"
                  key={s.nilai}
                  className="wchip"
                  aria-pressed={saringan === s.nilai}
                  onClick={() => setSaringan(s.nilai)}
                >
                  {s.label}
                  <span>{hitungan[s.nilai]}</span>
                </button>
              ))}
              {kodeJenis && (
                <button
                  type="button"
                  className="wchip aktif"
                  onClick={hapusJenis}
                  aria-label={`Hapus saringan jenis ${petaJenis.get(kodeJenis)?.label || kodeJenis}`}
                >
                  Jenis: {petaJenis.get(kodeJenis)?.label_singkat || petaJenis.get(kodeJenis)?.label || kodeJenis}
                  <IkonWaka nama="x" s={14} w={2} />
                </button>
              )}
            </div>
            <div id="wlist">
              {tampil.length === 0 ? (
                <KeadaanKosong
                  judul="Tidak ada guru yang cocok"
                  teks="Coba kata kunci lain, atau hapus saringan supaya semua guru tampil lagi."
                  ikon="cari"
                >
                  <button type="button" className="dabt lunak" onClick={hapusSaringan}>Hapus saringan</button>
                </KeadaanKosong>
              ) : (
                <>
                  <ul className="wgrid">
                    {tampil.map((guru) => (
                      <KartuGuru
                        key={guru.id}
                        guru={guru}
                        petaJenis={petaJenis}
                        bisaValidasi={!isArsip}
                        onBuka={bukaDetail}
                      />
                    ))}
                  </ul>
                  <p className="wjml">Menampilkan {tampil.length} dari {semua.length} guru</p>
                </>
              )}
            </div>
          </section>
        )}
      </>
    );
  };

  return (
    <HalamanWaka judul="Perangkat Ajar Guru" keterangan="Monitoring Perangkat Ajar Guru" kelas="wk-guru">
      <KepalaHalaman
        judul="Daftar Guru dan Perangkat Ajar"
        sub={[
          data && `${semua.length} guru`,
          data && `${jumlahPenugasan} penugasan`,
          semesterLabel && `Semester ${semesterLabel}`,
        ]}
      >
        <PemilihSemesterWaka
          options={semesterOptions}
          value={semesterId}
          onChange={setSemesterId}
          isLoading={isSemesterLoading}
        />
      </KepalaHalaman>
      {isi()}
    </HalamanWaka>
  );
};

export default PerangkatAjarGuruList;
