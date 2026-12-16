// Laporan Kalender portal kepala sekolah menurut rancangan opsi A (Kalender semester). HANYA persona kepala sekolah; semua
// rute di bawah /api/v1/kepala-sekolah. Satu permintaan kalender-harian dan satu pekan-efektif untuk tiap pilihan semester dan
// tingkat; realisasi, kehadiran per kelas, dan kehadiran murid hanya diminta saat lapisan atau tab-nya dibuka, murid per halaman.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import axiosInstance from 'src/utils/axiosInstance';
import {
  OPSI_KUERI_LAPORAN_KALENDER, ambilDaftarSemesterKepsek, ambilDaftarTingkatKepsek, ambilKalenderHarian, ambilKehadiranKepsek,
  ambilPekanKepsek, ambilRealisasiKepsek, kunciKalenderHarian, kunciKehadiranKepsek, kunciPekanKepsek, kunciRealisasiKepsek,
  kunciSemesterKepsek, kunciTingkatKepsek, pesanBatasLaju,
} from 'src/apps/kepala-sekolah/apiLaporanKalender';
import { PESAN_SIAP_COBA_LAGI } from 'src/apps/kepala-sekolah/apiKinerjaGuru';
import {
  adalahKalenderBelumDiatur, catatanPeringatan, rincianBawaan, susunBarisBulan, susunBarisGuru, susunBarisKelas, susunBarisMurid,
  susunBarisPekan, susunKolomPekan, susunPola, susunTileLapisan,
} from 'src/apps/kepala-sekolah/aturanLaporanKalender';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/laporan/lk.css';
import CatatanKalender from 'src/apps/kepala-sekolah/laporan/kalender/CatatanKalender';
import KartuKalender from 'src/apps/kepala-sekolah/laporan/kalender/KartuKalender';
import KontrolKalender from 'src/apps/kepala-sekolah/laporan/kalender/KontrolKalender';
import RincianKalender from 'src/apps/kepala-sekolah/laporan/kalender/RincianKalender';
import IkonLaporan from 'src/apps/kepala-sekolah/laporan/IkonLaporan';
import { PER_HALAMAN_MURID } from 'src/apps/agenda-akademik/apiLaporanKalender';
import { CAKUPAN } from 'src/apps/kepala-sekolah/tenggat';
import useSisaTenggat from 'src/apps/kepala-sekolah/useSisaTenggat';
import { useArahkanBilaTerlarang, usePenggunaKepsek } from 'src/apps/kepala-sekolah/usePenggunaKepsek';

const JUDUL = 'Laporan Kalender';
const SUB = 'Pekan efektif, realisasi mengajar, dan kehadiran murid satu semester';
const PESAN_TERPUTUS = 'Sambungan ke data kalender terputus. Pilihan semester dan tingkat tidak berubah.';
const JENIS_TERPUTUS = Object.freeze(['jaringan', 'galat_server']);
const OPSI = OPSI_KUERI_LAPORAN_KALENDER;

const Rangka = () => (
  <div className="lk-skw" aria-busy="true">
    <span className="sk" style={{ height: 56, borderRadius: 12, maxWidth: 360 }} />
    <span className="sk" style={{ height: 200, borderRadius: 12 }} />
    <span className="sk" style={{ height: 260, borderRadius: 12 }} />
  </div>
);

const pesanGalat = (galat, tertahan, sisa) => {
  if (galat.jenis === 'batas_laju') return tertahan ? pesanBatasLaju(sisa) : PESAN_SIAP_COBA_LAGI;
  return JENIS_TERPUTUS.includes(galat.jenis) ? PESAN_TERPUTUS : galat.pesan;
};

// Fungsi penyusun (bukan komponen) agar kartu tampil langsung pada pohon halaman.
const susunKartuGalat = ({
  galat, tertahan, sisa, onUlang,
}) => (
  <section className="kt lk-c">
    <GalatKp
      judul="Laporan kalender belum bisa dimuat"
      pesan={pesanGalat(galat, tertahan, sisa)}
      onUlang={galat.bisaCobaLagi ? onUlang : undefined}
      ulangDikunci={tertahan ? sisa : 0}
    />
  </section>
);

const susunKosong = () => (
  <section className="kt lk-c">
    <div className="kx-ok">
      <span className="ico"><IkonLaporan nama="cal" s={22} w={1.8} /></span>
      <b>Kalender semester belum diatur</b>
      <span>Pekan efektif dihitung dari kalender sekolah. Admin sekolah perlu mengatur tanggal semester dan agendanya lebih dulu.</span>
    </div>
  </section>
);

/** Gulir ke bagian dengan memperhitungkan kepala melekat (92 px di komputer, 72 px di ponsel). */
function gulirKe(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const geser = window.matchMedia('(max-width: 720px)').matches ? 72 : 92;
  window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - geser) });
}

// Keadaan satu sumber rincian: memuat, galat (sudah berupa kalimat), dan cara mengulang.
const sumberDari = (kueri, { tertahan, sisa, aktif }) => ({
  memuat: aktif && kueri.isLoading,
  galat: aktif && kueri.isError && !kueri.data ? pesanGalat(kueri.error.info ?? { jenis: 'galat_server', pesan: '' }, tertahan, sisa) : '',
  onUlang: () => kueri.refetch(),
  ulangDikunci: tertahan ? sisa : 0,
});

export const LaporanKalenderPage = () => {
  const { userId, hariIni: hariIniPengguna } = usePenggunaKepsek();
  const klien = useQueryClient();
  const [semesterId, setSemesterId] = useState(null);
  const [tingkatId, setTingkatId] = useState(null);
  const [lapisan, setLapisan] = useState('efektif');
  const [tampilan, setTampilan] = useState('kal');
  const [tab, setTab] = useState(rincianBawaan('efektif'));
  const [terpilih, setTerpilih] = useState('');
  const [kelasId, setKelasId] = useState(null);
  const [halaman, setHalaman] = useState(1);

  const pilihan = { semesterId, tingkatId };
  const aktifUser = Boolean(userId);

  const semesterKueri = useQuery({
    queryKey: kunciSemesterKepsek(userId), queryFn: ({ signal }) => ambilDaftarSemesterKepsek(axiosInstance, signal), enabled: aktifUser, ...OPSI,
  });
  const tingkatKueri = useQuery({
    queryKey: kunciTingkatKepsek(userId), queryFn: ({ signal }) => ambilDaftarTingkatKepsek(axiosInstance, signal), enabled: aktifUser, ...OPSI,
  });
  const kalenderKueri = useQuery({
    queryKey: kunciKalenderHarian(userId, pilihan), queryFn: ({ signal }) => ambilKalenderHarian(axiosInstance, pilihan, signal), enabled: aktifUser, ...OPSI,
  });
  const pekanKueri = useQuery({
    queryKey: kunciPekanKepsek(userId, pilihan), queryFn: ({ signal }) => ambilPekanKepsek(axiosInstance, pilihan, signal), enabled: aktifUser, ...OPSI,
  });
  const perluGuru = lapisan === 'meng' || tab === 'meng';
  const perluKelas = lapisan === 'hadir' || tab === 'kelas' || tab === 'murid';
  const guruKueri = useQuery({
    queryKey: kunciRealisasiKepsek(userId, pilihan),
    queryFn: ({ signal }) => ambilRealisasiKepsek(axiosInstance, pilihan, signal),
    enabled: aktifUser && perluGuru,
    ...OPSI,
  });
  const kelasKueri = useQuery({
    queryKey: kunciKehadiranKepsek(userId, { ...pilihan, rincian: 'kelas' }),
    queryFn: ({ signal }) => ambilKehadiranKepsek(axiosInstance, { ...pilihan, rincian: 'kelas' }, signal),
    enabled: aktifUser && perluKelas,
    ...OPSI,
  });
  const paramMurid = (h) => ({
    ...pilihan, rincian: 'murid', kelasId, halaman: h,
  });
  const muridKueri = useQuery({
    queryKey: kunciKehadiranKepsek(userId, paramMurid(halaman)),
    queryFn: ({ signal }) => ambilKehadiranKepsek(axiosInstance, paramMurid(halaman), signal),
    enabled: aktifUser && tab === 'murid',
    ...OPSI,
  });

  useArahkanBilaTerlarang(
    semesterKueri.error, tingkatKueri.error, kalenderKueri.error, pekanKueri.error, guruKueri.error, kelasKueri.error, muridKueri.error,
  );

  const sisa = useSisaTenggat(CAKUPAN.laporanKalender);
  const tertahan = sisa > 0;
  const kalender = kalenderKueri.data ?? null;
  const pekanBadan = pekanKueri.data ?? null;

  const kelompok = semesterKueri.data ?? [];
  const semuaSemester = kelompok.flatMap((g) => g.semester);
  const idEfektif = semesterId ?? kalender?.semester.id ?? null;
  const semester = semuaSemester.find((s) => s.id === idEfektif) ?? semuaSemester.find((s) => s.aktif) ?? null;
  const daftarTingkat = tingkatKueri.data ?? [];
  const namaTingkat = daftarTingkat.find((t) => t.id === tingkatId)?.nama ?? null;
  const hariIni = kalender?.hariIni ?? hariIniPengguna ?? null;

  const kolom = kalender && pekanBadan ? susunKolomPekan(pekanBadan, kalender) : [];
  const tanpaData = Boolean(kalender) && ((lapisan === 'hadir' && !kalender.hari.some((h) => h.kehadiran))
    || (lapisan === 'meng' && !kalender.hari.some((h) => h.realisasi)));

  // Tile mengikuti lapisan: hari efektif dari pekan efektif, kehadiran dari rekap kelas, realisasi dari rekap guru.
  const kueriTile = { efektif: pekanKueri, hadir: kelasKueri, meng: guruKueri }[lapisan];
  const sumberTile = sumberDari(kueriTile, { tertahan, sisa, aktif: true });
  const tile = {
    daftar: kueriTile.data ? susunTileLapisan(lapisan, { pekan: pekanBadan, kehadiran: kelasKueri.data, realisasi: guruKueri.data }) : [],
    memuat: sumberTile.memuat,
    galat: sumberTile.galat,
    onUlang: sumberTile.onUlang,
    ulangDikunci: sumberTile.ulangDikunci,
  };

  // Murid terkumpul dari halaman 1 sampai halaman terbuka; tiap halaman satu permintaan yang tinggal di cache.
  const muridHalaman = Array.from({ length: halaman }, (_x, i) => klien.getQueryData(kunciKehadiranKepsek(userId, paramMurid(i + 1)))?.murid);
  const totalMurid = muridKueri.data?.murid.total_data ?? muridHalaman.find(Boolean)?.total_data ?? 0;
  const barisMurid = susunBarisMurid(muridHalaman.flatMap((m) => m?.data ?? []));
  const murid = {
    ...sumberDari(muridKueri, { tertahan, sisa, aktif: tab === 'murid' }),
    memuat: muridKueri.isLoading && barisMurid.length === 0,
    baris: barisMurid,
    total: totalMurid,
    adaLagi: halaman * PER_HALAMAN_MURID < totalMurid,
    memuatLagi: muridKueri.isFetching && barisMurid.length > 0,
    onLagi: () => setHalaman((h) => h + 1),
  };

  const barisKelas = susunBarisKelas(kelasKueri.data?.kelas);
  const kelas = { ...sumberDari(kelasKueri, { tertahan, sisa, aktif: perluKelas }), baris: barisKelas, tanpaData: Boolean(kalender) && !kalender.hari.some((h) => h.kehadiran) };
  const guru = { ...sumberDari(guruKueri, { tertahan, sisa, aktif: perluGuru }), baris: susunBarisGuru(guruKueri.data?.data), tanpaData: Boolean(kalender) && !kalender.hari.some((h) => h.realisasi) };

  const pilihSemester = (id) => {
    const aktif = semuaSemester.find((s) => s.id === id)?.aktif === true;
    setSemesterId(aktif ? null : id);
    setTerpilih('');
    setKelasId(null);
    setHalaman(1);
  };
  const pilihTingkat = (id) => {
    setTingkatId(id);
    setTerpilih('');
    setKelasId(null);
    setHalaman(1);
  };
  const pilihLapisan = (id) => {
    setLapisan(id);
    setTab(rincianBawaan(id));
  };
  const pilihKelas = (id) => {
    setKelasId(id);
    setHalaman(1);
  };
  const lihatMurid = (id) => {
    setKelasId(id);
    setHalaman(1);
    setTab('murid');
    setTimeout(() => gulirKe('lk-stu'), 0);
  };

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
    isi = <Rangka />;
  } else {
    const adaAngka = kalender.hari.some((h) => h.kehadiran || h.realisasi);
    isi = (
      <>
        <CatatanKalender
          namaTingkat={namaTingkat}
          berjalan={kalender.semester.aktif && !kalender.belumMulai && !kalender.arsip}
          hariIni={hariIni}
          peringatan={catatanPeringatan([...kalender.peringatan, ...(pekanBadan.peringatan ?? [])], { adaAngka })}
        />
        <KartuKalender
          semester={kalender.semester}
          kalender={kalender}
          kolom={kolom}
          lapisan={lapisan}
          tampilan={tampilan}
          terpilih={terpilih}
          tile={tile}
          pola={susunPola(kalender, lapisan)}
          tanpaData={tanpaData}
          onLapisan={pilihLapisan}
          onTampilan={setTampilan}
          onPilihHari={setTerpilih}
        />
        <RincianKalender
          tab={tab}
          onTab={setTab}
          bulan={susunBarisBulan(pekanBadan.bulan)}
          pekan={susunBarisPekan(kolom)}
          guru={guru}
          kelas={kelas}
          murid={murid}
          kelasId={kelasId}
          onKelas={pilihKelas}
          onLihatMurid={lihatMurid}
        />
      </>
    );
  }

  return (
    <HalamanKepsek judul={JUDUL} keterangan={SUB}>
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">{JUDUL}</h1>
            <div className="kx-sub"><span>{SUB}</span></div>
          </div>
        </div>
        <div className="lkp">
          {semester && (
            <KontrolKalender
              semester={semester}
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
          <div className="vh" role="status">{kalender ? `Menampilkan kalender ${semester?.label ?? ''}` : ''}</div>
          {isi}
        </div>
      </div>
    </HalamanKepsek>
  );
};

export default LaporanKalenderPage;
