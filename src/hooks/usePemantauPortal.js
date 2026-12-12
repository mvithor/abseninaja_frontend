import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { getUserPortals } from 'src/portals/registry';
import { ambilJepretanCache, bersihkanCachePrivat } from 'src/utils/cacheSesi';

/** Kunci portal yang memuat `pathname` (null di luar portal mana pun, mis. /akun atau /forbidden). */
export const portalDariRute = (pathname, user) => (
  getUserPortals(user).find((portal) => String(pathname ?? '').startsWith(portal.path))?.key ?? null
);

/**
 * Batas pembersihan cache privat pada PERPINDAHAN PORTAL lewat rute apa pun: tombol Back/Forward, tautan, atau pemilih portal.
 * Pemilih portal di `ProfileMenu` membersihkan lebih awal; pemantau ini menutup jalur lain yang tidak lewat klik itu.
 *
 * Jepretan cache diambil pada saat render (komponen induk dirender sebelum halaman baru), jadi kueri yang dibuat halaman baru
 * sesudahnya tidak ikut dibersihkan dan tidak diulang dua kali. Efek berjalan sesudahnya: kueri yang sudah ada dan tidak lagi
 * diamati dibuang, yang masih diamati (mis. bilah sisi) direset dan diambil ulang satu kali. Kueri konteks dan navigasi di dalam
 * portal yang sama (termasuk pengecualian 403) tidak disentuh.
 *
 * Dipasang di FullLayout, sebelum `<Outlet />`.
 */
export default function usePemantauPortal() {
  const { pathname } = useLocation();
  const user = useSelector((state) => state.user);
  const queryClient = useQueryClient();
  const portal = portalDariRute(pathname, user);
  const acuan = useRef({ terakhir: portal, jepretan: null });

  if (portal !== null && acuan.current.terakhir !== null && portal !== acuan.current.terakhir && queryClient) {
    acuan.current.jepretan = ambilJepretanCache(queryClient);
  }
  if (portal !== null) acuan.current.terakhir = portal;

  useEffect(() => {
    const { jepretan } = acuan.current;
    if (!jepretan || !queryClient) return;
    acuan.current.jepretan = null;
    // Kueri yang SUDAH ada dan kini hanya diamati halaman tujuan (pengamat baru, tidak ada dalam jepretan) milik tujuan: tidak
    // direset, supaya tidak ada pengambilan ganda atau kedip. Yang diamati pengamat lama (bilah sisi) direset dan diambil ulang;
    // yang tidak diamati dibuang.
    const milikTujuan = (q) => q.observers.length > 0 && q.observers.every((o) => !jepretan.get(q).has(o));
    bersihkanCachePrivat(queryClient, { saring: (q) => jepretan.has(q) && !milikTujuan(q), muatUlangAktif: true });
  }, [portal, queryClient]);
}
