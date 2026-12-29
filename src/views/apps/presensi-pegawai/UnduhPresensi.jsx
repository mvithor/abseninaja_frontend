// Halaman "Unduh" presensi pegawai: catatan presensi sendiri sebagai PDF, dibuat di peramban. Guru mapel melihat rekap per
// semester (`unduhPresensiSemester`); pegawai lain, atau guru yang daftar semesternya tidak tersedia, satu bulan per layar.
// Satu GET riwayat per bulan (kunci cache sama dengan halaman Presensi); menekan tombol hanya meminta kop sekolah (satu GET).
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/kepala-sekolah/desain/pm.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/presensi/presensi.css';
import KartuGuru from 'src/apps/guru-sekolah/desain/KartuGuru';
import { PemilihBulanPs } from 'src/apps/guru-sekolah/presensi/KartuRiwayat';
import { cacahStatus } from 'src/apps/guru-sekolah/presensi/cacahStatus';
import GalatPresensi, { LuringPresensi } from 'src/apps/guru-sekolah/presensi/GalatPresensi';
import { bulanPresensi, tanpaAngkaBulan } from 'src/apps/guru-sekolah/presensi/aturanPresensiGuru';
import { bulanDariTanggal } from 'src/apps/guru-sekolah/dasbor/presensiDasbor';
import { TEKS_BULAN_KOSONG, TEKS_PEMANTAUAN, hariIniDiZona } from 'src/apps/presensi-pegawai/aturanPresensi';
import { opsiHariIni, opsiRiwayatSaya } from 'src/apps/presensi-pegawai/kueriPresensi';
import { namaBerkas, susunBerkas } from 'src/apps/presensi-pegawai/unduhPresensi';
import useUnduhPdfPresensi from 'src/apps/presensi-pegawai/unduhPresensiPdf';
import RekapSemester, { Kepala as KepalaSemester } from 'src/apps/presensi-pegawai/unduhPresensiSemester';
import { opsiSemester } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import { GURU_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { PERSONA, hasPersona } from 'src/portals/registry';
import axiosInstance from 'src/utils/axiosInstance';
import useLogout from 'src/hooks/useLogout';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { pilihNamaSekolah, pilihPresensiDinyatakanMati } from 'src/utils/sekolahSesi';

const IsiUnduh = ({ bulan, data, hariIni, zona }) => {
  const namaPegawai = useSelector((state) => state.user.name);
  const namaSekolah = useSelector(pilihNamaSekolah);
  const { memuat, galat, hasil, unduh: unduhPdf } = useUnduhPdfPresensi();

  const ringkasan = bulanPresensi(bulan, data.daftar, hariIni, zona, data.presensi_mulai);
  const tanpaAngka = tanpaAngkaBulan(ringkasan);
  const kosong = data.daftar.length === 0;

  const unduh = () => (kosong ? undefined : unduhPdf(
    () => susunBerkas({ bulan, daftar: data.daftar, presensiMulai: data.presensi_mulai, hariIni, zona, namaSekolah, namaPegawai }),
    namaBerkas(namaPegawai, bulan, 'pdf'),
  ));

  return (
    <>
      <div className="ps-sm">
        {!tanpaAngka && <span><b>{ringkasan.ringkas.hadirTotal}</b> dari {ringkasan.ringkas.hari} hari sekolah hadir</span>}
        {ringkasan.keterangan && <span>{ringkasan.keterangan}</span>}
      </div>
      {cacahStatus(ringkasan.ringkas, tanpaAngka)}
      <div className="ps-un-aksi">
        <button type="button" className="btn-p" onClick={unduh} disabled={kosong || memuat} aria-busy={memuat}>
          {memuat ? 'Menyiapkan PDF...' : 'Unduh PDF'}
        </button>
      </div>
      {kosong && <p className="ket">{TEKS_BULAN_KOSONG} Tombol unduh aktif bila sudah ada catatan.</p>}
      {galat && <p className="ket gagal" role="alert">{galat.pesan}</p>}
      {galat?.tawarkanMuatUlang && (
        <div className="ps-un-aksi">
          <button type="button" className="btn-s" onClick={() => window.location.reload()}>Muat ulang halaman</button>
        </div>
      )}
      <p className="vh" role="status" aria-live="polite">{hasil}</p>
    </>
  );
};

IsiUnduh.propTypes = {
  bulan: PropTypes.string.isRequired, data: PropTypes.object.isRequired, hariIni: PropTypes.string.isRequired, zona: PropTypes.string.isRequired,
};

const UnduhPresensi = () => {
  const user = useSelector((state) => state.user);
  const { userId } = user;
  const mati = useSelector(pilihPresensiDinyatakanMati);
  const zonaToken = useSchoolTimezone();
  const keluar = useLogout();
  const [bulanPilihan, setBulanPilihan] = useState(null);
  // Tanggal server dari cache halaman Presensi bila ada; halaman ini tidak memintanya sendiri.
  const { data: hariIniServer } = useQuery({ ...opsiHariIni(axiosInstance, userId), enabled: false });
  const tanggal = hariIniServer?.tanggal ?? hariIniDiZona(zonaToken);
  const bulanIni = bulanDariTanggal(tanggal);
  const bulan = bulanPilihan ?? bulanIni;
  // Daftar semester hanya untuk guru mapel (rutenya dijaga persona itu).
  const guru = hasPersona(user, PERSONA.GURU_MAPEL) && !mati;
  const semester = useQuery({ ...opsiSemester(GURU_API), enabled: guru });
  const perSemester = guru && semester.data?.length > 0;
  const menunggu = guru && semester.isPending && semester.fetchStatus !== 'paused';
  const riwayat = useQuery({ ...opsiRiwayatSaya(axiosInstance, userId, bulan), enabled: !mati && !perSemester && !menunggu });

  if (menunggu || perSemester) {
    return (
      <HalamanKepsek judul="Unduh" keterangan="Unduh catatan presensi sendiri">
        <div className="ct kx">
          {perSemester
            ? <RekapSemester userId={userId} tanggal={tanggal} zonaToken={zonaToken} semester={semester.data} onMasukUlang={keluar} />
            : <><KepalaSemester /><span className="sk" style={{ height: 420, borderRadius: 12 }} aria-busy="true" /></>}
        </div>
      </HalamanKepsek>
    );
  }

  let isi;
  if (riwayat.isPending && riwayat.fetchStatus === 'paused') {
    isi = <LuringPresensi />;
  } else if (riwayat.isPending) {
    isi = <span className="sk" style={{ height: 180, borderRadius: 12 }} aria-busy="true" />;
  } else if (riwayat.isError) {
    isi = (
      <GalatPresensi
        galat={riwayat.error} judul="Riwayat presensi gagal dimuat" onUlang={() => riwayat.refetch()} mengulang={riwayat.isFetching}
        onMasukUlang={keluar}
      />
    );
  } else {
    // `key`: pesan hasil atau galat milik bulan lain tidak ikut tampil.
    isi = <IsiUnduh key={bulan} bulan={bulan} data={riwayat.data} hariIni={tanggal} zona={riwayat.data.zona || zonaToken} />;
  }

  return (
    <HalamanKepsek judul="Unduh" keterangan="Unduh catatan presensi sendiri">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">Unduh</h1>
            <div className="kx-sub"><span>{TEKS_PEMANTAUAN}.</span></div>
          </div>
        </div>
        <div id="gr-body" className="ps-un">
          <KartuGuru
            ikon="dl" judul="Unduh presensi" sub="Catatan presensi sendiri dalam satu bulan."
            ekstra={<PemilihBulanPs bulan={bulan} bulanMaks={bulanIni} onUbah={setBulanPilihan} />}
          >
            {isi}
          </KartuGuru>
        </div>
      </div>
    </HalamanKepsek>
  );
};

export default UnduhPresensi;
