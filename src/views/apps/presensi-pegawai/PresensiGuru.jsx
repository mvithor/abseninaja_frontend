// Halaman "Presensi" guru, susunan B rancangan guru.html: Presensi hari ini dan Jam kerja di kiri, Riwayat (kalender bulan)
// di kanan. Satu GET hari-ini dan satu GET riwayat per bulan yang dibuka; jumlahnya tidak naik mengikuti jumlah hari.
// Dipakai juga akun yang hanya mengisi presensi. Peran lain tetap memakai PresensiHariIni dan RiwayatPresensi (lihat
// PilihPresensi).
import { useState } from 'react';
import { useSelector } from 'react-redux';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/kepala-sekolah/desain/pm.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/presensi/presensi.css';
import KartuHariIni, { KartuJamKerja } from 'src/apps/guru-sekolah/presensi/KartuHariIni';
import KartuRiwayat from 'src/apps/guru-sekolah/presensi/KartuRiwayat';
import GalatPresensi, { LuringPresensi } from 'src/apps/guru-sekolah/presensi/GalatPresensi';
import usePresensiDasbor from 'src/apps/guru-sekolah/dasbor/usePresensiDasbor';
import { bulanDariTanggal } from 'src/apps/guru-sekolah/dasbor/presensiDasbor';
import { TEKS_BULAN_KOSONG, TEKS_PEMANTAUAN, hariIniDiZona } from 'src/apps/presensi-pegawai/aturanPresensi';
import InfoPengalihan from 'src/apps/presensi-pegawai/InfoPengalihan';
import useLogout from 'src/hooks/useLogout';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { pilihLabelJabatanKepalaKecil } from 'src/utils/sekolahSesi';
import { hanyaPortalPresensi } from 'src/portals/registry';

const PresensiGuru = () => {
  const jabatan = useSelector(pilihLabelJabatanKepalaKecil);
  // Seperti layar riwayat lama akun khusus presensi: hanya tanggal yang dikirim server yang dinilai, dan bulan tanpa catatan
  // disebut. Akun lain tidak berubah.
  const hanyaPresensi = useSelector((state) => hanyaPortalPresensi(state.user));
  const zonaToken = useSchoolTimezone();
  const keluar = useLogout();
  const [bulanPilihan, setBulanPilihan] = useState(null);
  const [dipilih, setDipilih] = useState(null);
  const presensi = usePresensiDasbor(zonaToken, { bulanRiwayat: bulanPilihan });
  const { hariIni, riwayat, data, zona } = presensi;

  const tanggal = data?.tanggal ?? hariIniDiZona(zonaToken);
  const bulanIni = bulanDariTanggal(tanggal);
  const bulan = bulanPilihan ?? bulanIni;

  const gantiBulan = (baru) => {
    setBulanPilihan(baru);
    setDipilih(null);
  };

  let isi;
  if (hariIni.isPending && hariIni.fetchStatus === 'paused') {
    isi = <section className="kt gr-card"><LuringPresensi /></section>;
  } else if (hariIni.isPending) {
    isi = (
      <div className="gr-sk" aria-busy="true">
        <span className="sk" style={{ height: 52, borderRadius: 12 }} />
        <span className="sk" style={{ height: 300, borderRadius: 12 }} />
        <span className="sk" style={{ height: 300, borderRadius: 12 }} />
      </div>
    );
  } else if (hariIni.isError) {
    isi = (
      <section className="kt gr-card">
        <GalatPresensi
          galat={hariIni.error} judul="Presensi gagal dimuat" onUlang={() => hariIni.refetch()} mengulang={hariIni.isFetching}
          onMasukUlang={keluar}
        />
      </section>
    );
  } else {
    isi = (
      <div className="ps-g b">
        <div className="ps-col ps-sk">
          <KartuHariIni presensi={presensi} />
          <KartuJamKerja data={data} />
        </div>
        <KartuRiwayat
          riwayat={riwayat} bulan={bulan} bulanMaks={bulanIni} onBulan={gantiBulan} hariIni={tanggal} zona={zona}
          dipilih={dipilih} onPilih={setDipilih} jabatan={jabatan} onMasukUlang={keluar}
          teksKosong={hanyaPresensi ? TEKS_BULAN_KOSONG : undefined} hanyaBaris={hanyaPresensi}
        />
      </div>
    );
  }

  return (
    <HalamanKepsek judul="Presensi" keterangan="Presensi hari ini dan riwayat presensi">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">Presensi</h1>
            <div className="kx-sub"><span>{TEKS_PEMANTAUAN}.</span></div>
          </div>
        </div>
        <InfoPengalihan />
        <div id="gr-body">{isi}</div>
      </div>
    </HalamanKepsek>
  );
};

export default PresensiGuru;
