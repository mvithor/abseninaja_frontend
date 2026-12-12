import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { bersihkanCachePrivat } from '../../utils/cacheSesi.js';
import { useSchoolTimezone } from '../../hooks/useSchoolTimezone.js';
import { hariIniDiZona } from '../agenda-akademik/aturanAgenda.js';
import { pesanAksesDitolak } from './jabatan.js';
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

/**
 * 403 dari server (akun bukan kepala sekolah aktif, persona dicabut): semua kueri privat dibuang (kecuali kunci netral),
 * permintaan berjalan dibatalkan, dan konteks akun disegarkan dari server supaya penjaga rute memakai daftar persona
 * mutakhir; lalu ikuti halaman terlarang yang sudah ada. Kueri yang menerima 403 hanya dikosongkan datanya (tidak dihapus):
 * pengamatnya tidak mengulang GET ke endpoint terlarang tanpa henti. 403 berbeda dari 401 (sesi): 401 tetap lewat jalur
 * keluar paksa di klien HTTP.
 */
export function useArahkanBilaTerlarang(...galat) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const terlarang = galat.some((g) => g?.info?.tanpaAkses === true);
  useEffect(() => {
    if (!terlarang) return;
    if (queryClient) bersihkanCachePrivat(queryClient, { kecuali: (q) => q.state.error?.info?.tanpaAkses === true });
    navigate('/forbidden', { replace: true });
  }, [terlarang, navigate, queryClient]);
}

/**
 * 403 pada Kinerja Guru: alihkan ke halaman terlarang yang sama, tetapi bawa pesan akses berlabel jabatan sekolah
 * ("kepala madrasah" untuk MI, MTs, MA) lewat state navigasi, supaya pesan itu tampil di tujuan yang bertahan.
 */
export function useArahkanAksesKinerjaDitolak(jabatanKecil, ...galat) {
  const navigate = useNavigate();
  const terlarang = galat.some((g) => g?.info?.tanpaAkses === true);
  useEffect(() => {
    if (terlarang) navigate('/forbidden', { replace: true, state: { pesanAkses: pesanAksesDitolak(jabatanKecil) } });
  }, [terlarang, navigate, jabatanKecil]);
}
