// Laporan Kalender portal Waka Kurikulum berdesain baru: kalender semester dan rincian (pekan efektif, realisasi mengajar,
// kehadiran murid). Angka dari laporan /waka-kurikulum/laporan; status tiap hari pada lapisan hari efektif dari kalender dan
// agenda akademik yang dibuka server untuk Waka (waka-akses-v1). Jumlah permintaan tetap per pilihan semester dan tingkat;
// realisasi, kehadiran, dan kalender-harian (angka per hari) baru diminta saat lapisan atau tab-nya dibuka, murid per halaman.
// Server tanpa rute kalender-harian (404) tetap menampilkan angka semester. Nama guru dan murid tidak masuk URL.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { useSemesterTerpilih } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import { WAKA_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { ambilAgenda, ambilKalender } from 'src/apps/agenda-akademik/apiAgendaAkademik';
import {
  OPSI_KUERI_LAPORAN_KALENDER, ambilDaftarTingkat, ambilKehadiran, ambilPekanEfektif, ambilRealisasi, kunciKehadiran, kunciPekan,
  kunciRealisasi, kunciTingkatLaporan, pesanBatasLaju,
} from 'src/apps/agenda-akademik/apiLaporanKalender';
import { KETERANGAN_HARI_INI_MENUNGGU, kalimatPeringatan, pilihanKelas } from 'src/apps/agenda-akademik/aturanLaporanKalender';
import { PESAN_SIAP_COBA_LAGI } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import { ambilKalenderHarian } from 'src/apps/kepala-sekolah/apiLaporanKalender';
import { susunKolomPekan, tanggalSingkat } from 'src/apps/kepala-sekolah/aturanLaporanKalender';
import { CAKUPAN } from 'src/apps/kepala-sekolah/tenggat';
import useSisaTenggat from 'src/apps/kepala-sekolah/useSisaTenggat';
import { useArahkanBilaTerlarang } from 'src/apps/kepala-sekolah/usePenggunaKepsek';
import useAksesWaka from 'src/apps/waka-kurikulum/akses/useAksesWaka';
import {
  PESAN_TANPA_HARIAN, awalDariAlamat, susunAngkaHari, susunKolom, susunKolomAngka, susunPolaAngka, tabAlamat, tileEfektif,
  tileKehadiran, tileRealisasi,
} from 'src/apps/waka-kurikulum/lapkal/aturanLapkal';
import KartuKalender from 'src/apps/waka-kurikulum/lapkal/KartuKalender';
import KartuRincian from 'src/apps/waka-kurikulum/lapkal/KartuRincian';
import {
  PanelBulan, PanelGuru, PanelKelas, PanelMurid, PanelPekan,
} from 'src/apps/waka-kurikulum/lapkal/PanelRincian';
import { Pilihan } from 'src/apps/waka-kurikulum/lapkal/Potongan';
import HalamanWaka from 'src/apps/waka-kurikulum/tampilan/HalamanWaka';
import IkonWaka from 'src/apps/waka-kurikulum/tampilan/IkonWaka';
import {
  BannerArsip, KeadaanGagal, KeadaanKosong, Rangka,
} from 'src/apps/waka-kurikulum/tampilan/Keadaan';
import KepalaHalaman from 'src/apps/waka-kurikulum/tampilan/KepalaHalaman';
import PemilihSemesterWaka from 'src/apps/waka-kurikulum/tampilan/PemilihSemesterWaka';
import 'src/apps/waka-kurikulum/lapkal/lapkal.css';

const PERAN = 'waka-kurikulum';
const JUDUL = 'Laporan Kalender';
const SUB = 'Pekan efektif, realisasi mengajar, dan kehadiran murid satu semester';
const AKAR = '/dashboard/waka-kurikulum';
const OPSI = OPSI_KUERI_LAPORAN_KALENDER;
const PESAN_KALENDER_TIDAK_TERSEDIA = 'Kalender per hari belum tersedia di server yang sedang dipakai.';

const Memuat = () => (
  <>
    <div className="kt wskl"><Rangka tinggi={22} lebar="30%" /><Rangka tinggi={96} /></div>
    <div className="wg2">
      <div className="kt wskl"><Rangka tinggi={22} lebar="40%" /><Rangka /><Rangka /><Rangka /></div>
      <div className="kt wskl"><Rangka tinggi={22} lebar="50%" /><Rangka tinggi={128} lebar={128} /><Rangka tinggi={16} lebar="70%" /></div>
    </div>
    <span className="vh" role="status">Memuat laporan kalender</span>
  </>
);

const LaporanKalenderPage = () => {
  const userId = useSelector((state) => state.user?.userId) ?? null;
  const navigate = useNavigate();
  const [alamat, setAlamat] = useSearchParams();
  const semester = useSemesterTerpilih(WAKA_API);
  const terpilih = semester.semesterTerpilih;
  // Semester aktif tidak dikirim: server memakainya sendiri, juga bila daftar semester gagal dimuat.
  const semesterId = terpilih && !terpilih.is_aktif ? terpilih.id : null;
  const siap = Boolean(userId) && !(alamat.get('semester') && semester.isLoading);

  const [awal] = useState(() => awalDariAlamat(alamat.get('tab')));
  const [lapisan, setLapisan] = useState(awal.lapisan);
  const [tab, setTab] = useState(awal.rincian);
  const [tingkatId, setTingkatId] = useState(null);
  const [kelasId, setKelasId] = useState(null);
  const [rentang, setRentang] = useState(null);
  // Semester berganti: kelas dan rentang tanggal lama bukan milik semester itu.
  const [semesterLama, setSemesterLama] = useState(semesterId);
  if (semesterLama !== semesterId) {
    setSemesterLama(semesterId);
    setKelasId(null);
    setRentang(null);
  }

  const pilihan = { semesterId, tingkatId };
  const tingkat = useQuery({
    queryKey: kunciTingkatLaporan(userId, PERAN),
    queryFn: ({ signal }) => ambilDaftarTingkat(axiosInstance, PERAN, signal),
    enabled: Boolean(userId),
    ...OPSI,
  });
  const pekan = useQuery({
    queryKey: kunciPekan(userId, PERAN, pilihan),
    queryFn: ({ signal }) => ambilPekanEfektif(axiosInstance, PERAN, pilihan, signal),
    enabled: siap,
    ...OPSI,
  });
  const badanPekan = pekan.data;
  const data = badanPekan?.total ? badanPekan : null;
  const masa = data?.semester;

  // Kalender harian: hanya untuk lapisan hari efektif.
  const akses = useAksesWaka();
  const rentangHarian = { dari: masa?.tanggal_mulai, sampai: masa?.tanggal_selesai, ...(tingkatId ? { tingkat_id: tingkatId } : {}) };
  const perluHarian = lapisan === 'efektif' && Boolean(masa?.tanggal_mulai && masa?.tanggal_selesai);
  const kunciHarian = (jenis) => ['laporan-kalender', userId, PERAN, jenis, masa?.tanggal_mulai, masa?.tanggal_selesai, tingkatId];
  const kalender = useQuery({
    queryKey: kunciHarian('kalender-akademik'),
    queryFn: () => ambilKalender(axiosInstance, rentangHarian),
    enabled: siap && perluHarian && akses.didukung,
    ...OPSI,
  });
  const agenda = useQuery({
    queryKey: kunciHarian('agenda-akademik'),
    queryFn: () => ambilAgenda(axiosInstance, rentangHarian),
    enabled: siap && perluHarian && akses.didukung,
    ...OPSI,
  });
  // Angka per hari: hanya saat lapisan angka dibuka (jatah laju dipakai bersama laporan lain). Sekali server menjawab bahwa
  // rutenya belum ada, tidak diminta lagi selama halaman terbuka.
  const lapisanAngka = lapisan !== 'efektif';
  const [tanpaRute, setTanpaRute] = useState(false);
  const harian = useQuery({
    queryKey: ['laporan-kalender', userId, PERAN, 'harian', semesterId, tingkatId],
    queryFn: ({ signal }) => ambilKalenderHarian(axiosInstance, pilihan, signal, { peran: PERAN }),
    enabled: siap && lapisanAngka && !tanpaRute,
    ...OPSI,
  });
  if (!tanpaRute && harian.error?.info?.jenis === 'belum_tersedia') setTanpaRute(true);
  const tenggat = useQuery({
    // Awalan sama dengan daftar tenggat, supaya perubahan di halaman Tenggat ikut membatalkannya.
    queryKey: ['waka-deadline-list', 'lapkal', userId, masa?.id],
    queryFn: async () => {
      const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/deadline`, { params: { semester_ajaran_id: masa.id } });
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
    enabled: siap && Boolean(masa?.id) && (perluHarian ? akses.didukung : lapisanAngka && Boolean(harian.data)),
    ...OPSI,
  });

  const perluRealisasi = lapisan === 'meng' || tab === 'guru';
  const realisasi = useQuery({
    queryKey: kunciRealisasi(userId, PERAN, pilihan),
    queryFn: ({ signal }) => ambilRealisasi(axiosInstance, PERAN, pilihan, signal),
    enabled: siap && perluRealisasi,
    ...OPSI,
  });
  const pilihanRentang = { ...pilihan, ...rentang };
  const realisasiRentang = useQuery({
    queryKey: kunciRealisasi(userId, PERAN, pilihanRentang),
    queryFn: ({ signal }) => ambilRealisasi(axiosInstance, PERAN, pilihanRentang, signal),
    enabled: siap && tab === 'guru' && Boolean(rentang),
    ...OPSI,
  });
  const pilihanKelasRekap = { ...pilihan, rincian: 'kelas' };
  const kelas = useQuery({
    queryKey: kunciKehadiran(userId, PERAN, pilihanKelasRekap),
    queryFn: ({ signal }) => ambilKehadiran(axiosInstance, PERAN, pilihanKelasRekap, signal),
    enabled: siap && (lapisan === 'hadir' || tab === 'kelas' || tab === 'murid'),
    ...OPSI,
  });
  const pilihanMurid = { ...pilihan, rincian: 'murid', kelasId };
  const murid = useInfiniteQuery({
    queryKey: kunciKehadiran(userId, PERAN, { ...pilihanMurid, halaman: 'bertahap' }),
    queryFn: ({ pageParam, signal }) => ambilKehadiran(axiosInstance, PERAN, { ...pilihanMurid, halaman: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (terakhir, semua) => {
      const dimuat = semua.reduce((n, h) => n + h.murid.data.length, 0);
      return terakhir.murid.data.length > 0 && dimuat < terakhir.murid.total_data ? semua.length + 1 : undefined;
    },
    enabled: siap && tab === 'murid',
    ...OPSI,
  });

  useArahkanBilaTerlarang(
    semester.error?.response?.status === 403 ? { info: { tanpaAkses: true } } : null,
    tingkat.error, pekan.error, realisasi.error, realisasiRentang.error, kelas.error, murid.error, harian.error,
  );
  const sisa = useSisaTenggat(CAKUPAN.laporanKalender);

  /** Galat laporan menjadi `{ galat, onUlang }`; selama batas laju tombol disembunyikan dan hitung mundur tampil. */
  const galatLaporan = (kueri, ulang = () => kueri.refetch()) => {
    const info = kueri.error?.info ?? { pesan: kueri.error?.message, bisaCobaLagi: true };
    if (info.jenis === 'batas_laju') {
      return sisa > 0 ? { galat: pesanBatasLaju(sisa) } : { galat: PESAN_SIAP_COBA_LAGI, onUlang: ulang };
    }
    return { galat: info.pesan, onUlang: info.bisaCobaLagi ? ulang : undefined };
  };
  const sumberLaporan = (kueri) => {
    if (kueri.isError) return galatLaporan(kueri);
    if (!kueri.data) return { memuat: true };
    if (kueri.data.total === null) {
      return { kosong: kalimatPeringatan(kueri.data.peringatan, { adaAngka: false }).join(' ') || 'Belum ada angka untuk semester ini.' };
    }
    return { data: kueri.data };
  };
  const denganTile = (sumber, susun) => (sumber.data ? { daftar: susun(sumber.data) } : sumber);

  const sumberRealisasi = sumberLaporan(realisasi);
  const sumberKelas = sumberLaporan(kelas);
  let tile = { daftar: data ? tileEfektif(data.total) : [] };
  if (lapisan === 'meng') tile = denganTile(sumberRealisasi, tileRealisasi);
  if (lapisan === 'hadir') tile = denganTile(sumberKelas, tileKehadiran);

  const sumberHarian = () => {
    // Luring: pemeriksaan akses ditahan tanpa galat, jangan berhenti di rangka memuat.
    if (akses.galat || akses.luring) return { galat: 'Ketersediaan kalender per hari belum dapat diperiksa.', onUlang: akses.ulang };
    if (akses.memeriksa) return { memuat: true };
    if (!akses.didukung) return { tidakTersedia: PESAN_KALENDER_TIDAK_TERSEDIA };
    if (kalender.isError) return { galat: kalender.error?.message, onUlang: () => kalender.refetch() };
    // Nama agenda menyusul bila daftarnya lambat atau gagal: kotak tetap tampil dengan judul dari kalender.
    if (!kalender.data || (!agenda.data && !agenda.isError) || !masa) return { memuat: true };
    return {
      kolom: susunKolom({
        semester: masa, pekan: data.pekan, kalender: kalender.data.hari, agenda: agenda.data, tenggat: tenggat.data,
      }),
    };
  };

  const sumberAngka = () => {
    if (tanpaRute) return { tidakTersedia: PESAN_TANPA_HARIAN };
    if (harian.isError) return galatLaporan(harian);
    if (!harian.data) return { memuat: true };
    return {
      kolom: susunKolomAngka({
        kolom: susunKolomPekan(data, harian.data), lapisan, hariIni: data.hari_ini, tenggat: tenggat.data, menunggu: harian.data.hariIniMenunggu,
      }),
      pola: susunPolaAngka(harian.data, lapisan),
    };
  };

  const halamanMurid = murid.data?.pages ?? [];
  const barisMurid = halamanMurid.flatMap((h) => h.murid.data);
  let sumberMurid = { memuat: true };
  if (halamanMurid[0]?.total === null) {
    // Laporan tanpa angka (mis. semester belum berjalan): alasan server, bukan "tidak ada murid".
    sumberMurid = sumberLaporan({ data: halamanMurid[0] });
  } else if (halamanMurid.length) {
    sumberMurid = {
      murid: barisMurid,
      total: halamanMurid.at(-1).murid.total_data,
      adaLagi: Boolean(murid.hasNextPage),
      memuatLagi: Boolean(murid.isFetchingNextPage),
      onLagi: () => murid.fetchNextPage(),
      galatLagi: murid.isFetchNextPageError && !murid.isFetchingNextPage
        ? galatLaporan(murid, () => murid.fetchNextPage())
        : undefined,
    };
  } else if (murid.isError) sumberMurid = galatLaporan(murid);

  const pilihTab = (nilai) => {
    setTab(nilai);
    setAlamat((lama) => {
      const baru = new URLSearchParams(lama);
      baru.set('tab', tabAlamat(nilai));
      return baru;
    }, { replace: true });
  };
  const pilihTingkat = (nilai) => {
    setTingkatId(nilai === '' ? null : nilai);
    setKelasId(null);
  };
  const lihatMurid = (id) => {
    setKelasId(id);
    pilihTab('murid');
    globalThis.requestAnimationFrame?.(() => globalThis.document?.getElementById('lk-kelas')?.focus());
  };
  const keHalaman = (ruas) => navigate(`${AKAR}/${ruas}${semesterId ? `?semester=${semesterId}` : ''}`);

  const daftarTingkat = tingkat.data ?? [];
  const namaTingkat = daftarTingkat.find((t) => t.id === tingkatId)?.nama;
  const berjalan = Boolean(masa?.aktif) && !badanPekan.belum_mulai && badanPekan.hari_ini <= masa.tanggal_selesai;
  // Keterangan hanya saat angka kehadiran terlihat.
  const menunggu = (lapisan === 'hadir' || tab === 'kelas' || tab === 'murid')
    && [kelas.data?.hari_ini_menunggu, halamanMurid[0]?.hari_ini_menunggu, harian.data?.hariIniMenunggu].includes(true);
  const catatan = [
    tingkatId === null
      ? 'Hanya agenda seluruh sekolah. Pilih tingkat untuk ikut menghitung agenda khususnya.'
      : `Agenda seluruh sekolah dan khusus tingkat ${namaTingkat ?? 'terpilih'}. Agenda khusus satu kelas tidak ikut.`,
    berjalan && `Angka berjalan sampai ${tanggalSingkat(badanPekan.hari_ini)}.`,
    menunggu && KETERANGAN_HARI_INI_MENUNGGU,
  ].filter(Boolean).join(' ');

  // Peringatan dari laporan yang sedang dilihat, tanpa kalimat ganda.
  const peringatan = [...new Set([
    ...[
      badanPekan,
      (lapisan === 'meng' || tab === 'guru') && sumberRealisasi.data,
      (lapisan === 'hadir' || tab === 'kelas' || tab === 'murid') && sumberKelas.data,
    ].filter((b) => b && b.total),
    ...(lapisanAngka && harian.data ? [harian.data] : []),
  ].flatMap((b) => kalimatPeringatan(b.peringatan, { adaAngka: true })))];

  const pekanKosong = badanPekan && badanPekan.total === null;
  // Server menandai arsip hanya bila ada angkanya; semester tidak aktif tanpa angka (bukan yang belum mulai) juga arsip.
  const arsip = Boolean(badanPekan?.arsip || (semesterId !== null && pekanKosong && !badanPekan.belum_mulai));
  const galatPekan = pekan.isError ? galatLaporan(pekan) : null;

  const isiTab = () => {
    // Galat pekan efektif sudah tampil sekali di atas kartu, lengkap dengan "Coba lagi".
    if ((tab === 'bulan' || tab === 'pekan') && !data) return <p className="lk-em">Angka pekan efektif belum tersedia.</p>;
    if (tab === 'bulan') return <PanelBulan bulan={data.bulan} />;
    if (tab === 'pekan') return <PanelPekan pekan={data.pekan} penggunaan={data.total.penggunaan} />;
    if (tab === 'guru') {
      return (
        <PanelGuru
          key={`${semesterId}`}
          sumber={rentang ? sumberLaporan(realisasiRentang) : sumberRealisasi}
          semester={masa ?? realisasi.data?.semester}
          rentang={rentang}
          onRentang={setRentang}
        />
      );
    }
    if (tab === 'kelas') return <PanelKelas sumber={sumberKelas} onLihat={lihatMurid} />;
    return (
      <PanelMurid
        key={`${semesterId}-${tingkatId}-${kelasId}`}
        sumber={sumberMurid}
        kelasOpsi={pilihanKelas(kelas.data?.kelas)}
        kelasId={kelasId}
        onKelas={setKelasId}
      />
    );
  };

  return (
    <HalamanWaka judul={JUDUL} keterangan={SUB} kelas="wk-lapkal">
      <KepalaHalaman judul={JUDUL} sub={[SUB]}>
        <PemilihSemesterWaka options={semester.options} value={semester.semesterId} onChange={semester.setSemesterId} isLoading={semester.isLoading} />
      </KepalaHalaman>

      {(semester.isError || semester.luring) && (
        <KeadaanGagal judul="Daftar semester belum dapat dimuat" pesan="Laporan memakai semester aktif." onUlang={() => semester.refetch()} />
      )}
      {tingkat.isError && tingkat.error?.info?.jenis !== 'akses_ditolak' && (
        <KeadaanGagal judul="Daftar tingkat belum dapat dimuat" pesan={tingkat.error?.info?.pesan} onUlang={() => tingkat.refetch()} />
      )}
      {/* Juga saat semester arsip belum punya angka. Halaman ini baca-saja, jadi teksnya tidak bicara soal mengubah. */}
      {arsip && <BannerArsip teks="Semester arsip. Laporan hanya untuk dibaca." onBukaArsip={() => keHalaman('arsip')} />}

      {!badanPekan && !pekan.isError && <Memuat />}

      {pekanKosong && (
        <section className="kt">
          <KeadaanKosong
            ikon="info"
            judul={badanPekan.peringatan.includes('SEMESTER_TANPA_TANGGAL') ? 'Kalender semester belum diatur' : 'Laporan belum tersedia'}
            teks={badanPekan.peringatan.includes('SEMESTER_TANPA_TANGGAL')
              ? 'Pekan efektif dihitung dari kalender sekolah. Admin Sekolah perlu mengisi tanggal semester dan agendanya lebih dulu.'
              : kalimatPeringatan(badanPekan.peringatan, { adaAngka: false }).join(' ')}
          />
        </section>
      )}

      {(data || pekan.isError) && (
        <>
          <div className="lk-kon">
            <div className="lk-tk">
              <span>Tingkat</span>
              <Pilihan
                kelas="lk-sg"
                label="Tingkat"
                opsi={[{ nilai: '', label: 'Semua' }, ...daftarTingkat.map((t) => ({ nilai: t.id, label: t.nama }))]}
                nilai={tingkatId ?? ''}
                onPilih={pilihTingkat}
              />
            </div>
            <p className="lk-nt">
              <IkonWaka nama="info" w={1.8} />
              <span>{catatan}</span>
            </p>
          </div>
          {peringatan.map((teks) => (
            <p key={teks} className="lk-rg"><IkonWaka nama="alert" s={14} w={2} />{teks}</p>
          ))}
          <div className="wkol lk-isi">
            {galatPekan && <KeadaanGagal judul="Laporan kalender belum bisa dimuat" pesan={galatPekan.galat} onUlang={galatPekan.onUlang} />}
            {data && (
              <KartuKalender
                key={`${semesterId}-${tingkatId}`}
                semester={masa}
                lapisan={lapisan}
                onLapisan={setLapisan}
                tile={tile}
                harian={lapisanAngka ? sumberAngka() : sumberHarian()}
                hariIni={data.hari_ini}
                hariEfektif={data.total.hari_efektif}
                angkaHari={harian.data ? susunAngkaHari(harian.data) : undefined}
                onBukaTenggat={() => keHalaman('deadline')}
              />
            )}
            {data && tenggat.isError && (
              <KeadaanGagal judul="Tanda tenggat belum dapat dimuat" onUlang={() => tenggat.refetch()} />
            )}
            <KartuRincian tab={tab} onTab={pilihTab}>{isiTab()}</KartuRincian>
          </div>
        </>
      )}
    </HalamanWaka>
  );
};

export default LaporanKalenderPage;
