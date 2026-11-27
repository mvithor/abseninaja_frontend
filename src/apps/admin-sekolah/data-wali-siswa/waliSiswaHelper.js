/**
 * Logika murni untuk ubah wali murid (`sertakan` pada dropdown murid, penanda murid tidak aktif,
 * penyusunan payload PUT, dan klasifikasi galat 409 / putus jaringan).
 * Cermin dari `siswa-dropdown.js` dan `wali-siswa-controller.js` (komit backend d756b29).
 * Tanpa impor React/MUI/axios agar dapat diuji langsung dengan `node --test`.
 */

import {
  OPSI_MUTASI_TANPA_JEDA,
  klasifikasiHasilTidakPasti,
  teksServerAman,
} from '../../../utils/hasilTidakPasti.js';

export const KODE_GALAT_WALI = Object.freeze({
  SISWA_TIDAK_AKTIF: 'SISWA_TIDAK_AKTIF',
  WHATSAPP_NONAKTIF: 'WHATSAPP_NONAKTIF',
  EMAIL_SUDAH_DIGUNAKAN: 'EMAIL_SUDAH_DIGUNAKAN',
});

/** Opsi mutasi ubah wali (tanpa jeda luring, tanpa ulang otomatis). */
export const OPSI_MUTASI_WALI = OPSI_MUTASI_TANPA_JEDA;

/**
 * Opsi mutasi tambah wali: variabel memuat sandi dan jawaban memuat `link_aktivasi`, jadi entri cache mutasi
 * TanStack dibuang begitu form dilepas (`gcTime: 0`, A-L5). Isi tetap dibaca dari state komponen.
 */
export const OPSI_MUTASI_TAMBAH_WALI = Object.freeze({ ...OPSI_MUTASI_TANPA_JEDA, gcTime: 0 });

export const PESAN_SIMPAN_WALI_TIDAK_PASTI = (
  'Hasil penyimpanan data wali belum dapat dipastikan karena koneksi terputus atau server tidak menjawab dengan pasti. '
  + 'Muat ulang data sebelum menyimpan lagi.'
);

export const KUNCI_TAMBAH_WALI = 'wali:tambah';

/** Kunci hasil belum pasti untuk ubah satu wali. */
export function kunciUbahWali(id) {
  return typeof id === 'string' && id.trim() !== '' ? `wali:ubah:${id.trim().toLowerCase()}` : null;
}

/**
 * Kueri pemeriksa sesudah tambah wali belum pasti: daftar wali dicari dengan nama wali (parameter `q`
 * `getAllWaliSiswa`, d756b29, mencocokkan nama wali atau nama murid). Kunci berawalan `waliSiswa-filter`
 * supaya ikut ditandai usang bersama daftar wali, tetapi tidak berbenturan dengan kunci halaman daftar.
 */
export const AWALAN_KUERI_PERIKSA_WALI = Object.freeze(['waliSiswa-filter', 'periksa']);

export function kueriPeriksaWaliTersimpan(nama) {
  // Selalu dapat dijalankan (R-H2): tanpa nama dimuat halaman pertama daftar wali, supaya kunci tidak buntu.
  const q = typeof nama === 'string' ? nama.trim().slice(0, 100) : '';
  const qs = new URLSearchParams({ page: '1', limit: '10' });
  if (q) qs.set('q', q);
  return {
    queryKey: [...AWALAN_KUERI_PERIKSA_WALI, { q }],
    url: `/api/v1/admin-sekolah/wali-siswa?${qs.toString()}`,
  };
}

export const PESAN_PEMERIKSAAN_WALI_BELUM_DIMUAT = (
  'Hasil pemeriksaan belum dapat dimuat. Buka daftar wali untuk memeriksa apakah data sudah tersimpan.'
);

export const PESAN_NAMA_WALI_KOSONG = 'Nama wali murid wajib diisi dan tidak boleh hanya berisi spasi.';

/** Pesan galat sebelum kirim, atau `null` bila nama terisi. */
export function validasiNamaWali(nama) {
  return teksTerisi(nama) ? null : PESAN_NAMA_WALI_KOSONG;
}

/** Kalimat hasil pemeriksaan daftar sesudah tambah wali yang hasilnya belum pasti. */
export function teksHasilPeriksaWali(nama, data) {
  const dicari = teksTerisi(nama);
  const daftar = Array.isArray(data) ? data : [];
  if (daftar.length === 0) {
    return dicari
      ? `Belum ada wali bernama "${dicari}" pada data yang terakhir dimuat.`
      : 'Belum ada wali pada data yang terakhir dimuat.';
  }
  const rincian = daftar.map((w) => `${w.namaWali} (murid: ${w.namaMurid})`).join('; ');
  return `${dicari ? 'Wali atau murid dengan nama serupa' : 'Sebagian daftar wali'} pada data terakhir: ${rincian}.`;
}

/** Baris pemeriksa: nama wali dan murid tertaut saja (daftar wali tidak memuat email). */
export function bacaDaftarPeriksaWali(respons) {
  const data = Array.isArray(respons?.data) ? respons.data : [];
  return data.map((baris) => ({
    id: baris?.id ?? '',
    namaWali: teksTerisi(baris?.nama_wali) ?? '-',
    namaMurid: teksTerisi(baris?.nama_siswa) ?? '-',
  }));
}

/**
 * Langkah pemulihan tambah wali yang hasilnya belum pasti (E2, komit backend 682ee2c):
 * - `addWaliSiswa` membuat akun dengan sandi dari form; masuk aplikasi seluler tidak memeriksa aktivasi
 *   (`sign-in-controller.js`), jadi wali dapat masuk dengan email dan sandi itu;
 * - email ganda ditolak 400 (`code: EMAIL_SUDAH_DIGUNAKAN`), jadi kirim ulang tidak membuat akun kedua;
 * - tautan aktivasi baru dapat diterbitkan ulang dari daftar wali lewat `POST /wali-siswa/:id/tautan-aktivasi`
 *   selama akun wali belum diaktivasi (menggugurkan tautan lama).
 */
export function langkahPemulihanTambahWali({ whatsappAktif = null } = {}) {
  const langkah = [
    'Muat ulang data lalu periksa apakah nama wali sudah muncul. Kirim ulang tidak membuat akun ganda: server menolak email yang sudah dipakai.',
    'Bila wali ternyata sudah tersimpan, akunnya memakai email dan sandi yang diisi di form ini, dan wali dapat masuk ke aplikasi seluler dengan email dan sandi tersebut.',
    'Bila perlu tautan aktivasi baru dan akun wali belum diaktivasi, terbitkan ulang lewat tombol "Terbitkan Ulang Tautan Aktivasi" di daftar wali (tautan sebelumnya otomatis tidak berlaku lagi).',
  ];
  if (whatsappAktif === true) {
    langkah.push('Info akun (email, tanpa tautan aktivasi) juga dapat dikirim ulang ke nomor wali lewat tombol kirim ulang info akun di daftar wali.');
  } else {
    langkah.push('Saat layanan WhatsApp nonaktif, sampaikan email dan tautan aktivasi (atau sandi) kepada wali secara langsung.');
  }
  return langkah;
}

/** Menormalkan email (pangkas spasi + huruf kecil) sejalan dengan `normalEmail` di backend (682ee2c). */
export function normalisasiEmail(nilai) {
  return typeof nilai === 'string' ? nilai.trim().toLowerCase() : '';
}

/** Pembandingan email tanpa membedakan huruf besar dan kecil; kosong dianggap tidak sama. */
export function samakanEmail(a, b) {
  const emailA = normalisasiEmail(a);
  const emailB = normalisasiEmail(b);
  return emailA !== '' && emailA === emailB;
}

/**
 * Penolakan email ganda dari tambah wali (`msg` + `code: EMAIL_SUDAH_DIGUNAKAN`) maupun
 * ubah akun wali Manajemen Pengguna (`message` + `code: EMAIL_SUDAH_DIGUNAKAN`).
 * Mendukung objek hasil `bacaGalatSimpanWali` maupun galat axios mentah; cadangan pencocokan teks
 * hanya dipakai bila backend lama tidak mengirim `code`/`kode` pada HTTP 400.
 */
export function adalahEmailSudahDigunakan(infoGalat) {
  if (!infoGalat || typeof infoGalat !== 'object') return false;
  const data = adalahObjekBiasa(infoGalat.response?.data) ? infoGalat.response.data : null;
  const status = typeof infoGalat.status === 'number'
    ? infoGalat.status
    : (typeof infoGalat.response?.status === 'number' ? infoGalat.response.status : null);
  const kode = (
    teksTerisi(infoGalat.kode)
    ?? teksTerisi(infoGalat.code)
    ?? teksTerisi(data?.kode)
    ?? teksTerisi(data?.code)
  );
  if (kode) {
    return kode === KODE_GALAT_WALI.EMAIL_SUDAH_DIGUNAKAN;
  }
  const pesan = teksTerisi(infoGalat.pesan) ?? teksTerisi(data?.msg) ?? teksTerisi(data?.message) ?? '';
  return status === 400 && /email sudah digunakan/i.test(pesan);
}

/**
 * Kueri dropdown murid untuk form ubah wali (M10): selalu menyertakan murid tertaut lewat `sertakan`
 * supaya murid yang tidak lagi aktif tetap dapat dipilih dan diberi tanda.
 */
export function kueriDropdownSiswaUbahWali({ potret = null, waliData = null } = {}) {
  const sertakan = bangunQuerySertakan(potret?.siswa_id ?? waliData?.siswa_id);
  return {
    queryKey: ['siswaOptions', sertakan || ''],
    url: buatUrlDropdownSiswaSertakan(sertakan),
  };
}

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BATAS_SERTAKAN = 200;

const teksTerisi = (nilai) => (typeof nilai === 'string' && nilai.trim() !== '' ? nilai.trim() : null);

const adalahObjekBiasa = (nilai) => (
  nilai !== null
  && typeof nilai === 'object'
  && !Array.isArray(nilai)
  && !(nilai instanceof Error)
);

const rangkumErrors = (errors) => {
  if (!Array.isArray(errors) || errors.length === 0) return null;
  const bagian = errors
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (adalahObjekBiasa(item)) return teksTerisi(item.msg) ?? teksTerisi(item.message) ?? '';
      return '';
    })
    .filter(Boolean);
  return bagian.length > 0 ? bagian.join(', ') : null;
};

/**
 * Menyusun nilai teks parameter `sertakan` (berbentuk `"uuid1,uuid2"`, BUKAN `sertakan[]`).
 * Hanya menyertakan UUID valid, unik, dan maksimal 200 id sesuai `BATAS_SERTAKAN` backend.
 */
export function bangunQuerySertakan(ids) {
  const daftarMentah = Array.isArray(ids)
    ? ids
    : typeof ids === 'string'
      ? ids.split(',')
      : [];
  const unik = [];
  const sudah = new Set();
  for (const item of daftarMentah) {
    if (typeof item !== 'string') continue;
    const bersih = item.trim();
    if (!POLA_UUID.test(bersih)) continue;
    const kunci = bersih.toLowerCase();
    if (sudah.has(kunci)) continue;
    sudah.add(kunci);
    unik.push(bersih);
    if (unik.length >= BATAS_SERTAKAN) break;
  }
  return unik.length > 0 ? unik.join(',') : null;
}

/**
 * Membangun URL dropdown murid dengan parameter `sertakan` berbentuk teks koma
 * (tidak pernah `sertakan[]` yang diabaikan diam-diam oleh server).
 */
export function buatUrlDropdownSiswaSertakan(ids) {
  const dasar = '/api/v1/admin-sekolah/dropdown/siswa';
  const sertakan = bangunQuerySertakan(ids);
  if (!sertakan) return dasar;
  const qs = new URLSearchParams();
  qs.set('sertakan', sertakan);
  return `${dasar}?${qs.toString()}`;
}

/** Menormalkan objek detail dari `GET /api/v1/admin-sekolah/wali-siswa/:id` menjadi potret form edit. */
export function normalisasiPotretWali(mentah) {
  if (!adalahObjekBiasa(mentah)) return null;
  const hubunganMentah = teksTerisi(mentah.hubungan) ?? '';
  const hubungan = hubunganMentah === 'Wali Lainnya' ? 'wali_lainnya' : hubunganMentah;
  return {
    id: mentah.id ?? '',
    name: mentah.nama_wali || mentah.User?.name || '',
    siswa_id: mentah.siswa_id || '',
    nama_siswa: mentah.nama_siswa || mentah.Siswa?.User?.name || '-',
    tidak_lagi_di_kelas: Boolean(mentah.tidak_lagi_di_kelas),
    hubungan,
    pekerjaan: mentah.pekerjaan || '',
    nomor_telepon: String(mentah.nomor_telepon || '').replace(/\D/g, ''),
    alamat: mentah.alamat || '',
    is_wali_utama: Boolean(mentah.is_wali_utama),
  };
}

/**
 * Menggabungkan daftar opsi dropdown murid dengan murid tertaut dari potret edit wali.
 * - Jika murid tertaut sudah ada di hasil dropdown, penanda `tidak_lagi_di_kelas` tetap dijaga.
 * - Jika backend lama belum mendukung `sertakan` sehingga murid tidak aktif hilang dari dropdown,
 *   murid tertaut tetap disisipkan sebagai opsi agar form edit tidak mengosongkan pilihan.
 */
export function gabungkanOpsiSiswaTautan(opsiDropdown, potret) {
  const daftar = Array.isArray(opsiDropdown) ? opsiDropdown : [];
  const siswaId = teksTerisi(potret?.siswa_id);
  if (!siswaId) return daftar;

  let ketemu = false;
  const hasil = daftar.map((opsi) => {
    if (opsi?.id !== siswaId) return opsi;
    ketemu = true;
    if (potret?.tidak_lagi_di_kelas && !opsi.tidak_lagi_di_kelas) {
      return { ...opsi, tidak_lagi_di_kelas: true };
    }
    return opsi;
  });

  if (!ketemu) {
    hasil.unshift({
      id: siswaId,
      kelas_id: null,
      User: { name: teksTerisi(potret?.nama_siswa) ?? '-' },
      Kelas: null,
      tidak_lagi_di_kelas: Boolean(potret?.tidak_lagi_di_kelas),
    });
  }

  return hasil;
}

/** Label teks untuk Autocomplete murid pada form ubah wali. */
export function labelOpsiSiswaWali(opsi) {
  if (!opsi || typeof opsi !== 'object') return '-';
  const nama = teksTerisi(opsi.User?.name) ?? teksTerisi(opsi.nama_siswa) ?? '-';
  if (opsi.tidak_lagi_di_kelas) {
    return `${nama} (Tidak lagi aktif)`;
  }
  const kelas = teksTerisi(opsi.Kelas?.nama_kelas);
  return kelas ? `${nama} — ${kelas}` : nama;
}

/** Menyusun badan `PUT /api/v1/admin-sekolah/wali-siswa/:id`. */
export function bangunPayloadUbahWali(waliData) {
  const hubunganKanonik = waliData?.hubungan === 'Wali Lainnya' ? 'wali_lainnya' : (waliData?.hubungan || '');
  const isWaliUtamaBool = typeof waliData?.is_wali_utama === 'boolean'
    ? waliData.is_wali_utama
    : waliData?.is_wali_utama === 'true';

  const mentah = {
    name: typeof waliData?.name === 'string' ? waliData.name.trim() : '',
    siswa_id: waliData?.siswa_id || '',
    hubungan: hubunganKanonik,
    pekerjaan: waliData?.pekerjaan ? String(waliData.pekerjaan).trim() : null,
    nomor_telepon: waliData?.nomor_telepon ? String(waliData.nomor_telepon).replace(/\D/g, '') : undefined,
    alamat: waliData?.alamat ? String(waliData.alamat).trim() : null,
    is_wali_utama: isWaliUtamaBool,
  };

  const out = {};
  for (const [k, v] of Object.entries(mentah)) {
    if (v === undefined || v === '') continue;
    out[k] = v;
  }
  return out;
}

const LABEL_HUBUNGAN = Object.freeze({ wali_lainnya: 'Wali Lainnya' });

/** Server menyimpan `62...` dan mengirimkannya kembali sebagai `0...` (`getWaliSiswaById`, d756b29). */
const samakanTelepon = (nilai) => String(nilai ?? '').replace(/\D/g, '').replace(/^62/, '0');
const samakanTeks = (nilai) => String(nilai ?? '').trim();

const BIDANG_BANDING_WALI = Object.freeze([
  { kunci: 'name', label: 'Nama Wali Murid', samakan: samakanTeks },
  { kunci: 'siswa_id', label: 'Nama Murid', samakan: samakanTeks },
  { kunci: 'hubungan', label: 'Hubungan Keluarga', samakan: samakanTeks, tampil: (v) => LABEL_HUBUNGAN[v] ?? v },
  { kunci: 'pekerjaan', label: 'Pekerjaan', samakan: samakanTeks },
  { kunci: 'nomor_telepon', label: 'Nomor Telepon', samakan: samakanTelepon },
  { kunci: 'alamat', label: 'Alamat', samakan: samakanTeks },
  { kunci: 'is_wali_utama', label: 'Wali Utama', samakan: (v) => (v ? 'Iya' : 'Tidak') },
]);

/**
 * Membandingkan badan PUT yang hasilnya belum pasti dengan data server sesudah muat ulang (R-M2). Hanya bidang
 * yang dikirim yang dibandingkan. Mengembalikan `null` bila salah satu sisi tidak tersedia.
 * `pengosonganDiabaikan`: `updateWaliSiswa` (d756b29) memakai `nilai ?? nilaiLama`, sehingga pengosongan
 * pekerjaan atau alamat tidak pernah diterapkan walau permintaan berhasil.
 */
export function bandingkanUbahWali(payload, server) {
  if (!adalahObjekBiasa(payload) || !adalahObjekBiasa(server)) return null;
  const beda = [];
  for (const { kunci, label, samakan, tampil = (v) => v } of BIDANG_BANDING_WALI) {
    if (payload[kunci] === undefined) continue;
    const dikirim = samakan(payload[kunci]);
    const diServer = samakan(server[kunci]);
    if (dikirim === diServer) continue;
    if (kunci === 'siswa_id') {
      const namaMurid = teksTerisi(server.nama_siswa) ?? '-';
      beda.push({ label, diServer: namaMurid, dikirim: 'murid lain yang dipilih di form' });
      continue;
    }
    beda.push({
      label,
      diServer: tampil(diServer) || '(kosong)',
      dikirim: tampil(dikirim) || '(kosong)',
      pengosonganDiabaikan: (kunci === 'pekerjaan' || kunci === 'alamat') && dikirim === '',
    });
  }
  return { sama: beda.length === 0, beda };
}

/** Teks keterangan sesudah muat ulang pada form ubah wali. */
export function teksPerbandinganUbahWali(perbandingan) {
  if (!perbandingan) {
    return {
      ringkasan: 'Data server tidak dapat dibandingkan dengan isian yang dikirim. Periksa data wali di daftar.',
      rincian: [],
    };
  }
  if (perbandingan.sama) {
    return {
      ringkasan: 'Perubahan sudah tersimpan: semua isian yang dikirim sama dengan data di server.',
      rincian: [],
    };
  }
  return {
    ringkasan: 'Data di server berbeda dari isian yang dikirim. Isian di form tidak diubah dan dapat disimpan lagi.',
    rincian: perbandingan.beda.map((b) => (
      `${b.label}: di server ${b.diServer}, dikirim ${b.dikirim}.`
      + (b.pengosonganDiabaikan ? ' Server tidak mengosongkan isian ini.' : '')
    )),
  };
}

/**
 * Membaca galat mutasi simpan/ubah wali (`POST` / `PUT /api/v1/admin-sekolah/wali-siswa`).
 * Membaca `errors[]`, lalu `msg`, lalu `message`; menandai putus jaringan sebagai `hasilTidakPasti: true`.
 */
export function bacaGalatSimpanWali(
  galat,
  { pesanBawaan = 'Terjadi kesalahan saat menyimpan data wali murid.' } = {},
) {
  const info = klasifikasiHasilTidakPasti(galat);
  const { status, data } = info;

  if (info.hasilTidakPasti) {
    return {
      status,
      kode: null,
      pesan: PESAN_SIMPAN_WALI_TIDAK_PASTI,
      hasilTidakPasti: true,
    };
  }

  const kode = teksTerisi(data?.kode) ?? teksTerisi(data?.code);
  const pesanServer = (
    teksServerAman(rangkumErrors(data?.errors))
    ?? teksServerAman(data?.msg)
    ?? teksServerAman(data?.message)
  );
  let pesanDariKode = null;
  if (kode === KODE_GALAT_WALI.SISWA_TIDAK_AKTIF) {
    pesanDariKode = 'Murid tidak lagi aktif di sekolah.';
  } else if (kode === KODE_GALAT_WALI.EMAIL_SUDAH_DIGUNAKAN) {
    pesanDariKode = 'Email sudah digunakan. Silakan gunakan email lain.';
  }

  return {
    status,
    kode,
    pesan: pesanServer ?? pesanDariKode ?? pesanBawaan,
    hasilTidakPasti: false,
  };
}
