import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useSchoolTimezone } from '../../hooks/useSchoolTimezone.js';
import { hariIniDiZona } from '../agenda-akademik/aturanAgenda.js';
import { pilihLabelJabatanKepala, pilihLabelJabatanKepalaKecil, pilihNamaSekolah } from '../../utils/sekolahSesi.js';

/**
 * Id akun (untuk kunci kueri), zona sekolah, dan tanggal hari ini menurut zona itu. Ditambah data sekolah dari sesi:
 * `jabatan` ("Kepala Madrasah" untuk MI, MTs, MA; selain itu "Kepala Sekolah"), `jabatanKecil` untuk kalimat, dan
 * `namaSekolah` (null bila tidak ada). Tidak ada panggilan jaringan: nilainya dari store pengguna.
 */
export function usePenggunaKepsek() {
  const userId = useSelector((state) => state.user?.userId) ?? null;
  const jabatan = useSelector(pilihLabelJabatanKepala);
  const jabatanKecil = useSelector(pilihLabelJabatanKepalaKecil);
  const namaSekolah = useSelector(pilihNamaSekolah);
  const zona = useSchoolTimezone();
  return {
    userId, zona, hariIni: hariIniDiZona(zona), jabatan, jabatanKecil, namaSekolah,
  };
}

/** 403 dari server (akun bukan kepala sekolah aktif): ikuti halaman terlarang yang sudah ada. */
export function useArahkanBilaTerlarang(...galat) {
  const navigate = useNavigate();
  const terlarang = galat.some((g) => g?.info?.tanpaAkses === true);
  useEffect(() => {
    if (terlarang) navigate('/forbidden', { replace: true });
  }, [terlarang, navigate]);
}
