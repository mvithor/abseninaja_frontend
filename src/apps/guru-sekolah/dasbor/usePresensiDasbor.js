// Presensi guru (Dashboard dan halaman Presensi): satu GET hari-ini dan satu pengamat riwayat, bulan berjalan kecuali
// halaman Presensi sedang menampilkan `bulanRiwayat` lain (jumlahnya tetap). Masuk dan Pulang
// memakai alur yang sama dengan layar Presensi Hari Ini (lokasi dibaca sekali saat tombol ditekan, tidak disimpan).
import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { rekamSesi } from 'src/utils/cacheSesi';
import { bacaGalat, kunciHariIni } from 'src/apps/presensi-pegawai/apiPresensiPegawai';
import { buatPenjagaKirim, presensiMasuk, presensiPulang, teksGalatPresensi, terapkanHasilPresensi } from 'src/apps/presensi-pegawai/alurPresensi';
import { jamDiZona, labelZona } from 'src/apps/presensi-pegawai/aturanPresensi';
import { keteranganTanpaLokasi } from 'src/apps/presensi-pegawai/geolokasi';
import { opsiHariIni, opsiRiwayatSaya } from 'src/apps/presensi-pegawai/kueriPresensi';
import useJedaTombol from 'src/apps/presensi-pegawai/useJedaTombol';
import useMuatSaatJamPulang from 'src/apps/presensi-pegawai/useMuatSaatJamPulang';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { bulanDariTanggal, titikJam } from './presensiDasbor';

export default function usePresensiDasbor(zonaToken, { bulanRiwayat = null } = {}) {
  const userId = useSelector((state) => state.user.userId);
  const queryClient = useQueryClient();
  const hariIni = useQuery(opsiHariIni(axiosInstance, userId));
  const data = hariIni.data;
  const zona = data?.zona || zonaToken;
  useMuatSaatJamPulang(hariIni, zona);
  const bulan = bulanRiwayat ?? bulanDariTanggal(data?.tanggal ?? hariIniDiZona(zonaToken));
  const riwayat = useQuery({ ...opsiRiwayatSaya(axiosInstance, userId, bulan), enabled: Boolean(data) });

  const penjaga = useRef(buatPenjagaKirim());
  const [fase, setFase] = useState(null);
  const [hasil, setHasil] = useState(null);
  const [tanpaLokasi, setTanpaLokasi] = useState(null);
  const { sisaDetik, mulaiJeda } = useJedaTombol();
  const terkunci = fase !== null || sisaDetik > 0;

  const tekan = async (jenis) => {
    if (terkunci) return;
    const sesiMasihSah = rekamSesi();
    setHasil(null);
    setTanpaLokasi(null);
    await penjaga.current.jalankan(async () => {
      setFase(jenis);
      try {
        const geo = typeof navigator === 'undefined' ? undefined : navigator.geolocation;
        const jawaban = jenis === 'MASUK'
          ? await presensiMasuk({ klien: axiosInstance, geo, masihSah: sesiMasihSah })
          : await presensiPulang({ klien: axiosInstance, geo, masihSah: sesiMasihSah, hariIni: data });
        if (!terapkanHasilPresensi(queryClient, userId, jawaban.data, sesiMasihSah)) return;
        const zonaJawaban = jawaban.data.zona || zona;
        const jam = titikJam(jamDiZona(jenis === 'MASUK' ? jawaban.data.masuk_at : jawaban.data.pulang_at, zonaJawaban));
        setHasil({ jenis: 'sukses', teks: `${jenis === 'MASUK' ? 'Masuk' : 'Pulang'} tercatat${jam ? ` pukul ${jam} ${labelZona(zonaJawaban)}` : ''}.` });
        if (jawaban.alasanTanpaLokasi) setTanpaLokasi(keteranganTanpaLokasi(jawaban.alasanTanpaLokasi));
      } catch (galat) {
        if (!sesiMasihSah()) return;
        const info = bacaGalat(galat);
        setHasil({ jenis: 'galat', teks: teksGalatPresensi(galat, info) });
        if (info.jedaMs) mulaiJeda(info.jedaMs);
        if (info.status !== 429) queryClient.invalidateQueries({ queryKey: kunciHariIni(userId), exact: true });
      } finally {
        setFase(null);
      }
    });
  };

  return {
    hariIni, riwayat, data, zona, fase, hasil, tanpaLokasi, sisaDetik, terkunci, tekan,
    // Sakelar presensi_pegawai mati (403 FITUR_TIDAK_AKTIF): kartu disembunyikan sepenuhnya.
    fiturMati: Boolean(hariIni.isError && hariIni.error?.fiturMati),
  };
}
