/**
 * Logika murni status layanan WhatsApp tidak resmi (`GET /api/v1/admin-sekolah/wa/session`),
 * penolakan 503 `WHATSAPP_NONAKTIF`, serta pembacaan hasil tambah/impor wali.
 * Cermin dari `saklar-whatsapp.js`, `wa-session-controller.js`, `wali-siswa-controller.js`,
 * dan `import-wali-siswa-controller.js` (komit backend d756b29).
 * Tanpa impor React/MUI/axios agar dapat diuji langsung dengan `node --test`.
 *
 * Catatan keamanan: `link_aktivasi` adalah rahasia; tidak boleh dicatat ke log, konsol, URL,
 * atau penyimpanan peramban.
 */

export const QUERY_KEY_WHATSAPP_STATUS = Object.freeze(['waSessionStatus']);

export const KODE_WHATSAPP_NONAKTIF = 'WHATSAPP_NONAKTIF';

export const PESAN_RUTE_WHATSAPP_LURING = (
  'Perangkat sedang luring. Halaman templat WhatsApp dibuka sesudah status layanan dapat diperiksa; sambungkan internet.'
);

export const PESAN_SOCKET_WHATSAPP_GAGAL = (
  'Pembaruan langsung WhatsApp (kode QR dan status sambungan) tidak dapat dimuat. '
  + 'Muat ulang halaman; bila tetap gagal, hubungi pengelola layanan.'
);

export const PESAN_WHATSAPP_NONAKTIF_BAWAAN = 'Layanan WhatsApp tidak resmi sedang dinonaktifkan.';

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

const adalahObjekBiasa = (nilai) => (
  nilai !== null
  && typeof nilai === 'object'
  && !Array.isArray(nilai)
  && !(nilai instanceof Error)
);

/**
 * Menormalkan badan respons `GET /api/v1/admin-sekolah/wa/session` menjadi bentuk tunggal
 * `{ aktif: boolean, data: Array }` agar seluruh konsumen berbagi satu bentuk cache.
 * - Backend baru saat sakelar mati mengirim `{ aktif: false, data: [...] }`.
 * - Backend baru saat sakelar menyala atau backend lama mengirim `{ data: [...] }` tanpa `aktif`:
 *   dianggap `aktif: true` supaya perilaku lama tetap utuh.
 */
export function normalisasiResponsSesiWhatsapp(body) {
  if (!adalahObjekBiasa(body)) {
    return { aktif: true, data: [] };
  }
  const aktif = body.aktif === false ? false : true;
  const data = Array.isArray(body.data) ? body.data : [];
  return { aktif, data };
}

/** Apakah galat merupakan respons 503 `kode: WHATSAPP_NONAKTIF` dari backend. */
export function adalahGalatWhatsappNonaktif(galat) {
  const status = galat?.response?.status;
  const kode = teksTerisi(galat?.response?.data?.kode);
  return status === 503 && kode === KODE_WHATSAPP_NONAKTIF;
}

/** Galat tanpa respons server (jaringan putus, batas waktu, atau pemblokiran CORS): status tidak dapat diketahui. */
export function adalahGalatTanpaRespons(galat) {
  return Boolean(galat) && !galat.response;
}

/**
 * Aturan ulang kueri status WhatsApp: sekali saja untuk galat server sementara. Tidak diulang untuk 503
 * `WHATSAPP_NONAKTIF`, galat 4xx, maupun galat tanpa respons (jaringan atau CORS) karena ulangan segera
 * hanya menggandakan permintaan yang sama-sama gagal.
 */
export function bolehUlangKueriStatusWhatsapp(jumlahGagal, galat) {
  if (adalahGalatWhatsappNonaktif(galat)) return false;
  if (adalahGalatTanpaRespons(galat)) return false;
  const status = galat?.response?.status;
  if (status && status >= 400 && status < 500) return false;
  return jumlahGagal < 1;
}

/**
 * Apakah pengamat baru (komponen lain pada halaman yang sama) boleh memicu ulang kueri yang sudah gagal saat
 * dipasang. TanStack Query v5 mengabaikan `staleTime` selama `data` belum ada, sehingga kueri yang gagal dipasang
 * ulang pada setiap pengamat baru kecuali `retryOnMount` bernilai `false`. Jawabannya tidak untuk galat tanpa
 * respons (jaringan atau CORS) dan untuk 503 `WHATSAPP_NONAKTIF` (sakelar layanan, bukan galat sementara):
 * satu halaman memicu satu permintaan, bukan satu per komponen. `invalidateQueries` tetap mengambil ulang.
 */
export function bolehUlangKueriStatusSaatPasang(galatTersimpan) {
  return !adalahGalatTanpaRespons(galatTersimpan) && !adalahGalatWhatsappNonaktif(galatTersimpan);
}

export const STALE_TIME_STATUS_WHATSAPP = 60000;

/**
 * Opsi kueri status WhatsApp yang dipakai bersama oleh `useStatusWhatsapp` dan uji runtime.
 * `galatTersimpan` adalah galat kueri yang sudah ada di cache saat pengamat dipasang.
 */
export function buatOpsiKueriStatusWhatsapp({ queryFn, galatTersimpan, enabled = true } = {}) {
  return {
    queryKey: QUERY_KEY_WHATSAPP_STATUS,
    queryFn,
    staleTime: STALE_TIME_STATUS_WHATSAPP,
    refetchOnWindowFocus: false,
    retry: bolehUlangKueriStatusWhatsapp,
    retryOnMount: bolehUlangKueriStatusSaatPasang(galatTersimpan),
    enabled,
  };
}

/**
 * Baris "Sesi WhatsApp" pada statistik sekolah. `null` berarti baris disembunyikan: layanan nonaktif, atau
 * status tidak dapat diketahui karena galat (jaringan, CORS, atau galat server). Selama memuat, label bawaan
 * tetap "Belum diketahui".
 */
export function bacaBarisSesiWhatsapp({ fiturStatus, sesiTerhubung = null } = {}) {
  if (fiturStatus === 'nonaktif' || fiturStatus === 'galat') return null;
  if (sesiTerhubung === true) return { label: 'Aktif', terhubung: true };
  if (sesiTerhubung === false) return { label: 'Tidak aktif', terhubung: false };
  return { label: 'Belum diketahui', terhubung: false };
}

/** Membaca pesan galat aksi WhatsApp (`msg` -> `message` -> `pesanBawaan`). */
export function bacaPesanGalatWhatsapp(galat, pesanBawaan = 'Terjadi kesalahan pada layanan WhatsApp.') {
  const data = adalahObjekBiasa(galat?.response?.data) ? galat.response.data : null;
  return teksTerisi(data?.msg) ?? teksTerisi(data?.message) ?? pesanBawaan;
}

/**
 * Mengevaluasi status layanan dan koneksi WhatsApp dari hasil TanStack Query.
 * Aturan utama:
 * - Selama `isPending` atau galat non-503 (status belum diketahui), `sesiTerhubung` adalah `null`
 *   dan `fiturAktif` adalah `null` — tidak pernah menyatakan "Aktif".
 * - Larik `data: []` menghasilkan `sesiTerhubung: false` (memperbaiki bug lama di mana `[]` terbaca "Aktif").
 * - `aktif === false` atau galat 503 `WHATSAPP_NONAKTIF` menghasilkan `fiturNonaktif: true`.
 */
export function evaluasiStatusWhatsapp({ data = null, isPending = false, isError = false, error = null } = {}) {
  if (isError && adalahGalatWhatsappNonaktif(error)) {
    return {
      fiturStatus: 'nonaktif',
      fiturAktif: false,
      fiturNonaktif: true,
      sesiTerhubung: false,
      statusKoneksi: 'nonaktif',
      daftarSesi: [],
      pesanNonaktif: bacaPesanGalatWhatsapp(error, PESAN_WHATSAPP_NONAKTIF_BAWAAN),
    };
  }

  if (isPending || (!data && !isError)) {
    return {
      fiturStatus: 'memuat',
      fiturAktif: null,
      fiturNonaktif: false,
      sesiTerhubung: null,
      statusKoneksi: 'memuat',
      daftarSesi: [],
      pesanNonaktif: null,
    };
  }

  if (isError) {
    return {
      fiturStatus: 'galat',
      fiturAktif: null,
      fiturNonaktif: false,
      sesiTerhubung: null,
      statusKoneksi: 'galat',
      daftarSesi: [],
      pesanNonaktif: null,
    };
  }

  const normal = normalisasiResponsSesiWhatsapp(data);
  if (normal.aktif === false) {
    return {
      fiturStatus: 'nonaktif',
      fiturAktif: false,
      fiturNonaktif: true,
      sesiTerhubung: false,
      statusKoneksi: 'nonaktif',
      daftarSesi: normal.data,
      pesanNonaktif: PESAN_WHATSAPP_NONAKTIF_BAWAAN,
    };
  }

  const terhubung = normal.data.some((sesi) => sesi?.status === 'connected');
  return {
    fiturStatus: 'aktif',
    fiturAktif: true,
    fiturNonaktif: false,
    sesiTerhubung: terhubung,
    statusKoneksi: terhubung ? 'terhubung' : 'terputus',
    daftarSesi: normal.data,
    pesanNonaktif: null,
  };
}

/**
 * Memperbarui status satu sekolah di cache `QUERY_KEY_WHATSAPP_STATUS` tanpa merusak bentuk `{ aktif, data }`.
 */
export function perbaruiStatusSesiDiCache(cacheSebelumnya, sekolahId, statusBaru) {
  if (!adalahObjekBiasa(cacheSebelumnya) || !Array.isArray(cacheSebelumnya.data)) {
    return cacheSebelumnya;
  }
  return {
    ...cacheSebelumnya,
    data: cacheSebelumnya.data.map((item) => (
      String(item?.sekolah_id) === String(sekolahId)
        ? { ...item, status: statusBaru }
        : item
    )),
  };
}

const normalisasiTeksBanding = (teks) => (
  String(teks || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
);

const adalahKalimatWhatsappTidakOtomatis = (kalimat) => (
  /(layanan\s+)?whatsapp.*(nonaktif|dinonaktifkan|tidak aktif|mati)/i.test(kalimat)
  || /informasi akun.*tidak dikirim otomatis/i.test(kalimat)
  || /sampaikan.*manual|disampaikan.*kepada wali/i.test(kalimat)
);

/**
 * Menentukan apakah `peringatan` dari server mengulang makna yang sudah disampaikan di `pesan`
 * (misalnya saat WhatsApp nonaktif di `addWaliSiswa`, di mana `msg` dan `peringatan` sama-sama
 * menyatakan informasi akun tidak dikirim otomatis melalui WhatsApp).
 * Peringatan lain atau peringatan yang memuat kalimat tambahan tidak ditelan.
 */
export function peringatanSamaDenganPesan(pesan, peringatan) {
  const teksPesan = teksTerisi(pesan);
  const teksPeringatan = teksTerisi(peringatan);
  if (!teksPesan || !teksPeringatan) return false;

  const normalPesan = normalisasiTeksBanding(teksPesan);
  const normalPeringatan = normalisasiTeksBanding(teksPeringatan);
  if (normalPeringatan && normalPesan.includes(normalPeringatan)) {
    return true;
  }

  const pesanMenyebutWaTidakOtomatis = (
    /whatsapp/i.test(teksPesan) && /tidak dikirim otomatis/i.test(teksPesan)
  );
  if (!pesanMenyebutWaTidakOtomatis) return false;

  const kalimatPeringatan = teksPeringatan
    .split(/[.;!\n]+/)
    .map((bagian) => bagian.trim())
    .filter(Boolean);
  return kalimatPeringatan.length > 0 && kalimatPeringatan.every(adalahKalimatWhatsappTidakOtomatis);
}

/**
 * Membaca respons sukses `POST /api/v1/admin-sekolah/wali-siswa`.
 * Menentukan apakah panel informasi menetap (peringatan, email, link_aktivasi) harus ditampilkan
 * tanpa pindah halaman otomatis.
 */
export function bacaHasilTambahWali(respons) {
  const body = adalahObjekBiasa(respons) ? respons : {};
  const data = adalahObjekBiasa(body.data) ? body.data : {};
  const pesan = teksTerisi(body.msg) ?? teksTerisi(body.message) ?? 'Wali murid berhasil ditambahkan.';
  const peringatanMentah = teksTerisi(body.peringatan);
  const peringatan = peringatanSamaDenganPesan(pesan, peringatanMentah) ? null : peringatanMentah;
  const email = teksTerisi(data.email);
  const linkAktivasi = teksTerisi(data.link_aktivasi);
  const totalAnakAngka = Number(data.total_anak);
  const totalAnak = Number.isInteger(totalAnakAngka) && totalAnakAngka >= 0 ? totalAnakAngka : null;

  return {
    pesan,
    peringatan,
    email,
    linkAktivasi,
    totalAnak,
    perluPanelMenetap: Boolean(peringatanMentah || linkAktivasi),
  };
}

/** Membaca respons sukses `POST /api/v1/admin-sekolah/import/wali-siswa`. */
export function bacaHasilImporWali(respons) {
  const body = adalahObjekBiasa(respons) ? respons : {};
  return {
    pesan: teksTerisi(body.msg) ?? teksTerisi(body.message) ?? '',
    peringatan: teksTerisi(body.peringatan),
    total: Number(body.total) || 0,
    berhasil: Number(body.berhasil) || 0,
    gagal: Number(body.gagal) || 0,
    detail_gagal: Array.isArray(body.detail_gagal) ? body.detail_gagal : [],
  };
}

/**
 * Socket WhatsApp HANYA dipasang bila layanan pasti aktif (M6). Status memuat (`null`), galat, atau nonaktif
 * tidak memasang pendengar dan tidak memuat modul socket.
 */
export function bolehPasangSocketWhatsapp({ fiturAktif } = {}) {
  return fiturAktif === true;
}

/**
 * Keputusan rute templat WhatsApp yang dibuka lewat URL langsung (A-L2):
 * - `tutup` bila layanan pasti nonaktif (`aktif: false` atau 503 `WHATSAPP_NONAKTIF`);
 * - `luring` bila status belum dimuat karena kuerinya dijeda saat perangkat luring (R-L5);
 * - `tunggu` selama status belum dimuat, supaya halaman tidak memanggil API lebih dulu;
 * - `buka` bila aktif atau status tidak diketahui karena galat lain (backend lama tetap utuh).
 */
export function keputusanRuteWhatsapp({ fiturStatus, terjeda = false } = {}) {
  if (fiturStatus === 'nonaktif') return 'tutup';
  if (fiturStatus === 'memuat') return terjeda ? 'luring' : 'tunggu';
  return 'buka';
}
