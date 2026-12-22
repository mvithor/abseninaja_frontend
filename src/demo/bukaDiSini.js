// Simpanan tiruan hidup di memori satu tab. Halaman aplikasi yang biasanya dibuka di tab baru (validasi perangkat ajar)
// dibuka di tab ini, supaya keputusannya terbaca di layar asal. Tab baru ke `/api/` atau ke situs lain tidak dibuka:
// keduanya keluar jaringan di luar jangkauan adapter dan CSP tab ini.

const HALAMAN_APLIKASI = /^\/dashboard\//;
export const PESAN_TIDAK_DIBUKA = 'Mode demo: tautan ini tidak dibuka.';

/** Kosong (jendela cetak), berkas di memori, atau halaman situs demo sendiri selain `/api/`. */
function bolehDibuka(alamat, asal) {
  if (alamat === undefined || alamat === null || alamat === '') return true;
  try {
    const u = new URL(String(alamat), asal);
    if (['blob:', 'data:', 'about:'].includes(u.protocol)) return true;
    return u.origin === asal && !/^\/api(\/|$)/.test(u.pathname);
  } catch {
    return false;
  }
}

/** Mengganti `window.open` dan `window.close` mode demo; mengembalikan fungsi untuk memulihkannya. */
export function pasangBukaDiSini(lingkup, navigasi, tolak = () => {}) {
  const { open: bukaAsli, close: tutupAsli } = lingkup;
  lingkup.open = (alamat, ...sisa) => {
    if (typeof alamat === 'string' && HALAMAN_APLIKASI.test(alamat)) {
      navigasi(alamat);
      return null;
    }
    if (!bolehDibuka(alamat, lingkup.location.origin)) {
      tolak(PESAN_TIDAK_DIBUKA);
      return null;
    }
    return bukaAsli.call(lingkup, alamat, ...sisa);
  };
  // "Tutup tab ini" tidak boleh menutup demo; halaman validasi lalu kembali ke detail guru sendiri.
  lingkup.close = () => {};
  return () => {
    lingkup.open = bukaAsli;
    lingkup.close = tutupAsli;
  };
}
