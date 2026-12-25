// Laporan Kalender portal guru: susunan sama dengan layar kepala sekolah (komponennya dipakai ulang), HANYA rute /api/v1/guru.
// Pekan efektif seluruh sekolah, realisasi hanya jam mengajar guru ini, kehadiran hanya kelas wali (kelas_wali null: bagian
// kehadiran tidak ada). Rincian diminta saat lapisan atau tab-nya dibuka, murid per halaman. Halaman lama tetap dipakai bila
// server belum punya rute kalender-harian, atau guru tidak berhak atas kalender (wali kelas tanpa jadwal mengajar).
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import axiosInstance from 'src/utils/axiosInstance';
import HalamanLaporanKalender from 'src/apps/agenda-akademik/HalamanLaporanKalender';
import {
  OPSI_KUERI_LAPORAN_KALENDER, PER_HALAMAN_MURID, kunciKehadiran, kunciPekan, kunciRealisasi, kunciTingkatLaporan, ambilDaftarTingkat,
} from 'src/apps/agenda-akademik/apiLaporanKalender';
import { PESAN_ARSIP } from 'src/apps/agenda-akademik/aturanLaporanKalender';
import {
  ambilDaftarSemesterGuru, ambilKalenderGuru, ambilKehadiranWali, ambilPekanGuru, ambilRealisasiGuru, kunciKalenderGuru, kunciSemesterGuru,
} from 'src/apps/guru-sekolah/laporan/apiLaporanGuru';
import {
  RENTANG_KOSONG, adalahRincianWali, catatanPenggunaan, kalenderKosongGuru, lapisanGuru, rincianGuru, susunBarisKelasWali, susunBarisMuridWali, susunTileGuru,
} from 'src/apps/guru-sekolah/laporan/aturanLaporanGuru';
import KosongKalender from 'src/apps/guru-sekolah/laporan/KosongKalender';
import SaringRentang from 'src/apps/guru-sekolah/laporan/SaringRentang';
import {
  adalahKalenderBelumDiatur, catatanPeringatan, rincianBawaan, susunBarisBulan, susunBarisGuru, susunBarisPekan, susunKolomPekan, susunPola,
} from 'src/apps/kepala-sekolah/aturanLaporanKalender';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/laporan/lk.css';
import CatatanKalender from 'src/apps/kepala-sekolah/laporan/kalender/CatatanKalender';
import KartuKalender from 'src/apps/kepala-sekolah/laporan/kalender/KartuKalender';
import KontrolKalender from 'src/apps/kepala-sekolah/laporan/kalender/KontrolKalender';
import RincianKalender from 'src/apps/kepala-sekolah/laporan/kalender/RincianKalender';
import {
  pesanSaatMenunggu,
  gulirKe, sumberDari, susunKartuGalat, susunKosong, susunRangka,
} from 'src/apps/kepala-sekolah/laporan/kalender/bagianHalaman';
import IkonLaporan from 'src/apps/kepala-sekolah/laporan/IkonLaporan';
import { CAKUPAN } from 'src/apps/kepala-sekolah/tenggat';
import useSisaTenggat from 'src/apps/kepala-sekolah/useSisaTenggat';
import { usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';

const JUDUL = 'Laporan Kalender';
const OPSI = OPSI_KUERI_LAPORAN_KALENDER;
const PERAN = 'guru';
/** Jawaban yang membuat halaman lama dipakai: rute belum terpasang, atau kalender ditolak untuk akun ini. */
const JENIS_HALAMAN_LAMA = Object.freeze(['belum_tersedia', 'akses_ditolak']);
const JENIS_BUKAN_WALI = Object.freeze(['bukan_wali', 'akses_ditolak']);
const MURID_AWAL = Object.freeze({ baris: [], total: 0 });

const perluDiberitahu = (kueri) => kueri.isError && !kueri.data && kueri.error?.info?.jenis !== 'akses_ditolak';

const susunPeringatanDaftar = (teks, kueri) => (
  <div className="lk-nt w" role="alert">
    <IkonLaporan nama="alr" s={18} w={1.9} />
    <span>{teks}</span>
    <button type="button" className="bt" onClick={() => kueri.refetch()}>Coba lagi</button>
  </div>
);

export const LaporanKalenderPage = () => {
  // Hook ini hanya membaca akun dan zona sekolah dari sesi; tidak memanggil jaringan.
  const { userId, hariIni: hariIniPengguna } = usePenggunaKepsek();
  const [semesterId, setSemesterId] = useState(null);
  const [tingkatId, setTingkatId] = useState(null);
  const [lapisan, setLapisan] = useState('efektif');
  const [tampilan, setTampilan] = useState('kal');
  const [tab, setTab] = useState(rincianBawaan('efektif'));
  const [terpilih, setTerpilih] = useState('');
  const [halaman, setHalaman] = useState(1);
  // Murid dari halaman sebelumnya disimpan di sini, supaya tidak hilang saat cache halaman lama dibuang.
  const [terkumpul, setTerkumpul] = useState(MURID_AWAL);
  const [rentang, setRentang] = useState(RENTANG_KOSONG);

  const pilihan = { semesterId, tingkatId };
  const aktifUser = Boolean(userId);

  const semesterKueri = useQuery({
    queryKey: kunciSemesterGuru(userId), queryFn: ({ signal }) => ambilDaftarSemesterGuru(axiosInstance, signal), enabled: aktifUser, ...OPSI,
  });
  const tingkatKueri = useQuery({
    queryKey: kunciTingkatLaporan(userId, PERAN), queryFn: ({ signal }) => ambilDaftarTingkat(axiosInstance, PERAN, signal), enabled: aktifUser, ...OPSI,
  });
  const kalenderKueri = useQuery({
    queryKey: kunciKalenderGuru(userId, pilihan), queryFn: ({ signal }) => ambilKalenderGuru(axiosInstance, pilihan, signal), enabled: aktifUser, ...OPSI,
  });
  const pekanKueri = useQuery({
    queryKey: kunciPekan(userId, PERAN, pilihan), queryFn: ({ signal }) => ambilPekanGuru(axiosInstance, pilihan, signal), enabled: aktifUser, ...OPSI,
  });

  const kalender = kalenderKueri.data ?? null;
  const pekanBadan = pekanKueri.data ?? null;
  const kelasWali = kalender?.kelasWali ?? null;

  const perluKelas = lapisan === 'hadir' || adalahRincianWali(tab);
  // Rute kehadiran wali tidak disaring tingkat.
  const paramKelas = { semesterId, rincian: 'kelas' };
  const kelasKueri = useQuery({
    queryKey: kunciKehadiran(userId, PERAN, paramKelas),
    queryFn: ({ signal }) => ambilKehadiranWali(axiosInstance, paramKelas, signal),
    enabled: aktifUser && Boolean(kelasWali) && perluKelas,
    ...OPSI,
  });
  const paramMurid = { semesterId, rincian: 'murid', halaman };
  const muridKueri = useQuery({
    queryKey: kunciKehadiran(userId, PERAN, paramMurid),
    queryFn: ({ signal }) => ambilKehadiranWali(axiosInstance, paramMurid, signal),
    enabled: aktifUser && Boolean(kelasWali) && tab === 'murid',
    ...OPSI,
  });

  // Server yang memutuskan: 403 dari rute kehadiran juga berarti bagian kehadiran disembunyikan, bukan galat.
  const ditolakWali = [kelasKueri, muridKueri].some((k) => k.isError && JENIS_BUKAN_WALI.includes(k.error?.info?.jenis));
  const wali = ditolakWali ? null : kelasWali;
  const lapisanAktif = !wali && lapisan === 'hadir' ? 'efektif' : lapisan;
  const tabAktif = !wali && adalahRincianWali(tab) ? 'bulan' : tab;

  const perluGuru = lapisanAktif === 'meng' || tabAktif === 'meng';
  const guruKueri = useQuery({
    queryKey: kunciRealisasi(userId, PERAN, pilihan),
    queryFn: ({ signal }) => ambilRealisasiGuru(axiosInstance, pilihan, signal),
    enabled: aktifUser && perluGuru,
    ...OPSI,
  });
  const adaRentang = Boolean(rentang.dari);
  const paramRentang = { ...pilihan, dari: rentang.dari || null, sampai: rentang.sampai || null };
  const rentangKueri = useQuery({
    queryKey: kunciRealisasi(userId, PERAN, paramRentang),
    queryFn: ({ signal }) => ambilRealisasiGuru(axiosInstance, paramRentang, signal),
    enabled: aktifUser && perluGuru && adaRentang,
    ...OPSI,
  });

  const sisa = useSisaTenggat(CAKUPAN.laporanKalender);
  const tertahan = sisa > 0;

  const halamanLama = [kalenderKueri, pekanKueri].some((k) => k.isError && !k.data && JENIS_HALAMAN_LAMA.includes(k.error?.info?.jenis));
  if (halamanLama) return <HalamanLaporanKalender peran="guru" />;

  const kelompok = semesterKueri.data ?? [];
  const semuaSemester = kelompok.flatMap((g) => g.semester);
  const idEfektif = semesterId ?? kalender?.semester.id ?? null;
  const semester = semuaSemester.find((s) => s.id === idEfektif) ?? semuaSemester.find((s) => s.aktif) ?? null;
  const daftarTingkat = tingkatKueri.data ?? [];
  const namaTingkat = daftarTingkat.find((t) => t.id === tingkatId)?.nama ?? null;
  const hariIni = kalender?.hariIni ?? hariIniPengguna ?? null;

  const kolom = kalender && pekanBadan ? susunKolomPekan(pekanBadan, kalender) : [];
  // Kosong karena hari ini menunggu jam pulang bukan "belum ada data": kalender tetap tampil dengan keterangannya.
  const tanpaData = Boolean(kalender) && ((lapisanAktif === 'hadir' && !kalender.hariIniMenunggu && !kalender.hari.some((h) => h.kehadiran))
    || (lapisanAktif === 'meng' && !kalender.hari.some((h) => h.realisasi)));
  const kosong = kalenderKosongGuru(lapisanAktif, tingkatId, wali);
  // Keterangan hanya saat angka kehadiran terlihat.
  const menunggu = Boolean(wali) && perluKelas
    && [kelasKueri.data?.hari_ini_menunggu, muridKueri.data?.hari_ini_menunggu, kalender?.hariIniMenunggu].includes(true);

  const kueriTile = { efektif: pekanKueri, hadir: kelasKueri, meng: guruKueri }[lapisanAktif];
  const sumberTile = sumberDari(kueriTile, { tertahan, sisa, aktif: true });
  const tile = {
    daftar: kueriTile.data ? susunTileGuru(lapisanAktif, { pekan: pekanBadan, kehadiran: kelasKueri.data, realisasi: guruKueri.data }, wali) : [],
    memuat: sumberTile.memuat,
    galat: sumberTile.galat,
    onUlang: sumberTile.onUlang,
    ulangDikunci: sumberTile.ulangDikunci,
  };

  // Tanpa angka ditentukan jawaban rute itu sendiri (total null), bukan oleh kalender yang tersaring tingkat.
  const tanpaAngka = (kueri) => Boolean(kueri.data) && kueri.data.total === null;

  const halamanIni = muridKueri.data?.murid ?? null;
  const barisMurid = susunBarisMuridWali([...terkumpul.baris, ...(halamanIni?.data ?? [])]);
  const totalMurid = halamanIni?.total_data ?? terkumpul.total;
  const murid = {
    ...sumberDari(muridKueri, { tertahan, sisa, aktif: tabAktif === 'murid' }),
    memuat: muridKueri.isLoading && barisMurid.length === 0,
    tanpaData: tanpaAngka(muridKueri),
    ...pesanSaatMenunggu(muridKueri),
    baris: barisMurid,
    total: totalMurid,
    adaLagi: halaman * PER_HALAMAN_MURID < totalMurid,
    memuatLagi: muridKueri.isFetching && barisMurid.length > 0,
    onLagi: () => {
      if (!halamanIni) return;
      setTerkumpul((t) => ({ baris: [...t.baris, ...halamanIni.data], total: halamanIni.total_data }));
      setHalaman((h) => h + 1);
    },
  };

  const kelas = {
    ...sumberDari(kelasKueri, { tertahan, sisa, aktif: Boolean(wali) && perluKelas }),
    baris: susunBarisKelasWali(kelasKueri.data?.kelas),
    tanpaData: tanpaAngka(kelasKueri),
    ...pesanSaatMenunggu(kelasKueri),
  };
  const sumberGuru = adaRentang ? rentangKueri : guruKueri;
  const guru = {
    ...sumberDari(sumberGuru, { tertahan, sisa, aktif: perluGuru }),
    baris: susunBarisGuru(sumberGuru.data?.data),
    tanpaData: tanpaAngka(sumberGuru),
  };

  const pilihSemester = (id) => {
    // Semester yang sedang terbuka tidak dimuat ulang, jadi isian rentang dan angkanya tetap sejalan.
    if (id === idEfektif) return;
    const aktif = semuaSemester.find((s) => s.id === id)?.aktif === true;
    setSemesterId(aktif ? null : id);
    setTerpilih('');
    setHalaman(1);
    setTerkumpul(MURID_AWAL);
    setRentang(RENTANG_KOSONG);
  };
  const pilihTingkat = (id) => {
    setTingkatId(id);
    setTerpilih('');
  };
  const pilihLapisan = (id) => {
    setLapisan(id);
    setTab(rincianBawaan(id));
  };
  const lihatMurid = () => {
    setTab('murid');
    setTimeout(() => gulirKe('lk-stu'), 0);
  };

  const sub = wali
    ? `Pekan efektif, realisasi mengajar saya, dan kehadiran murid ${wali.nama} satu semester`
    : 'Pekan efektif dan realisasi mengajar saya satu semester';
  const galatUtama = kalenderKueri.isError && !kalender ? kalenderKueri.error : (pekanKueri.isError && !pekanBadan ? pekanKueri.error : null);
  const belumDiatur = galatUtama ? adalahKalenderBelumDiatur(galatUtama.info) : (Boolean(kalender) && kalender.hari.length === 0);

  let isi;
  if (galatUtama && !belumDiatur) {
    isi = susunKartuGalat({
      galat: galatUtama.info ?? { jenis: 'galat_server', pesan: '', bisaCobaLagi: true },
      tertahan,
      sisa,
      onUlang: () => { kalenderKueri.refetch(); pekanKueri.refetch(); },
    });
  } else if (belumDiatur) {
    isi = susunKosong();
  } else if (!kalender || !pekanBadan) {
    isi = susunRangka();
  } else {
    const adaAngka = kalender.hari.some((h) => h.kehadiran || h.realisasi);
    const peringatan = catatanPeringatan([
      ...kalender.peringatan, ...(pekanBadan.peringatan ?? []), ...(wali ? kelasKueri.data?.peringatan ?? [] : []),
    ], { adaAngka });
    isi = (
      <>
        <CatatanKalender
          namaTingkat={namaTingkat}
          berjalan={kalender.semester.aktif && !kalender.belumMulai && !kalender.arsip}
          hariIni={hariIni}
          menunggu={menunggu}
          namaData={wali ? undefined : 'realisasi'}
          peringatan={kalender.arsip ? [PESAN_ARSIP, ...peringatan] : peringatan}
        />
        <KartuKalender
          semester={kalender.semester}
          kalender={kalender}
          kolom={kolom}
          lapisan={lapisanAktif}
          tampilan={tampilan}
          terpilih={terpilih}
          tile={tile}
          pola={susunPola(kalender, lapisanAktif)}
          tanpaData={tanpaData}
          pilihanLapisan={lapisanGuru(wali)}
          kosong={kosong ? <KosongKalender judul={kosong.judul} pesan={kosong.pesan} /> : undefined}
          sebutanMurid={wali ? `murid ${wali.nama}` : undefined}
          onLapisan={pilihLapisan}
          onTampilan={setTampilan}
          onPilihHari={setTerpilih}
        />
        <RincianKalender
          tab={tabAktif}
          onTab={setTab}
          bulan={susunBarisBulan(pekanBadan.bulan)}
          pekan={susunBarisPekan(kolom)}
          guru={guru}
          kelas={kelas}
          murid={murid}
          kelasId={null}
          onKelas={() => {}}
          onLihatMurid={lihatMurid}
          daftarTab={rincianGuru(wali)}
          tanpaNamaGuru
          atasGuru={guruKueri.data?.total || adaRentang ? (
            <SaringRentang
              key={idEfektif}
              rentang={rentang}
              mulai={kalender.semester.mulai}
              selesai={kalender.semester.selesai}
              total={adaRentang ? rentangKueri.data?.total ?? null : null}
              onUbah={setRentang}
            />
          ) : null}
          catatanPekan={catatanPenggunaan(pekanBadan.total?.penggunaan)}
          kelasTetap={wali?.nama}
          kolomLengkap
        />
      </>
    );
  }

  return (
    <HalamanKepsek judul={JUDUL} keterangan={sub}>
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">{JUDUL}</h1>
            <div className="kx-sub"><span>{sub}</span></div>
          </div>
        </div>
        <div className="lkp">
          {(semester || daftarTingkat.length > 0) && (
            <KontrolKalender
              semester={semester ?? undefined}
              kelompok={kelompok}
              hariIni={hariIni}
              angka={{ pekanEfektif: pekanBadan?.total?.pekan_efektif, hariEfektif: pekanBadan?.total?.hari_efektif }}
              tingkat={daftarTingkat}
              tingkatId={tingkatId}
              tanpaTingkat={belumDiatur}
              onSemester={pilihSemester}
              onTingkat={pilihTingkat}
            />
          )}
          {perluDiberitahu(semesterKueri) && susunPeringatanDaftar('Daftar semester belum dapat dimuat. Laporan memakai semester aktif.', semesterKueri)}
          {perluDiberitahu(tingkatKueri) && susunPeringatanDaftar('Daftar tingkat belum dapat dimuat.', tingkatKueri)}
          <div className="vh" role="status">{kalender ? `Menampilkan kalender ${semester?.label ?? ''}` : ''}</div>
          {isi}
        </div>
      </div>
    </HalamanKepsek>
  );
};

export default LaporanKalenderPage;
