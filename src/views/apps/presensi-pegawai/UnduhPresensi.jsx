// Halaman "Unduh" akun yang hanya mengisi presensi: catatan presensi sendiri satu bulan sebagai PDF atau CSV, dibuat di
// peramban. Satu GET riwayat per bulan (kunci cache sama dengan halaman Presensi); menekan tombol tidak meminta apa pun.
import { useRef, useState } from 'react';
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
import { namaBerkas, susunBerkas, susunCsv, susunPdf } from 'src/apps/presensi-pegawai/unduhPresensi';
import axiosInstance from 'src/utils/axiosInstance';
import useLogout from 'src/hooks/useLogout';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { rekamSesi } from 'src/utils/cacheSesi';
import { galatBuatPdf, galatMuatPdf, muatPustakaPdf } from 'src/utils/pustakaPdf';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import { pilihNamaSekolah, pilihPresensiDinyatakanMati } from 'src/utils/sekolahSesi';
import { MEREK } from 'src/theme/admin/token';

const PESAN_GAGAL_CSV = 'Berkas CSV gagal dibuat. Coba lagi.';

const IsiUnduh = ({ bulan, data, hariIni, zona }) => {
  const namaPegawai = useSelector((state) => state.user.name);
  const namaSekolah = useSelector(pilihNamaSekolah);
  const sibuk = useRef(false);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState(null);
  const [hasil, setHasil] = useState('');

  const ringkasan = bulanPresensi(bulan, data.daftar, hariIni, zona, data.presensi_mulai, { hanyaBaris: true });
  const tanpaAngka = tanpaAngkaBulan(ringkasan);
  const kosong = data.daftar.length === 0;

  const unduh = async (jenis) => {
    if (sibuk.current || kosong) return;
    // Sesi dicatat saat tombol ditekan: keluar atau ganti akun selagi pustaka dimuat tidak menghasilkan berkas.
    const sesiMasihSah = rekamSesi();
    sibuk.current = true;
    setGalat(null);
    setHasil('');
    const isi = susunBerkas({
      bulan, daftar: data.daftar, presensiMulai: data.presensi_mulai, hariIni, zona, namaSekolah, namaPegawai,
    });
    const nama = namaBerkas(namaPegawai, bulan, jenis);
    try {
      let blob;
      if (jenis === 'csv') {
        blob = new Blob([susunCsv(isi)], { type: 'text/csv;charset=utf-8' });
      } else {
        setMemuat(true);
        let pustaka;
        try {
          pustaka = await muatPustakaPdf();
        } catch (e) {
          if (sesiMasihSah()) setGalat(galatMuatPdf(e));
          return;
        }
        if (!sesiMasihSah()) return;
        blob = susunPdf(pustaka.jsPDF, pustaka.autoTable, isi, MEREK[600]).output('blob');
      }
      if (!sesiMasihSah()) return;
      picuUnduhBlob(blob, nama);
      setHasil(`Berkas ${nama} diunduh.`);
    } catch (e) {
      console.error(e);
      if (sesiMasihSah()) setGalat(jenis === 'csv' ? { pesan: PESAN_GAGAL_CSV } : galatBuatPdf());
    } finally {
      sibuk.current = false;
      setMemuat(false);
    }
  };

  return (
    <>
      <div className="ps-sm">
        {!tanpaAngka && <span><b>{ringkasan.ringkas.hadirTotal}</b> dari {ringkasan.ringkas.hari} hari sekolah hadir</span>}
        {ringkasan.keterangan && <span>{ringkasan.keterangan}</span>}
      </div>
      {cacahStatus(ringkasan.ringkas, tanpaAngka)}
      <div className="ps-un-aksi">
        <button type="button" className="btn-p" onClick={() => unduh('pdf')} disabled={kosong || memuat} aria-busy={memuat}>
          {memuat ? 'Menyiapkan PDF...' : 'Unduh PDF'}
        </button>
        <button type="button" className="btn-s" onClick={() => unduh('csv')} disabled={kosong || memuat}>Unduh CSV</button>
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
  const userId = useSelector((state) => state.user.userId);
  const mati = useSelector(pilihPresensiDinyatakanMati);
  const zonaToken = useSchoolTimezone();
  const keluar = useLogout();
  const [bulanPilihan, setBulanPilihan] = useState(null);
  // Tanggal server dari cache halaman Presensi bila ada; halaman ini tidak memintanya sendiri.
  const { data: hariIniServer } = useQuery({ ...opsiHariIni(axiosInstance, userId), enabled: false });
  const tanggal = hariIniServer?.tanggal ?? hariIniDiZona(zonaToken);
  const bulanIni = bulanDariTanggal(tanggal);
  const bulan = bulanPilihan ?? bulanIni;
  const riwayat = useQuery({ ...opsiRiwayatSaya(axiosInstance, userId, bulan), enabled: !mati });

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
