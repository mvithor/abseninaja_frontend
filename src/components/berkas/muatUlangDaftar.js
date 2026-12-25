// Konfigurasi kunci kueri daftar per layar unggah dan pembantu muat ulang murni.
// Setiap kunci di sini harus cocok persis dengan `queryKey` pada halaman daftar terkait.

import { onlineManager } from '@tanstack/react-query';

export const PESAN_MUAT_ULANG = Object.freeze({
  luring: 'Perangkat sedang luring. Sambungkan internet lalu muat ulang data sebelum mengirim ulang.',
  gagal: 'Gagal memuat ulang data. Periksa koneksi lalu coba lagi.',
  tanpaDaftarAktif: 'Daftar tidak sedang tampil sehingga belum dapat dimuat ulang. Buka daftar untuk memeriksa data.',
});

/**
 * Galat muat ulang dengan pesan untuk pengguna. Hanya galat bertanda ini yang pesannya ditampilkan;
 * galat lain (misalnya pesan axios) diganti teks tetap.
 */
export function buatGalatMuatUlang(pesan) {
  return Object.assign(new Error(pesan), { pesanPengguna: pesan });
}

/** Pesan galat muat ulang yang aman ditampilkan (L-f). */
export function pesanGalatMuatUlang(err) {
  const pesan = err?.pesanPengguna;
  return typeof pesan === 'string' && pesan.trim() ? pesan : PESAN_MUAT_ULANG.gagal;
}

export const KONFIG_DAFTAR_UNGGAH = Object.freeze({
  imporSiswa: Object.freeze({
    kunciDaftar: Object.freeze([Object.freeze(['siswa-paged'])]),
    ruteDaftar: '/dashboard/admin-sekolah/siswa',
    labelDaftar: 'daftar murid',
    daftarAktifDiHalaman: false,
  }),
  imporWaliSiswa: Object.freeze({
    kunciDaftar: Object.freeze([Object.freeze(['waliSiswa-filter'])]),
    ruteDaftar: '/dashboard/admin-sekolah/wali-siswa',
    labelDaftar: 'daftar wali murid',
    daftarAktifDiHalaman: false,
  }),
  imporPegawaiGuru: Object.freeze({
    kunciDaftar: Object.freeze([Object.freeze(['pegawaiGuru'])]),
    ruteDaftar: '/dashboard/admin-sekolah/pegawai/guru',
    labelDaftar: 'daftar guru',
    daftarAktifDiHalaman: false,
  }),
  imporPegawaiStaf: Object.freeze({
    kunciDaftar: Object.freeze([Object.freeze(['pegawaiStaf'])]),
    ruteDaftar: '/dashboard/admin-sekolah/pegawai/staf',
    labelDaftar: 'daftar staf',
    daftarAktifDiHalaman: false,
  }),
  imporAlumni: Object.freeze({
    kunciDaftar: Object.freeze([Object.freeze(['alumni'])]),
    ruteDaftar: '/dashboard/admin-sekolah/alumni',
    labelDaftar: 'daftar alumni',
    daftarAktifDiHalaman: false,
  }),
  prestasiSiswa: Object.freeze({
    kunciDaftar: Object.freeze([Object.freeze(['prestasiSiswa'])]),
    ruteDaftar: '/dashboard/admin-sekolah/prestasi-siswa',
    labelDaftar: 'daftar prestasi murid',
    daftarAktifDiHalaman: false,
  }),
  prestasiMadrasah: Object.freeze({
    kunciDaftar: Object.freeze([Object.freeze(['prestasiMadrasah'])]),
    ruteDaftar: '/dashboard/admin-sekolah/prestasi-institusi',
    labelDaftar: 'daftar prestasi madrasah',
    daftarAktifDiHalaman: false,
  }),
  ekskul: Object.freeze({
    kunciDaftar: Object.freeze([Object.freeze(['ekskul'])]),
    ruteDaftar: '/dashboard/admin-sekolah/ekskul',
    labelDaftar: 'daftar ekskul',
    daftarAktifDiHalaman: false,
  }),
  perangkatAjar: Object.freeze({
    kunciDaftar: Object.freeze([
      Object.freeze(['guru-perangkat-saya']),
      Object.freeze(['perangkat-ajar-riwayat']),
    ]),
    ruteDaftar: null,
    labelDaftar: 'daftar perangkat ajar',
    daftarAktifDiHalaman: true,
  }),
  imporBlankoLad: Object.freeze({
    kunciDaftar: Object.freeze([Object.freeze(['lad', 'kelas'])]),
    ruteDaftar: null,
    labelDaftar: 'daftar kelas',
    daftarAktifDiHalaman: true,
  }),
  menuKantin: Object.freeze({
    kunciDaftar: Object.freeze([Object.freeze(['kantin-menu'])]),
    ruteDaftar: null,
    labelDaftar: 'daftar menu kantin',
    daftarAktifDiHalaman: true,
  }),
});

export function ambilKonfigDaftarUnggah(namaLayar) {
  const konfig = KONFIG_DAFTAR_UNGGAH[namaLayar];
  if (!konfig) {
    throw new Error(`Konfigurasi daftar unggah tidak dikenal: ${namaLayar}`);
  }
  return konfig;
}

/**
 * Menandai usang seluruh kunci daftar yang benar untuk sebuah layar (serta kunci tambahan
 * seperti kueri detail bila disertakan).
 */
export async function invalidasiDaftarUnggah(queryClient, namaLayar, kunciTambahan = []) {
  const konfig = ambilKonfigDaftarUnggah(namaLayar);
  const semuaKunci = [...konfig.kunciDaftar, ...kunciTambahan];
  for (const queryKey of semuaKunci) {
    await queryClient.invalidateQueries({ queryKey });
  }
}

/**
 * Memuat ulang kueri aktif sungguhan dan hanya selesai bila data benar-benar diperbarui.
 * - Luring: langsung ditolak, karena TanStack menyelesaikan janji kueri yang dijeda tanpa galat.
 * - Galat jaringan/server tidak ditelan (`throwOnError: true`).
 * - Sesudah refetch, setiap kueri aktif wajib tidak dijeda dan `dataUpdateCount`-nya bertambah.
 * - Bila tidak ada satu pun kueri aktif untuk kunci yang diminta, ditolak: tidak ada yang dimuat ulang.
 * Cache ditandai usang dulu supaya daftar yang belum aktif tetap segar saat dibuka.
 */
export async function muatUlangKueriAktif(queryClient, daftarKunci, opsi = {}) {
  const sedangDaring = opsi.sedangDaring ?? (() => onlineManager.isOnline());
  if (!sedangDaring()) throw buatGalatMuatUlang(PESAN_MUAT_ULANG.luring);

  const cache = queryClient.getQueryCache();
  let jumlahDiperiksa = 0;
  for (const queryKey of daftarKunci) {
    await queryClient.invalidateQueries({ queryKey, refetchType: 'none' });
    const aktif = cache
      .findAll({ queryKey, type: 'active' })
      .filter((kueri) => !kueri.isDisabled());
    const sebelum = new Map(aktif.map((kueri) => [kueri, kueri.state.dataUpdateCount]));
    try {
      await queryClient.refetchQueries({ queryKey, type: 'active' }, { throwOnError: true });
    } catch {
      throw buatGalatMuatUlang(PESAN_MUAT_ULANG.gagal);
    }
    for (const kueri of aktif) {
      if (kueri.state.fetchStatus === 'paused') throw buatGalatMuatUlang(PESAN_MUAT_ULANG.luring);
      if (kueri.state.status === 'error' || kueri.state.dataUpdateCount <= sebelum.get(kueri)) {
        throw buatGalatMuatUlang(PESAN_MUAT_ULANG.gagal);
      }
    }
    jumlahDiperiksa += aktif.length;
  }
  if (jumlahDiperiksa === 0) throw buatGalatMuatUlang(PESAN_MUAT_ULANG.tanpaDaftarAktif);
}

/**
 * Memuat ulang daftar aktif untuk layar yang memang menampilkan daftar di halaman yang sama
 * (mis. dialog Perangkat Ajar dan Impor Blanko LAD).
 * Pada layar tanpa daftar aktif, fungsi ini menolak bila dipanggil tanpa kunci aktif halaman
 * supaya layar tidak mengklaim "data sudah dimuat ulang".
 */
export async function muatUlangDaftarLayar(queryClient, namaLayar, kunciTambahan = [], opsi = {}) {
  const konfig = ambilKonfigDaftarUnggah(namaLayar);
  if (!konfig.daftarAktifDiHalaman) {
    for (const queryKey of konfig.kunciDaftar) {
      await queryClient.invalidateQueries({ queryKey, refetchType: 'none' });
    }
    if (kunciTambahan.length > 0) {
      await muatUlangKueriAktif(queryClient, kunciTambahan, opsi);
      return;
    }
    throw buatGalatMuatUlang(
      `Buka ${konfig.labelDaftar} terlebih dahulu untuk memeriksa apakah data sudah tersimpan.`
    );
  }
  await muatUlangKueriAktif(queryClient, [...konfig.kunciDaftar, ...kunciTambahan], opsi);
}

/**
 * Menentukan aksi yang ditampilkan oleh `AlertStatusUnggah` saat `hasilTidakPasti` terjadi.
 * - Bila daftar aktif di halaman: tampilkan "Muat Ulang Data", dan "Kirim Ulang" hanya terbuka
 *   setelah muat ulang sungguhan berhasil tanpa galat.
 * - Bila daftar tidak aktif di halaman: jangan klaim sudah dimuat ulang dan jangan buka "Kirim Ulang";
 *   minta membuka halaman daftar lewat tombol yang disediakan.
 */
export function tentukanAksiHasilTidakPasti({
  daftarAktifDiHalaman = false,
  sudahMuatUlang = false,
  adaGalatMuatUlang = false,
  adaOnPeriksaDaftar = false,
  adaOnMuatUlang = false,
  adaOnCobaLagi = false,
} = {}) {
  if (!daftarAktifDiHalaman) {
    return {
      tampilTombolBukaDaftar: Boolean(adaOnPeriksaDaftar),
      tampilTombolMuatUlang: false,
      tampilTombolKirimUlang: false,
      klaimSudahMuatUlang: false,
    };
  }

  const muatUlangBerhasil = Boolean(sudahMuatUlang && !adaGalatMuatUlang);
  return {
    tampilTombolBukaDaftar: Boolean(adaOnPeriksaDaftar),
    tampilTombolMuatUlang: Boolean(adaOnMuatUlang),
    tampilTombolKirimUlang: Boolean(muatUlangBerhasil && adaOnCobaLagi),
    klaimSudahMuatUlang: muatUlangBerhasil,
  };
}
