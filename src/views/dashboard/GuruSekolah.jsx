// Dashboard guru menurut rancangan guru.html: Presensi hari ini (lokasi) dengan kalender kehadiran, Jadwal mengajar hari ini,
// Agenda terdekat, Perangkat ajar saya, Tenggat mendatang, Persetujuan Waka, dan Perlu ditindaklanjuti. Jumlah permintaan tetap
// (semester, perangkat ajar, hari ini, riwayat bulan, jadwal, agenda), tidak naik mengikuti jumlah penugasan atau dokumen.
// Minta buka kunci (K11) memakai dialog halaman Perangkat Ajar dan hanya tampil bila server mendukungnya.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/pg.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/kepala-sekolah/desain/pm.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import UnggahPerangkatAjarDialog from 'src/apps/guru-sekolah/perangkat-ajar/UnggahPerangkatAjarDialog';
import DialogMintaBukaKunci from 'src/apps/guru-sekolah/perangkat-ajar/DialogMintaBukaKunci';
import KartuAgendaDasbor from 'src/apps/guru-sekolah/dasbor/KartuAgendaDasbor';
import {
  KartuPerangkatSaya, KartuPersetujuan, KartuTenggat, KartuTindak,
} from 'src/apps/guru-sekolah/dasbor/KartuPerangkatDasbor';
import KartuPresensiDasbor from 'src/apps/guru-sekolah/dasbor/KartuPresensiDasbor';
import { petakanAgenda } from 'src/apps/guru-sekolah/dasbor/agendaDasbor';
import KartuJadwalDasbor from 'src/apps/guru-sekolah/dasbor/KartuJadwalDasbor';
import { ambilJadwalHariIni, kunciJadwalHariIni, ulangiJadwal } from 'src/apps/guru-sekolah/dasbor/jadwalDasbor';
import usePresensiDasbor from 'src/apps/guru-sekolah/dasbor/usePresensiDasbor';
import { sapaanWaktu } from 'src/apps/guru-sekolah/dasbor/presensiDasbor';
import { tanggalPanjang } from 'src/apps/guru-sekolah/dasbor/ringkasDasbor';
import { ambilAgendaGuru, kunciAgendaGuru, ulangiMuat } from 'src/apps/agenda-akademik/apiAgendaAkademik';
import { geserHari, hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { HARI_KE_DEPAN_AGENDA } from 'src/apps/guru-sekolah/dasbor/KartuAgendaDasbor';
import { uraiGalatDaftarGuru } from 'src/components/perangkat-ajar/galatDaftarGuru';
import { hitungPerangkat } from 'src/components/perangkat-ajar/hitunganPerangkat';
import { GURU_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { labelSemester, useSemesterTerpilih } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import { usePerangkatSaya } from 'src/components/perangkat-ajar/usePerangkatSaya';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { adalahTanpaSemesterAktif } from 'src/utils/semesterKosong';
import { AKAR_GURU, AKAR_PRESENSI_PEGAWAI } from 'src/theme/admin/rute';

const URL_PERANGKAT_AJAR = `${AKAR_GURU}/perangkat-ajar`;

const Rangka = () => (
  <div className="gr-sk" aria-busy="true">
    <span className="sk" style={{ height: 100, borderRadius: 12 }} />
    <span className="sk" style={{ height: 300, borderRadius: 12 }} />
    <span className="sk" style={{ height: 300, borderRadius: 12 }} />
  </div>
);

const Kosong = ({ judul, teks }) => (
  <section className="kt"><div className="kx-ok"><b>{judul}</b><span>{teks}</span></div></section>
);

// Hitung mundur dari jeda server (Retry-After) setiap galat baru muncul.
const useSisaJeda = (detik, kunci) => {
  const [sisa, setSisa] = useState(0);
  useEffect(() => {
    setSisa(detik ?? 0);
    if (!detik) return undefined;
    const t = setInterval(() => setSisa((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [detik, kunci]);
  return sisa;
};

const DashboardGuruSekolah = () => {
  const user = useSelector((state) => state.user);
  const navigate = useNavigate();
  const zona = useSchoolTimezone();
  const [info, setInfo] = useState('');
  const [targetUnggah, setTargetUnggah] = useState(null);
  const [targetKunci, setTargetKunci] = useState(null);

  const {
    options: semesterOptions, semesterId, semesterTerpilih, isArsip, isLoading: semesterMemuat, isError: semesterGalat, error: semesterError,
    refetch: ulangSemester,
  } = useSemesterTerpilih(GURU_API);
  const {
    penugasanList, lampiranWord, finalisasi, isLoading, isError, error, refetch, dataUpdatedAt, errorUpdatedAt,
  } = usePerangkatSaya(semesterId);
  const presensi = usePresensiDasbor(zona, { sebagaiKartu: true });

  const now = useMemo(() => new Date(), [dataUpdatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const hariIni = hariIniDiZona(presensi.zona || zona, now);
  const agenda = useQuery({
    queryKey: kunciAgendaGuru(user.userId, hariIni),
    queryFn: () => ambilAgendaGuru(axiosInstance, { dari: hariIni, sampai: geserHari(hariIni, HARI_KE_DEPAN_AGENDA) }),
    retry: ulangiMuat,
  });
  const jadwal = useQuery({
    queryKey: kunciJadwalHariIni(user.userId, hariIni),
    queryFn: () => ambilJadwalHariIni(axiosInstance),
    retry: ulangiJadwal,
  });
  const daftarAgenda = useMemo(() => petakanAgenda(agenda.data), [agenda.data]);

  const hitungan = useMemo(() => hitungPerangkat(penugasanList, now), [penugasanList, now]);
  const galat = isError ? uraiGalatDaftarGuru(error) : null;
  const sisaJeda = useSisaJeda(galat?.detik, errorUpdatedAt);
  const semesterKosong = adalahTanpaSemesterAktif(semesterError) || (!semesterGalat && !semesterMemuat && !semesterId && semesterOptions.length === 0)
    || (isError && adalahTanpaSemesterAktif(error));
  const semesterLabel = semesterTerpilih ? labelSemester(semesterTerpilih) : '';

  const kePerangkat = () => navigate(`${URL_PERANGKAT_AJAR}${semesterId ? `?semester=${semesterId}` : ''}`);
  const kabarkan = (pesan) => { setInfo(pesan); setTimeout(() => setInfo(''), 6000); };
  const sesudahUnggah = (pesan) => { setTargetUnggah(null); kabarkan(pesan); };

  let perangkat;
  if (semesterMemuat || (isLoading && !isError)) {
    perangkat = <Rangka />;
  } else if (semesterKosong) {
    perangkat = <Kosong judul="Belum ada semester aktif" teks="Perangkat ajar muncul setelah semester ajaran aktif diatur admin sekolah." />;
  } else if (semesterGalat) {
    perangkat = (
      <section className="kt">
        <GalatKp judul="Daftar semester belum bisa dimuat" pesan={semesterError?.response?.data?.msg || 'Daftar semester gagal dimuat.'} onUlang={() => ulangSemester()} />
      </section>
    );
  } else if (galat?.jenis === 'tanpa_penugasan') {
    perangkat = <Kosong judul="Belum ada perangkat ajar" teks={galat.pesan} />;
  } else if (galat) {
    perangkat = (
      <section className="kt">
        <GalatKp
          judul="Perangkat ajar belum bisa dimuat"
          pesan={galat.jenis === 'batas_laju' || galat.jenis === 'sibuk' ? galat.pesan.replace(/\d+ detik/, `${Math.max(sisaJeda, 0)} detik`) : galat.pesan}
          onUlang={galat.bisaCobaLagi ? () => refetch() : undefined}
          ulangDikunci={sisaJeda}
        />
      </section>
    );
  } else if (penugasanList.length === 0) {
    perangkat = <Kosong judul="Belum ada penugasan mengajar" teks="Belum ada penugasan mengajar pada semester ini. Perangkat ajar muncul setelah penugasan diatur admin sekolah." />;
  } else {
    perangkat = (
      <>
        <div className="gr-g2">
          <div className="gr-col">
            <KartuPerangkatSaya penugasanList={penugasanList} hitungan={hitungan} semesterLabel={semesterLabel} zona={zona} hariIni={hariIni} onBuka={kePerangkat} />
          </div>
          <div className="gr-col">
            <KartuTenggat penugasanList={penugasanList} zona={zona} now={now} onBuka={kePerangkat} />
            <KartuPersetujuan hitungan={hitungan} />
          </div>
        </div>
        <KartuTindak
          penugasanList={penugasanList}
          zona={zona}
          hariIni={hariIni}
          now={now}
          arsip={isArsip}
          onUnggah={(penugasan, dokumen) => setTargetUnggah({ penugasan, dokumen })}
          onMinta={(penugasan, dokumen) => setTargetKunci({ penugasan, dokumen })}
        />
      </>
    );
  }

  const kolomHariIni = (
    <>
      <KartuJadwalDasbor jadwal={jadwal} hariIni={hariIni} />
      <KartuAgendaDasbor agenda={agenda} daftar={daftarAgenda} hariIni={hariIni} />
    </>
  );

  return (
    <HalamanKepsek judul="Dashboard Guru Sekolah" keterangan="Dashboard Guru Sekolah">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">{sapaanWaktu(zona, now)}, {user?.name || 'Guru'}</h1>
            <div className="kx-sub"><span>{tanggalPanjang(hariIni)}{semesterLabel ? ` · Semester ${semesterLabel}` : ''}</span></div>
          </div>
        </div>
        <div id="gr-body">
          {info && <div className="gp-note mute" role="status"><p>{info}</p></div>}
          {presensi.fiturMati ? (
            <div className="gr-col sendiri">{kolomHariIni}</div>
          ) : (
            <div className="gr-g2 b1">
              <KartuPresensiDasbor presensi={presensi} onRiwayat={() => navigate(`${AKAR_PRESENSI_PEGAWAI}/riwayat`)} />
              <div className="gr-col sendiri">{kolomHariIni}</div>
            </div>
          )}
          {perangkat}
        </div>
      </div>

      {targetUnggah && (
        <UnggahPerangkatAjarDialog
          key={`${targetUnggah.penugasan.id}-${targetUnggah.dokumen.jenis?.kode}`}
          target={targetUnggah}
          lampiranWord={lampiranWord}
          draf={finalisasi}
          onClose={() => setTargetUnggah(null)}
          onSuccess={sesudahUnggah}
        />
      )}
      {targetKunci && (
        <DialogMintaBukaKunci
          key={targetKunci.dokumen.id}
          target={targetKunci}
          timezone={zona}
          onClose={() => setTargetKunci(null)}
          onSelesai={(pesan) => { setTargetKunci(null); kabarkan(pesan); }}
        />
      )}
    </HalamanKepsek>
  );
};

export default DashboardGuruSekolah;
